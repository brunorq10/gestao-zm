// Dados FICTÍCIOS para demonstração (pedido de 30/11/2026). NÃO rodar em
// produção: nada se exclui (RN-86), então o que entra aqui fica para sempre.
//
// Uso: pnpm tsx scripts/dados-ficticios.ts
// Recusa rodar se já houver aluna cadastrada. Para voltar ao banco limpo,
// restaure o backup feito antes (backups/antes-dados-ficticios-*.dump).
//
// Espelha o que as Server Actions gravam (venda, onboarding, entregas,
// baixas, suspensão, pausa, abandono, renovação, encerramento, leads),
// usando as mesmas regras puras de lib/regras e o cliente auditado.
// As datas de negócio são relativas a hoje; criado_em é o instante real.
import "dotenv/config";
import Decimal from "decimal.js";
import { dbComo, db } from "../lib/db/auditoria";
import { hojeEmSaoPaulo } from "../lib/formatacao";
import { encargosSugeridos, gerarParcelas } from "../lib/regras/parcelas";
import { prazoDeEntrega } from "../lib/regras/onboarding";
import { previsaoOriginal, somarDias } from "../lib/regras/fases";
import { diasCorridosEntre } from "../lib/regras/dias-uteis";
import municipios from "../lib/dados/municipios-ibge.json";

const HOJE = hojeEmSaoPaulo();
/** n dias atrás (negativo = no futuro). */
const atras = (n: number) => somarDias(HOJE, -n);

type Banco = ReturnType<typeof dbComo>;
let banco: Banco;
let autor = 0;

// ---------- utilitários ----------

function cpf(base: number): string {
  const d = String(base).padStart(9, "0").split("").map(Number);
  const dv = (nums: number[]) => {
    const soma = nums.reduce((s, n, i) => s + n * (nums.length + 1 - i), 0);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  d.push(dv(d));
  d.push(dv(d));
  return d.join("");
}

function ibge(uf: string, cidade: string): number {
  const lista = (municipios as unknown as Record<string, [number, string][]>)[uf]!;
  const m = lista.find((x) => x[1] === cidade);
  if (!m) throw new Error(`Cidade não encontrada: ${cidade}/${uf}`);
  return m[0];
}

const ids = { formas: new Map<string, number>(), motivosSaida: new Map<string, number>(), motivosNao: new Map<string, number>(), origens: new Map<string, number>() };
const planos: Record<string, Awaited<ReturnType<Banco["plano"]["create"]>>> = {};

// Taxas fictícias, só para o líquido ficar realista (RN-63).
function liquidoDe(formaCodigo: string, valor: Decimal, parcelas = 1): Decimal {
  const taxa: Record<string, (v: Decimal) => Decimal> = {
    pix_a_vista: (v) => v,
    pix_parcelado: (v) => v,
    transferencia: (v) => v,
    dinheiro: (v) => v,
    boleto: (v) => v.minus("3.49"),
    cartao_recorrente: (v) => v.times("0.9501"),
    cartao_a_vista: (v) => v.times("0.9681"),
    cartao_parcelado: (v) => v.times(new Decimal(1).minus(new Decimal("0.0299").plus(new Decimal("0.0139").times(parcelas - 1)))),
  };
  return taxa[formaCodigo]!(valor).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

// ---------- operações (espelho das Server Actions) ----------

async function criarAluna(a: { nome: string; email: string; cpfBase: number; nascimento: string; uf: string; cidade: string; whatsapp: string }) {
  return banco.aluna.create({
    data: {
      nome: a.nome,
      cpf: cpf(a.cpfBase),
      email: a.email,
      pais: "BR",
      whatsapp: a.whatsapp,
      data_nascimento: new Date(`${a.nascimento}T00:00:00Z`),
      estado: a.uf,
      cidade: a.cidade,
      cidade_ibge: ibge(a.uf, a.cidade),
      criado_por: autor,
    },
  });
}

type Parte = { forma: string; valor: string; parcelas: number; primeiroVencimento: Date };

/** registrarVenda: contrato com condições congeladas, partes e parcelas; onboarding (venda nova) ou Fase 1 (renovação). */
async function venda(o: {
  alunaId: number;
  plano: string;
  fechamento: Date;
  valorVendido?: string;
  justificativa?: string;
  partes: Parte[];
  renovacao?: { anteriorId: number; primeiroTreino: Date };
}) {
  const p = planos[o.plano]!;
  const valor = o.valorVendido ?? p.valor_padrao.toFixed(2);
  const pagoNoAto = o.partes.filter((x) => quitaNaOrigem(x.forma)).map((x) => x.primeiroVencimento);
  const contrato = await banco.contrato.create({
    data: {
      aluna_id: o.alunaId,
      plano_id: p.id,
      plano_nome: p.nome,
      plano_valor_padrao: p.valor_padrao,
      duracao_meses: p.duracao_meses,
      intervalo_troca_semanas: p.intervalo_troca_semanas,
      avaliacoes_posturais_incluidas: p.avaliacoes_posturais_incluidas,
      inclui_dieta: p.inclui_dieta,
      inclui_call_entrega: p.inclui_call_entrega,
      fotos_exigidas_onboarding: p.fotos_exigidas_onboarding,
      valor_vendido: valor,
      valor_vendido_justificativa: p.valor_padrao.equals(valor) ? null : (o.justificativa ?? null),
      data_fechamento: o.fechamento,
      data_primeiro_pagamento: pagoNoAto.length ? pagoNoAto.sort((a, b) => +a - +b)[0]! : null,
      estado: o.renovacao ? "ativo" : "em_onboarding",
      data_primeiro_treino: o.renovacao?.primeiroTreino ?? null,
      contrato_anterior_id: o.renovacao?.anteriorId ?? null,
      criado_por: autor,
    },
  });
  if (o.renovacao) {
    await abrirPrimeiraFase(contrato.id, o.renovacao.primeiroTreino);
    await banco.contrato.update({
      where: { id: o.renovacao.anteriorId },
      data: { estado: "encerrado", data_encerramento: o.renovacao.primeiroTreino, motivo_saida_id: ids.motivosSaida.get("fim_natural")!, motivo_saida_justificativa: null },
    });
  } else {
    await banco.onboarding.create({ data: { contrato_id: contrato.id, criado_por: autor } });
  }
  for (const [i, parte] of o.partes.entries()) {
    const formaId = ids.formas.get(parte.forma)!;
    const quita = quitaNaOrigem(parte.forma);
    const cond = await banco.contratoCondicaoPagamento.create({
      data: {
        contrato_id: contrato.id,
        forma_pagamento_id: formaId,
        quitacao_na_origem: quita,
        valor: parte.valor,
        quantidade_parcelas: parte.parcelas,
        data_primeiro_vencimento: parte.primeiroVencimento,
        ordem: i + 1,
        criado_por: autor,
      },
    });
    // gerarParcelasDaParte
    for (const g of gerarParcelas({ valor: parte.valor, quantidade: parte.parcelas, primeiroVencimento: parte.primeiroVencimento, quitacaoNaOrigem: quita })) {
      const parcela = await banco.parcela.create({
        data: { contrato_id: contrato.id, condicao_pagamento_id: cond.id, tipo: quita ? "entrada_unica" : "mensal", numero: g.numero, total: g.total, vencimento: g.vencimento, valor: g.valor.toFixed(2), criado_por: autor },
      });
      if (quita) {
        await banco.recebimento.create({
          data: { parcela_id: parcela.id, tipo: "baixa", data: g.vencimento, valor: g.valor.toFixed(2), forma_pagamento_id: formaId, automatico: true, criado_por: autor },
        });
      }
    }
  }
  return contrato;
}

const QUITA = new Set(["pix_a_vista", "cartao_a_vista", "cartao_parcelado", "transferencia", "dinheiro"]);
const quitaNaOrigem = (forma: string) => QUITA.has(forma);

/** marcarItemOnboarding (vários itens) com o prazo de entrega recalculado (RN-37). */
async function checklist(contratoId: number, itens: { cadastro_mfit?: Date; anamnese?: Date; fotos?: Date; contrato_assinado?: Date }) {
  const o = await banco.onboarding.findUniqueOrThrow({ where: { contrato_id: contratoId } });
  const datas = {
    cadastro_mfit: itens.cadastro_mfit ?? null,
    anamnese: itens.anamnese ?? null,
    fotos: itens.fotos ?? null,
    contrato_assinado: itens.contrato_assinado ?? null,
  };
  await banco.onboarding.update({
    where: { id: o.id },
    data: {
      cadastro_mfit_em: datas.cadastro_mfit,
      anamnese_em: datas.anamnese,
      fotos_em: datas.fotos,
      contrato_assinado_em: datas.contrato_assinado,
      prazo_entrega: prazoDeEntrega(datas),
    },
  });
}

async function abrirPrimeiraFase(contratoId: number, primeiroTreino: Date) {
  const c = await banco.contrato.findUniqueOrThrow({ where: { id: contratoId }, select: { duracao_meses: true, intervalo_troca_semanas: true } });
  const fase = await banco.faseTreino.create({ data: { contrato_id: contratoId, numero: 1, data_inicio: primeiroTreino, criado_por: autor } });
  await banco.fasePrevisaoOriginal.createMany({
    data: previsaoOriginal(primeiroTreino, c.duracao_meses, c.intervalo_troca_semanas).map((f) => ({
      contrato_id: contratoId,
      numero: f.numero,
      inicio_previsto: f.inicio,
      fim_previsto: f.fim,
      criado_por: autor,
    })),
  });
  return fase;
}

/** registrarEntregaTreinoInicial: Ativo, vigência e Fase 1 (RN-40, RN-45). */
async function entregaInicial(contratoId: number, data: Date, call?: Date) {
  await banco.contrato.update({ where: { id: contratoId }, data: { data_primeiro_treino: data, estado: "ativo" } });
  if (call) await banco.onboarding.update({ where: { contrato_id: contratoId }, data: { data_call_entrega: call } });
  return abrirPrimeiraFase(contratoId, data);
}

type Material = { fotos?: Date; anamnese?: Date; montagem?: Date; dieta?: Date };

/** Material da troca na fase (RN-53, RN-48, RN-55). */
async function material(faseId: number, m: Material) {
  await banco.faseTreino.update({
    where: { id: faseId },
    data: { fotos_em: m.fotos ?? null, anamnese_em: m.anamnese ?? null, montagem_em: m.montagem ?? null, dieta_enviada_em: m.dieta ?? null },
  });
}

/**
 * Ciclo de treino: entrega inicial e trocas (registrarEntregaFase). Antes de
 * cada entrega, a fase anterior recebe o material (fotos, anamnese, montagem
 * e dieta quando o plano inclui) nos dias que a antecedem.
 */
async function ciclo(contratoId: number, primeiroTreino: Date, entregas: Date[], opcoes: { call?: boolean; dieta?: boolean } = {}) {
  let fase = await entregaInicial(contratoId, primeiroTreino, opcoes.call ? primeiroTreino : undefined);
  for (const entrega of entregas) {
    await material(fase.id, { fotos: somarDias(entrega, -9), anamnese: somarDias(entrega, -8), montagem: somarDias(entrega, -3), dieta: opcoes.dieta ? somarDias(entrega, -1) : undefined });
    fase = await banco.faseTreino.create({
      data: { contrato_id: contratoId, numero: fase.numero + 1, data_inicio: entrega, call_entrega_em: opcoes.call ? entrega : null, criado_por: autor },
    });
  }
  return fase;
}

/** registrarBaixa (RN-64, RN-63, RN-67). */
async function baixa(parcelaId: number, data: Date, o: { encargos?: Decimal; forma?: string; observacao?: string } = {}) {
  const parcela = await banco.parcela.findUniqueOrThrow({
    where: { id: parcelaId },
    include: { condicao_pagamento: { include: { forma_pagamento: true } }, contrato: { select: { data_primeiro_pagamento: true } } },
  });
  const forma = o.forma ?? parcela.condicao_pagamento.forma_pagamento.codigo;
  const encargos = o.encargos ?? new Decimal(0);
  const bruto = new Decimal(parcela.valor.toFixed(2)).plus(encargos);
  await banco.recebimento.create({
    data: {
      parcela_id: parcelaId,
      tipo: "baixa",
      data,
      valor: parcela.valor.toFixed(2),
      valor_encargos: encargos.toFixed(2),
      valor_liquido: liquidoDe(forma, bruto).toFixed(2),
      forma_pagamento_id: ids.formas.get(forma)!,
      observacao: o.observacao ?? null,
      criado_por: autor,
    },
  });
  if (!parcela.contrato.data_primeiro_pagamento) {
    await banco.contrato.update({ where: { id: parcela.contrato_id }, data: { data_primeiro_pagamento: data } });
  }
}

/**
 * Baixas das parcelas mensais já vencidas. `atrasos[i]` descreve a i-ésima
 * parcela vencida: número = paga com esse atraso em dias (0 = em dia, com
 * encargos sugeridos quando > 0); null = continua em aberto.
 */
async function pagamentos(contratoId: number, atrasos: (number | null)[] = []) {
  const parcelas = await banco.parcela.findMany({ where: { contrato_id: contratoId, tipo: "mensal", vencimento: { lte: HOJE } }, orderBy: [{ vencimento: "asc" }, { id: "asc" }] });
  for (const [i, p] of parcelas.entries()) {
    const atraso = i < atrasos.length ? atrasos[i] : 0;
    if (atraso === null || atraso === undefined) continue;
    const data = atraso > 0 ? somarDias(p.vencimento, atraso) : somarDias(p.vencimento, -(i % 3)); // em dia: no vencimento ou até 2 dias antes
    if (data > HOJE) continue;
    const encargos = atraso > 0 ? encargosSugeridos(p.valor.toFixed(2), atraso).total : undefined;
    await baixa(p.id, data, { encargos, observacao: atraso > 0 ? `Pago com ${atraso} dias de atraso; encargos cobrados.` : undefined });
  }
}

/** conferirLiquido das entradas quitadas na origem há mais de `dias` dias (RN-63). */
async function conferirEntradas(contratoId: number, dias = 7) {
  const recs = await banco.recebimento.findMany({
    where: { automatico: true, valor_liquido: null, parcela: { contrato_id: contratoId } },
    include: { forma_pagamento: true, parcela: { include: { condicao_pagamento: true } } },
  });
  for (const r of recs) {
    if (diasCorridosEntre(r.data, HOJE) < dias) continue;
    const liq = liquidoDe(r.forma_pagamento.codigo, new Decimal(r.valor.toFixed(2)), r.parcela.condicao_pagamento.quantidade_parcelas);
    await banco.recebimento.update({ where: { id: r.id }, data: { valor_liquido: liq.toFixed(2) } });
  }
}

async function parcelasEmAberto(contratoId: number) {
  return banco.parcela.findMany({ where: { contrato_id: contratoId, tipo: "mensal", recebimentos: { none: {} } }, orderBy: { vencimento: "asc" } });
}

// ---------- cenários ----------

async function main() {
  const admin = await db.usuario.findFirst({ where: { perfil: "administrador", ativo: true, cancelado_em: null }, orderBy: { id: "asc" } });
  if (!admin) throw new Error("Nenhum administrador ativo: rode o seed antes.");
  if ((await db.aluna.count()) > 0) throw new Error("Já existem alunas cadastradas: os dados fictícios só entram em banco sem alunas.");
  autor = admin.id;
  banco = dbComo(autor);

  for (const f of await db.formaPagamento.findMany()) ids.formas.set(f.codigo, f.id);
  for (const m of await db.motivoSaida.findMany()) ids.motivosSaida.set(m.codigo, m.id);
  for (const m of await db.motivoNaoFechamento.findMany()) ids.motivosNao.set(m.codigo, m.id);
  for (const o of await db.origemLead.findMany()) ids.origens.set(o.codigo, o.id);
  for (const codigo of QUITA) if (!(await db.formaPagamento.findUnique({ where: { codigo } }))?.quitacao_na_origem) throw new Error(`Forma ${codigo} não é quitação na origem no banco.`);

  // Planos fictícios (RN-02). Durações de 6 e 12 meses (RN-74, RN-75).
  const PLANOS = {
    SE: { nome: "Semestral Essencial", duracao_meses: 6, valor_padrao: "1800.00", avaliacoes_posturais_incluidas: 1, inclui_dieta: false, inclui_call_entrega: false, fotos_exigidas_onboarding: 3, bonus: null },
    SC: { nome: "Semestral Completo", duracao_meses: 6, valor_padrao: "2400.00", avaliacoes_posturais_incluidas: 2, inclui_dieta: true, inclui_call_entrega: true, fotos_exigidas_onboarding: 4, bonus: null },
    AE: { nome: "Anual Essencial", duracao_meses: 12, valor_padrao: "3200.00", avaliacoes_posturais_incluidas: 2, inclui_dieta: false, inclui_call_entrega: true, fotos_exigidas_onboarding: 3, bonus: null },
    AP: { nome: "Anual Premium", duracao_meses: 12, valor_padrao: "4200.00", avaliacoes_posturais_incluidas: 4, inclui_dieta: true, inclui_call_entrega: true, fotos_exigidas_onboarding: 4, bonus: "Grupo VIP no WhatsApp" },
  } as const;
  for (const [k, p] of Object.entries(PLANOS)) planos[k] = await banco.plano.create({ data: { ...p, intervalo_troca_semanas: 8, criado_por: autor } });

  const n = (i: number) => `55279990${String(i).padStart(5, "0")}`;
  const al = (i: number, nome: string, uf: string, cidade: string, nascimento: string) =>
    criarAluna({ nome, email: `${nome.split(" ")[0]!.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")}.${i}@exemplo.com`, cpfBase: 123450000 + i * 7919, nascimento, uf, cidade, whatsapp: n(i) });

  // 1. Onboarding recém-aberto: só o cadastro no MFIT.
  {
    const a = await al(1, "Ana Beatriz Rocha", "ES", "Vitória", "1994-03-12");
    const c = await venda({ alunaId: a.id, plano: "SE", fechamento: atras(4), partes: [{ forma: "pix_a_vista", valor: "1800.00", parcelas: 1, primeiroVencimento: atras(4) }] });
    await checklist(c.id, { cadastro_mfit: atras(3) });
  }

  // 2. Onboarding completo, aguardando o treino inicial (prazo de 7 dias úteis correndo).
  {
    const a = await al(2, "Bruna Carvalho Lima", "SP", "São Paulo", "1990-07-25");
    const c = await venda({ alunaId: a.id, plano: "SC", fechamento: atras(12), partes: [{ forma: "boleto", valor: "2400.00", parcelas: 6, primeiroVencimento: atras(12) }] });
    await checklist(c.id, { cadastro_mfit: atras(11), anamnese: atras(9), fotos: atras(7), contrato_assinado: atras(4) });
    await pagamentos(c.id);
  }

  // 3. Onboarding parado há mais de 15 dias (pendência RN-42).
  {
    const a = await al(3, "Camila Duarte", "MG", "Belo Horizonte", "1988-11-02");
    const c = await venda({ alunaId: a.id, plano: "AE", fechamento: atras(24), partes: [{ forma: "pix_parcelado", valor: "3200.00", parcelas: 4, primeiroVencimento: atras(24) }] });
    await checklist(c.id, { cadastro_mfit: atras(22) });
    await pagamentos(c.id);
  }

  // 4. Ativa, Fase 1 no dia 20; veio de lead por indicação; cartão parcelado com líquido conferido.
  let daniela = 0;
  {
    const a = await al(4, "Daniela Fernandes", "RJ", "Rio de Janeiro", "1996-01-18");
    const c = await venda({ alunaId: a.id, plano: "AP", fechamento: atras(33), partes: [{ forma: "cartao_parcelado", valor: "4200.00", parcelas: 12, primeiroVencimento: atras(33) }] });
    daniela = c.id;
    await checklist(c.id, { cadastro_mfit: atras(32), anamnese: atras(30), fotos: atras(29), contrato_assinado: atras(27) });
    await ciclo(c.id, atras(20), [], { call: true, dieta: true });
    await conferirEntradas(c.id);
  }

  // 5. Semana 7 (dia 45 da Fase 1); entrada no Pix + Pix parcelado em dia.
  {
    const a = await al(5, "Eduarda Gomes", "PR", "Curitiba", "1992-05-30");
    const c = await venda({
      alunaId: a.id,
      plano: "SC",
      fechamento: atras(58),
      partes: [
        { forma: "pix_a_vista", valor: "600.00", parcelas: 1, primeiroVencimento: atras(58) },
        { forma: "pix_parcelado", valor: "1800.00", parcelas: 3, primeiroVencimento: atras(28) },
      ],
    });
    await checklist(c.id, { cadastro_mfit: atras(57), anamnese: atras(55), fotos: atras(54), contrato_assinado: atras(53) });
    await ciclo(c.id, atras(45), [], { call: true, dieta: true });
    await pagamentos(c.id);
    await conferirEntradas(c.id);
  }

  // 6. Material recebido para a troca (fotos + anamnese) na Fase 2; boleto 12x em dia.
  {
    const a = await al(6, "Fernanda Hilário", "SC", "Florianópolis", "1985-09-14");
    const c = await venda({ alunaId: a.id, plano: "AE", fechamento: atras(118), partes: [{ forma: "boleto", valor: "3200.00", parcelas: 12, primeiroVencimento: atras(118) }] });
    await checklist(c.id, { cadastro_mfit: atras(117), anamnese: atras(115), fotos: atras(113), contrato_assinado: atras(112) });
    const f = await ciclo(c.id, atras(104), [atras(50)], { call: true });
    await material(f.id, { fotos: atras(3), anamnese: atras(2) });
    await pagamentos(c.id);
  }

  // 7. Treino em montagem na Fase 2; cartão recorrente em dia.
  {
    const a = await al(7, "Gabriela Igarashi", "SP", "Campinas", "1998-12-08");
    const c = await venda({ alunaId: a.id, plano: "SE", fechamento: atras(115), partes: [{ forma: "cartao_recorrente", valor: "1800.00", parcelas: 6, primeiroVencimento: atras(115) }] });
    await checklist(c.id, { cadastro_mfit: atras(114), anamnese: atras(112), fotos: atras(111), contrato_assinado: atras(110) });
    const f = await ciclo(c.id, atras(106), [atras(52)]);
    await material(f.id, { fotos: atras(8), anamnese: atras(7), montagem: atras(1) });
    await pagamentos(c.id);
  }

  // 8. Troca ATRASADA (Fase 1 no dia 70); parcela vencida há 5 dias; uma paga com atraso.
  {
    const a = await al(8, "Helena Junqueira", "RS", "Porto Alegre", "1991-04-21");
    const c = await venda({ alunaId: a.id, plano: "SC", fechamento: atras(85), partes: [{ forma: "boleto", valor: "2400.00", parcelas: 6, primeiroVencimento: atras(66) }] });
    await checklist(c.id, { cadastro_mfit: atras(84), anamnese: atras(80), fotos: atras(78), contrato_assinado: atras(76) });
    await ciclo(c.id, atras(70), [], { call: true, dieta: true });
    await pagamentos(c.id, [0, 4, null]);
  }

  // 9. SUSPENSA por inadimplência: parcela vencida há quase 30 dias (RN-68).
  {
    const a = await al(9, "Isabela Kato", "BA", "Salvador", "1993-08-03");
    const c = await venda({ alunaId: a.id, plano: "AE", fechamento: atras(90), partes: [{ forma: "pix_parcelado", valor: "3200.00", parcelas: 10, primeiroVencimento: atras(90) }] });
    await checklist(c.id, { cadastro_mfit: atras(89), anamnese: atras(86), fotos: atras(85), contrato_assinado: atras(84) });
    await ciclo(c.id, atras(75), [atras(20)], { call: true });
    await pagamentos(c.id, [0, 8, null]);
    await banco.suspensaoContrato.create({
      data: { contrato_id: c.id, inicio: atras(15), justificativa: "Parcela vencida há mais de 10 dias, sem resposta às cobranças.", estado_anterior: "ativo", criado_por: autor },
    });
    await banco.contrato.update({ where: { id: c.id }, data: { estado: "suspenso_inadimplencia" } });
  }

  // 10. Inadimplência grave (mais de 45 dias): três boletos em aberto, contrato ainda ativo.
  {
    const a = await al(10, "Juliana Lopes", "GO", "Goiânia", "1987-02-17");
    const c = await venda({ alunaId: a.id, plano: "AP", fechamento: atras(160), partes: [{ forma: "boleto", valor: "4200.00", parcelas: 12, primeiroVencimento: atras(160) }] });
    await checklist(c.id, { cadastro_mfit: atras(159), anamnese: atras(157), fotos: atras(156), contrato_assinado: atras(155) });
    await ciclo(c.id, atras(150), [atras(94), atras(38)], { call: true, dieta: true });
    await pagamentos(c.id, [0, 0, 3, null, null, null]);
  }

  // 11. Pagou atrasado com encargos (multa + juros); Fase 2 no início.
  {
    const a = await al(11, "Larissa Moreira", "DF", "Brasília", "1999-06-11");
    const c = await venda({ alunaId: a.id, plano: "SE", fechamento: atras(80), partes: [{ forma: "boleto", valor: "1800.00", parcelas: 6, primeiroVencimento: atras(80) }] });
    await checklist(c.id, { cadastro_mfit: atras(79), anamnese: atras(77), fotos: atras(76), contrato_assinado: atras(75) });
    await ciclo(c.id, atras(70), [atras(14)]);
    await pagamentos(c.id, [0, 9, 12]);
  }

  // 12. PAUSA MÉDICA em andamento (retorno previsto em 20 dias).
  {
    const a = await al(12, "Mariana Nogueira", "PE", "Recife", "1989-10-29");
    const c = await venda({ alunaId: a.id, plano: "SC", fechamento: atras(92), partes: [{ forma: "pix_a_vista", valor: "2400.00", parcelas: 1, primeiroVencimento: atras(92) }] });
    await checklist(c.id, { cadastro_mfit: atras(91), anamnese: atras(89), fotos: atras(88), contrato_assinado: atras(87) });
    const f = await ciclo(c.id, atras(80), [atras(25)], { call: true, dieta: true });
    await banco.pausa.create({ data: { contrato_id: c.id, fase_id: f.id, inicio: atras(10), previsao_retorno: atras(-20), motivo: "Cirurgia no joelho: repouso por atestado médico.", criado_por: autor } });
    await banco.contrato.update({ where: { id: c.id }, data: { estado: "pausado" } });
    await conferirEntradas(c.id);
  }

  // 13. Pausa médica JÁ ENCERRADA (21 dias somados à vigência e à Fase 2).
  {
    const a = await al(13, "Natália Oliveira", "CE", "Fortaleza", "1995-03-05");
    const c = await venda({ alunaId: a.id, plano: "AP", fechamento: atras(150), partes: [{ forma: "cartao_parcelado", valor: "4200.00", parcelas: 10, primeiroVencimento: atras(150) }] });
    await checklist(c.id, { cadastro_mfit: atras(149), anamnese: atras(147), fotos: atras(146), contrato_assinado: atras(145) });
    const f1 = await entregaInicial(c.id, atras(140), atras(140));
    await material(f1.id, { fotos: atras(93), anamnese: atras(92), montagem: atras(87), dieta: atras(85) });
    const f2 = await banco.faseTreino.create({ data: { contrato_id: c.id, numero: 2, data_inicio: atras(84), call_entrega_em: atras(84), criado_por: autor } });
    await banco.pausa.create({ data: { contrato_id: c.id, fase_id: f2.id, inicio: atras(60), previsao_retorno: atras(40), motivo: "Lesão no ombro: fisioterapia.", retorno: atras(39), dias: 21, criado_por: autor } });
    await banco.faseTreino.update({ where: { id: f2.id }, data: { dias_pausados: 21 } });
    await banco.contrato.update({ where: { id: c.id }, data: { dias_pausados: 21 } });
    await material(f2.id, { fotos: atras(15), anamnese: atras(14), montagem: atras(10), dieta: atras(9) });
    await banco.faseTreino.create({ data: { contrato_id: c.id, numero: 3, data_inicio: atras(8), call_entrega_em: atras(8), criado_por: autor } });
    await conferirEntradas(c.id);
  }

  // 14. ÚLTIMA FASE: momento do contato de renovação.
  {
    const a = await al(14, "Paula Queiroz", "ES", "Vila Velha", "1990-01-23");
    const c = await venda({ alunaId: a.id, plano: "SE", fechamento: atras(180), partes: [{ forma: "pix_parcelado", valor: "1800.00", parcelas: 6, primeiroVencimento: atras(180) }] });
    await checklist(c.id, { cadastro_mfit: atras(179), anamnese: atras(177), fotos: atras(176), contrato_assinado: atras(175) });
    await ciclo(c.id, atras(170), [atras(114), atras(58), atras(2)]);
    await pagamentos(c.id);
  }

  // 15. VIGÊNCIA ENCERRADA sem renovação nem encerramento registrados.
  {
    const a = await al(15, "Rafaela Santos", "SP", "São Paulo", "1986-07-07");
    const c = await venda({ alunaId: a.id, plano: "SE", fechamento: atras(200), partes: [{ forma: "cartao_a_vista", valor: "1800.00", parcelas: 1, primeiroVencimento: atras(200) }] });
    await checklist(c.id, { cadastro_mfit: atras(199), anamnese: atras(197), fotos: atras(196), contrato_assinado: atras(195) });
    await ciclo(c.id, atras(190), [atras(134), atras(78), atras(22)]);
    await conferirEntradas(c.id);
  }

  // 16. ENCERRADA sem renovar (Mudança de rotina); depois volta como lead de ex-aluna.
  let sabrina = 0;
  {
    const a = await al(16, "Sabrina Teixeira", "MG", "Juiz de Fora", "1993-12-19");
    sabrina = a.id;
    const c = await venda({ alunaId: a.id, plano: "SC", fechamento: atras(230), partes: [{ forma: "boleto", valor: "2400.00", parcelas: 6, primeiroVencimento: atras(230) }] });
    await checklist(c.id, { cadastro_mfit: atras(229), anamnese: atras(227), fotos: atras(226), contrato_assinado: atras(224) });
    await ciclo(c.id, atras(215), [atras(159), atras(103), atras(47)], { call: true, dieta: true });
    await pagamentos(c.id, [0, 0, 6, 0, 0, 0]);
    await banco.contrato.update({
      where: { id: c.id },
      data: { estado: "encerrado", data_encerramento: atras(30), motivo_saida_id: ids.motivosSaida.get("mudanca_rotina")!, motivo_saida_justificativa: "Mudou de emprego e ficou sem horário para treinar." },
    });
  }

  // 17. RENOVAÇÃO: semestral encerrado como Fim natural; anual com desconto de fidelidade.
  {
    const a = await al(17, "Tatiane Uchoa", "SC", "Florianópolis", "1984-05-16");
    const c1 = await venda({ alunaId: a.id, plano: "SE", fechamento: atras(260), partes: [{ forma: "pix_parcelado", valor: "1800.00", parcelas: 6, primeiroVencimento: atras(260) }] });
    await checklist(c1.id, { cadastro_mfit: atras(259), anamnese: atras(257), fotos: atras(256), contrato_assinado: atras(254) });
    const ultima = await ciclo(c1.id, atras(248), [atras(192), atras(136), atras(80)]);
    await pagamentos(c1.id);
    await material(ultima.id, { fotos: atras(70), anamnese: atras(69) });
    const c2 = await venda({
      alunaId: a.id,
      plano: "AE",
      fechamento: atras(75),
      valorVendido: "2880.00",
      justificativa: "Desconto de fidelidade de 10% na renovação.",
      partes: [{ forma: "pix_a_vista", valor: "2880.00", parcelas: 1, primeiroVencimento: atras(75) }],
      renovacao: { anteriorId: c1.id, primeiroTreino: atras(66) },
    });
    const f1 = await banco.faseTreino.findFirstOrThrow({ where: { contrato_id: c2.id, numero: 1 } });
    await banco.faseTreino.update({ where: { id: f1.id }, data: { call_entrega_em: atras(66) } });
    await material(f1.id, { fotos: atras(18), anamnese: atras(17), montagem: atras(13) });
    await banco.faseTreino.create({ data: { contrato_id: c2.id, numero: 2, data_inicio: atras(10), call_entrega_em: atras(10), criado_por: autor } });
    await conferirEntradas(c2.id);
  }

  // 18. ABANDONO: sem resposta há semanas; parcelas seguem sendo cobradas (RN-85).
  {
    const a = await al(18, "Vanessa Ribeiro", "RJ", "Rio de Janeiro", "1997-08-27");
    const c = await venda({ alunaId: a.id, plano: "SC", fechamento: atras(110), partes: [{ forma: "boleto", valor: "2400.00", parcelas: 6, primeiroVencimento: atras(110) }] });
    await checklist(c.id, { cadastro_mfit: atras(109), anamnese: atras(106), fotos: atras(105), contrato_assinado: atras(104) });
    await ciclo(c.id, atras(98), [atras(40)], { call: true, dieta: true });
    await pagamentos(c.id, [0, 0, 6, null]);
    await banco.abandono.create({
      data: { contrato_id: c.id, inicio: atras(12), justificativa: "Sem resposta no WhatsApp e no e-mail há mais de 30 dias; não registra treinos no MFIT.", estado_anterior: "ativo", criado_por: autor },
    });
    await banco.contrato.update({ where: { id: c.id }, data: { estado: "abandonado" } });
  }

  // 19. Ativa, Fase 1 com avaliação postural, ajuste e observações; Pix + cartão recorrente.
  {
    const a = await al(19, "Yasmin Viana", "ES", "Serra", "2000-02-09");
    const c = await venda({
      alunaId: a.id,
      plano: "AP",
      fechamento: atras(40),
      partes: [
        { forma: "pix_a_vista", valor: "1200.00", parcelas: 1, primeiroVencimento: atras(40) },
        { forma: "cartao_recorrente", valor: "3000.00", parcelas: 6, primeiroVencimento: atras(40) },
      ],
    });
    await checklist(c.id, { cadastro_mfit: atras(39), anamnese: atras(37), fotos: atras(36), contrato_assinado: atras(35) });
    const f = await ciclo(c.id, atras(30), [], { call: true, dieta: true });
    await banco.avaliacaoPostural.create({ data: { contrato_id: c.id, fase_id: f.id, data: atras(25), criado_por: autor } });
    await banco.ajusteFase.create({ data: { fase_id: f.id, data: atras(15), descricao: "Troca do agachamento livre por leg press 45° (desconforto lombar).", criado_por: autor } });
    await banco.faseTreino.update({ where: { id: f.id }, data: { observacoes: "Prefere treinar de manhã. Atenção à lombar nas próximas fases." } });
    await pagamentos(c.id);
    await conferirEntradas(c.id);
  }

  // 20. Venda recente vinda de lead do Instagram; onboarding pela metade.
  let bianca = { aluna: 0, contrato: 0 };
  {
    const a = await al(20, "Bianca Werneck", "SP", "Campinas", "1995-11-30");
    const c = await venda({ alunaId: a.id, plano: "AE", fechamento: atras(6), partes: [{ forma: "transferencia", valor: "3200.00", parcelas: 1, primeiroVencimento: atras(6) }] });
    await checklist(c.id, { cadastro_mfit: atras(5), contrato_assinado: atras(4) });
    bianca = { aluna: a.id, contrato: c.id };
  }

  // ---------- Comercial: funil de leads ----------
  const lead = async (l: { nome: string; origem: string; entrada: number; tel: number; email?: string; alunaId?: number; observacoes?: string }) =>
    banco.lead.create({
      data: { nome: l.nome, whatsapp: n(l.tel), pais: "BR", email: l.email ?? null, origem_id: ids.origens.get(l.origem)!, data_entrada: atras(l.entrada), aluna_id: l.alunaId ?? null, observacoes: l.observacoes ?? null, criado_por: autor },
    });
  const contato = (leadId: number, dias: number, descricao: string) => banco.interacaoLead.create({ data: { lead_id: leadId, data: atras(dias), descricao, criado_por: autor } });
  const callEm = (dias: number, hora: number) => new Date(atras(dias).getTime() + (hora + 3) * 3600_000); // hora de Brasília

  {
    const l = await lead({ nome: "Bianca Werneck", origem: "instagram", entrada: 15, tel: 20, email: "bianca.20@exemplo.com" });
    await contato(l.id, 14, "Respondeu ao story; pediu valores dos planos.");
    await banco.lead.update({ where: { id: l.id }, data: { estado: "call_agendada", call_agendada_para: callEm(10, 19) } });
    await banco.lead.update({ where: { id: l.id }, data: { estado: "call_realizada", call_realizada_em: atras(10) } });
    await banco.lead.update({ where: { id: l.id }, data: { estado: "fechou", contrato_id: bianca.contrato, aluna_id: bianca.aluna, desfecho_em: atras(6) } });
  }
  {
    const l = await lead({ nome: "Daniela Fernandes", origem: "indicacao", entrada: 40, tel: 4, observacoes: "Indicada pela Yasmin." });
    await banco.lead.update({ where: { id: l.id }, data: { estado: "call_realizada", call_agendada_para: callEm(37, 20), call_realizada_em: atras(37) } });
    const c = await banco.contrato.findUniqueOrThrow({ where: { id: daniela }, select: { aluna_id: true } });
    await banco.lead.update({ where: { id: l.id }, data: { estado: "fechou", contrato_id: daniela, aluna_id: c.aluna_id, desfecho_em: atras(33) } });
  }
  {
    const l = await lead({ nome: "Sabrina Teixeira", origem: "ex_aluna", entrada: 5, tel: 16, alunaId: sabrina, observacoes: "Quer voltar em janeiro, com o plano anual." });
    await contato(l.id, 4, "Mandou mensagem dizendo que a rotina estabilizou.");
    await banco.lead.update({ where: { id: l.id }, data: { estado: "call_agendada", call_agendada_para: callEm(-2, 19) } });
  }
  await lead({ nome: "Priscila Andrade", origem: "anuncio", entrada: 2, tel: 101, email: "priscila.a@exemplo.com" });
  {
    const l = await lead({ nome: "Renata Barbosa", origem: "instagram", entrada: 8, tel: 102 });
    await contato(l.id, 6, "Enviou dúvidas sobre o plano semestral; respondidas por áudio.");
  }
  await lead({ nome: "Simone Castro", origem: "instagram", entrada: 45, tel: 103, observacoes: "Pediu valores e não respondeu mais." });
  {
    const l = await lead({ nome: "Talita Dias", origem: "indicacao", entrada: 30, tel: 104 });
    await banco.lead.update({ where: { id: l.id }, data: { estado: "call_realizada", call_agendada_para: callEm(25, 18), call_realizada_em: atras(25) } });
    await banco.lead.update({ where: { id: l.id }, data: { estado: "nao_fechou", desfecho_em: atras(20), motivo_nao_fechamento_id: ids.motivosNao.get("preco")! } });
  }
  {
    const l = await lead({ nome: "Úrsula Esteves", origem: "anuncio", entrada: 60, tel: 105 });
    await contato(l.id, 55, "Disse que só consegue começar depois das férias.");
    await banco.lead.update({ where: { id: l.id }, data: { estado: "nao_fechou", desfecho_em: atras(50), motivo_nao_fechamento_id: ids.motivosNao.get("timing")! } });
  }
  {
    const l = await lead({ nome: "Vitória Farias", origem: "outro", entrada: 20, tel: 106, observacoes: "Conheceu pelo podcast." });
    await banco.lead.update({ where: { id: l.id }, data: { estado: "call_realizada", call_agendada_para: callEm(14, 12), call_realizada_em: atras(14) } });
    await contato(l.id, 10, "Vai conversar com o marido e dar retorno.");
  }
  {
    const l = await lead({ nome: "Wanda Gusmão", origem: "instagram", entrada: 100, tel: 107 });
    await banco.lead.update({ where: { id: l.id }, data: { estado: "nao_fechou", desfecho_em: atras(95), motivo_nao_fechamento_id: ids.motivosNao.get("concorrente")! } });
  }
  {
    const l = await lead({ nome: "Xênia Holanda", origem: "anuncio", entrada: 140, tel: 108 });
    await banco.lead.update({ where: { id: l.id }, data: { estado: "call_realizada", call_agendada_para: callEm(135, 19), call_realizada_em: atras(135) } });
    await banco.lead.update({ where: { id: l.id }, data: { estado: "nao_fechou", desfecho_em: atras(130), motivo_nao_fechamento_id: ids.motivosNao.get("sem_perfil")! } });
  }

  const resumo = {
    planos: await db.plano.count(),
    alunas: await db.aluna.count(),
    contratos: await db.contrato.count(),
    parcelas: await db.parcela.count(),
    recebimentos: await db.recebimento.count(),
    fases: await db.faseTreino.count(),
    leads: await db.lead.count(),
    emAberto: (await Promise.all((await db.contrato.findMany({ select: { id: true } })).map((c) => parcelasEmAberto(c.id)))).flat().filter((p) => p.vencimento < HOJE).length,
  };
  console.log("Dados fictícios criados:", resumo);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
