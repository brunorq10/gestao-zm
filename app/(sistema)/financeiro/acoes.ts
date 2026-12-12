"use server";

// Financeiro (RN-59 a RN-72). Permissão no servidor (RN-94); gravação pelo
// cliente auditado (RN-88, RN-65). Dinheiro sempre em decimal.js.
import Decimal from "decimal.js";
import { revalidatePath } from "next/cache";
import { dbDaSessao } from "@/lib/auth/sessao";
import { esquemaJustificativa } from "@/lib/cadastro/esquemas";
import type { DbAuditado } from "@/lib/db";
import { formatarMoeda, hojeEmSaoPaulo } from "@/lib/formatacao";
import { lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { lerValorMonetario } from "@/lib/regras/moeda";
import { situacaoParcela } from "@/lib/regras/parcelas";
import { recebidoDaParcela } from "./calculo";

type Resultado = { ok: true } | { ok: false; erro: string; campos?: Partial<Record<string, string>> };

const invalido = (campos: Record<string, string>): Resultado => ({ ok: false, erro: "Revise os campos destacados.", campos });

function lerData(texto: string, rotulo: string, { futuraOk = false } = {}): Date | string {
  const data = lerDiaCalendario(texto);
  if (!data) return `Informe ${rotulo}.`;
  if (!futuraOk && data > hojeEmSaoPaulo()) return "Não pode ser uma data futura.";
  return data;
}

/** Valor digitado ("1.234,56"); vazio vira null quando opcional. */
function lerValor(texto: string, { opcional = false, positivo = true } = {}): Decimal | null | string {
  if (!texto.trim()) return opcional ? null : "Informe o valor.";
  const lido = lerValorMonetario(texto);
  if (lido === null) return "Valor inválido.";
  const v = new Decimal(lido);
  if (positivo && v.lessThanOrEqualTo(0)) return "Precisa ser maior que zero.";
  return v;
}

function caminhos(contratoId: number, alunaId: number) {
  revalidatePath("/financeiro");
  revalidatePath(`/contratos/${contratoId}`);
  revalidatePath(`/alunas/${alunaId}`);
}

const SELECAO_PARCELA = {
  id: true,
  contrato_id: true,
  valor: true,
  vencimento: true,
  cancelado_em: true,
  contrato: { select: { aluna_id: true, cancelado_em: true, data_primeiro_pagamento: true } },
  recebimentos: { where: { cancelado_em: null }, select: { tipo: true, valor: true } },
} as const;

/**
 * RN-64 a RN-66: baixa manual com data, valor, forma e líquido (RN-63).
 * Parcial permitida. Encargos (RN-67) são opcionais: cobrar é decisão
 * registrada aqui. A primeira baixa preenche a data do 1º pagamento do
 * contrato, se estiver vazia (RN-27).
 */
export async function registrarBaixa(
  parcelaId: number,
  entrada: { data: string; valor: string; encargos: string; liquido: string; forma_pagamento_id: string; observacao: string },
): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_financeiro");
  const campos: Record<string, string> = {};
  const data = lerData(entrada.data, "a data do pagamento");
  if (typeof data === "string") campos.data = data;
  const valor = lerValor(entrada.valor);
  if (typeof valor === "string") campos.valor = valor;
  const encargos = lerValor(entrada.encargos, { opcional: true, positivo: false });
  if (typeof encargos === "string") campos.encargos = encargos;
  const liquido = lerValor(entrada.liquido, { positivo: false });
  if (typeof liquido === "string") campos.liquido = liquido;
  const formaId = Number(entrada.forma_pagamento_id);
  if (!Number.isInteger(formaId) || formaId <= 0) campos.forma_pagamento_id = "Escolha a forma de pagamento.";
  const observacao = entrada.observacao.trim();
  if (observacao.length > 1000) campos.observacao = "Use até 1000 caracteres.";
  if (Object.keys(campos).length) return invalido(campos);
  const v = valor as Decimal;
  const enc = (encargos as Decimal | null) ?? new Decimal(0);
  const liq = liquido as Decimal;
  if (liq.greaterThan(v.plus(enc))) return invalido({ liquido: "O líquido não pode passar do valor recebido (valor + encargos)." });

  let destino = { contrato: 0, aluna: 0 };
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const parcela = await banco.parcela.findUnique({ where: { id: parcelaId }, select: SELECAO_PARCELA });
    if (!parcela || parcela.cancelado_em || parcela.contrato.cancelado_em) return { ok: false, erro: "Parcela não encontrada." };
    const forma = await banco.formaPagamento.findUnique({ where: { id: formaId }, select: { ativo: true, cancelado_em: true } });
    if (!forma || !forma.ativo || forma.cancelado_em) return invalido({ forma_pagamento_id: "Forma de pagamento inativa ou inexistente." });
    const s = situacaoParcela({ valor: parcela.valor.toFixed(2), vencimento: parcela.vencimento, recebido: recebidoDaParcela(parcela.recebimentos) }, hojeEmSaoPaulo());
    if (s.saldo.isZero()) return { ok: false, erro: "Esta parcela já está paga." };
    if (v.greaterThan(s.saldo)) return invalido({ valor: `Maior que o saldo em aberto (${formatarMoeda(s.saldo)}).` });
    destino = { contrato: parcela.contrato_id, aluna: parcela.contrato.aluna_id };

    await banco.recebimento.create({
      data: {
        parcela_id: parcelaId,
        tipo: "baixa",
        data: data as Date,
        valor: v.toFixed(2),
        valor_encargos: enc.toFixed(2),
        valor_liquido: liq.toFixed(2),
        forma_pagamento_id: formaId,
        observacao: observacao || null,
        criado_por: usuario.id,
      },
    });
    if (!parcela.contrato.data_primeiro_pagamento) {
      await banco.contrato.update({ where: { id: parcela.contrato_id }, data: { data_primeiro_pagamento: data as Date } });
    }
    return { ok: true };
  });

  if (resultado.ok) caminhos(destino.contrato, destino.aluna);
  return resultado;
}

/**
 * RN-72: lançamento errado é estornado com justificativa. O estorno é um
 * registro próprio que anula a baixa inteira; os dois ficam visíveis. A
 * parcela volta a ter o saldo.
 */
export async function estornarRecebimento(recebimentoId: number, justificativa: string): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_financeiro");
  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return invalido({ justificativa: texto.error.issues[0]?.message ?? "Justificativa inválida." });

  let destino = { contrato: 0, aluna: 0 };
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const r = await banco.recebimento.findUnique({
      where: { id: recebimentoId },
      include: { estorno: { select: { id: true } }, parcela: { select: { contrato_id: true, cancelado_em: true, contrato: { select: { aluna_id: true } } } } },
    });
    if (!r || r.cancelado_em || r.parcela.cancelado_em) return { ok: false, erro: "Lançamento não encontrado." };
    if (r.tipo !== "baixa") return { ok: false, erro: "Só baixas podem ser estornadas." };
    if (r.estorno) return { ok: false, erro: "Esta baixa já foi estornada." };
    destino = { contrato: r.parcela.contrato_id, aluna: r.parcela.contrato.aluna_id };
    await banco.recebimento.create({
      data: {
        parcela_id: r.parcela_id,
        tipo: "estorno",
        estorno_de_id: r.id,
        data: hojeEmSaoPaulo(),
        valor: r.valor,
        valor_encargos: r.valor_encargos,
        valor_liquido: r.valor_liquido,
        forma_pagamento_id: r.forma_pagamento_id,
        justificativa: texto.data,
        criado_por: usuario.id,
      },
    });
    return { ok: true };
  });

  if (resultado.ok) caminhos(destino.contrato, destino.aluna);
  return resultado;
}

/** RN-63: conferência do líquido de uma baixa (a entrada quitada na origem nasce "a conferir"). */
export async function conferirLiquido(recebimentoId: number, texto: string): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_financeiro");
  const liquido = lerValor(texto, { positivo: false });
  if (typeof liquido === "string") return invalido({ liquido });

  let destino = { contrato: 0, aluna: 0 };
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const r = await banco.recebimento.findUnique({
      where: { id: recebimentoId },
      include: { estorno: { select: { id: true } }, parcela: { select: { contrato_id: true, contrato: { select: { aluna_id: true } } } } },
    });
    if (!r || r.cancelado_em) return { ok: false, erro: "Lançamento não encontrado." };
    if (r.tipo !== "baixa" || r.estorno) return { ok: false, erro: "Só baixas não estornadas têm líquido a conferir." };
    if (liquido!.greaterThan(r.valor.plus(r.valor_encargos))) return invalido({ liquido: "O líquido não pode passar do valor recebido." });
    destino = { contrato: r.parcela.contrato_id, aluna: r.parcela.contrato.aluna_id };
    await banco.recebimento.update({ where: { id: recebimentoId }, data: { valor_liquido: liquido!.toFixed(2) } });
    return { ok: true };
  });

  if (resultado.ok) caminhos(destino.contrato, destino.aluna);
  return resultado;
}

/**
 * RN-71: estorno de cartão pela operadora gera cobrança, não baixa
 * negativa. Registra o estorno e cria uma parcela devida pela aluna: o
 * valor estornado + a multa informada na hora (decisão de 29/09/2026).
 */
export async function registrarEstornoOperadora(
  recebimentoId: number,
  entrada: { data: string; multa: string; vencimento: string; justificativa: string },
): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_financeiro");
  const campos: Record<string, string> = {};
  const data = lerData(entrada.data, "a data do estorno");
  if (typeof data === "string") campos.data = data;
  const multa = lerValor(entrada.multa, { opcional: true, positivo: false });
  if (typeof multa === "string") campos.multa = multa;
  const vencimento = lerData(entrada.vencimento, "o vencimento da cobrança", { futuraOk: true });
  if (typeof vencimento === "string") campos.vencimento = vencimento;
  const texto = esquemaJustificativa.safeParse(entrada.justificativa);
  if (!texto.success) campos.justificativa = texto.error.issues[0]?.message ?? "Justificativa inválida.";
  if (Object.keys(campos).length) return invalido(campos);

  let destino = { contrato: 0, aluna: 0 };
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const r = await banco.recebimento.findUnique({
      where: { id: recebimentoId },
      include: {
        estorno: { select: { id: true } },
        forma_pagamento: { select: { codigo: true } },
        parcela: { select: { contrato_id: true, condicao_pagamento_id: true, cancelado_em: true, contrato: { select: { aluna_id: true } } } },
      },
    });
    if (!r || r.cancelado_em || r.parcela.cancelado_em) return { ok: false, erro: "Lançamento não encontrado." };
    if (r.tipo !== "baixa" || r.estorno) return { ok: false, erro: "Só baixas não estornadas podem receber estorno da operadora." };
    if (!r.forma_pagamento.codigo.startsWith("cartao")) return { ok: false, erro: "Estorno da operadora só se aplica a pagamentos em cartão." };
    if ((data as Date) < r.data) return invalido({ data: "Anterior ao pagamento estornado." });
    destino = { contrato: r.parcela.contrato_id, aluna: r.parcela.contrato.aluna_id };

    const m = (multa as Decimal | null) ?? new Decimal(0);
    const estorno = await banco.recebimento.create({
      data: {
        parcela_id: r.parcela_id,
        tipo: "estorno_operadora",
        estorno_de_id: r.id,
        data: data as Date,
        valor: r.valor,
        valor_encargos: r.valor_encargos,
        valor_liquido: r.valor_liquido,
        forma_pagamento_id: r.forma_pagamento_id,
        justificativa: texto.data!,
        criado_por: usuario.id,
      },
      select: { id: true },
    });
    await banco.parcela.create({
      data: {
        contrato_id: r.parcela.contrato_id,
        condicao_pagamento_id: r.parcela.condicao_pagamento_id,
        tipo: "cobranca_estorno",
        numero: 1,
        total: 1,
        vencimento: vencimento as Date,
        valor: r.valor.plus(m).toFixed(2),
        multa: m.toFixed(2),
        recebimento_origem_id: estorno.id,
        criado_por: usuario.id,
      },
    });
    return { ok: true };
  });

  if (resultado.ok) caminhos(destino.contrato, destino.aluna);
  return resultado;
}

/** Maior atraso entre as parcelas em aberto do contrato (RN-67 a RN-70). */
async function atrasoDoContrato(banco: DbAuditado, contratoId: number) {
  const parcelas = await banco.parcela.findMany({
    where: { contrato_id: contratoId, cancelado_em: null },
    select: { valor: true, vencimento: true, recebimentos: { where: { cancelado_em: null }, select: { tipo: true, valor: true } } },
  });
  const hoje = hojeEmSaoPaulo();
  let dias = 0;
  let vencido = new Decimal(0);
  for (const p of parcelas) {
    const s = situacaoParcela({ valor: p.valor.toFixed(2), vencimento: p.vencimento, recebido: recebidoDaParcela(p.recebimentos) }, hoje);
    if (s.estado === "vencida") {
      dias = Math.max(dias, s.diasAtraso);
      vencido = vencido.plus(s.saldo);
    }
  }
  return { dias, vencido };
}

function caminhosContrato(contratoId: number, alunaId: number) {
  caminhos(contratoId, alunaId);
  revalidatePath("/trocas");
  revalidatePath(`/trocas/${contratoId}`);
  revalidatePath("/onboarding");
  revalidatePath("/trocas/visao-geral");
}

/**
 * RN-68: suspensão por inadimplência é manual, com data e justificativa, e
 * só é oferecida acima de 10 dias de atraso. RN-69: não pausa nem prorroga
 * nada — só muda o estado; as trocas ficam bloqueadas (decisão de 29/09/2026).
 */
export async function suspenderContrato(contratoId: number, entrada: { data: string; justificativa: string }): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_financeiro");
  const data = lerData(entrada.data, "a data da suspensão");
  const texto = esquemaJustificativa.safeParse(entrada.justificativa);
  const campos: Record<string, string> = {};
  if (typeof data === "string") campos.data = data;
  if (!texto.success) campos.justificativa = texto.error.issues[0]?.message ?? "Justificativa inválida.";
  if (Object.keys(campos).length) return invalido(campos);

  let alunaId = 0;
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const c = await banco.contrato.findUnique({ where: { id: contratoId }, select: { aluna_id: true, estado: true, cancelado_em: true, data_fechamento: true } });
    if (!c || c.cancelado_em) return { ok: false, erro: "Contrato não encontrado." };
    if (c.estado !== "ativo" && c.estado !== "em_onboarding") return { ok: false, erro: "Só contratos em onboarding ou ativos podem ser suspensos." };
    if ((data as Date) < c.data_fechamento) return invalido({ data: "Anterior ao fechamento da venda." });
    const { dias } = await atrasoDoContrato(banco, contratoId);
    if (dias <= 10) return { ok: false, erro: "A suspensão só é autorizada com parcela vencida há mais de 10 dias." };
    alunaId = c.aluna_id;
    await banco.suspensaoContrato.create({
      data: { contrato_id: contratoId, inicio: data as Date, justificativa: texto.data!, estado_anterior: c.estado, criado_por: usuario.id },
    });
    await banco.contrato.update({ where: { id: contratoId }, data: { estado: "suspenso_inadimplencia" } });
    return { ok: true };
  });

  if (resultado.ok) caminhosContrato(contratoId, alunaId);
  return resultado;
}

/**
 * RN-70: a suspensão é reversível. A reativação pode acontecer a qualquer
 * momento, com justificativa, mesmo com débito em aberto (decisão de
 * 29/09/2026: ex. acordo de pagamento). O contrato volta ao estado de antes.
 */
export async function reativarContrato(contratoId: number, entrada: { data: string; justificativa: string }): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_financeiro");
  const data = lerData(entrada.data, "a data da reativação");
  const texto = esquemaJustificativa.safeParse(entrada.justificativa);
  const campos: Record<string, string> = {};
  if (typeof data === "string") campos.data = data;
  if (!texto.success) campos.justificativa = texto.error.issues[0]?.message ?? "Justificativa inválida.";
  if (Object.keys(campos).length) return invalido(campos);

  let alunaId = 0;
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const c = await banco.contrato.findUnique({ where: { id: contratoId }, select: { aluna_id: true, estado: true, cancelado_em: true } });
    if (!c || c.cancelado_em) return { ok: false, erro: "Contrato não encontrado." };
    const aberta = await banco.suspensaoContrato.findFirst({ where: { contrato_id: contratoId, fim: null, cancelado_em: null } });
    if (c.estado !== "suspenso_inadimplencia" || !aberta) return { ok: false, erro: "Este contrato não está suspenso." };
    if ((data as Date) < aberta.inicio) return invalido({ data: "Anterior ao início da suspensão." });
    alunaId = c.aluna_id;
    await banco.suspensaoContrato.update({ where: { id: aberta.id }, data: { fim: data as Date, justificativa_fim: texto.data! } });
    await banco.contrato.update({ where: { id: contratoId }, data: { estado: aberta.estado_anterior } });
    return { ok: true };
  });

  if (resultado.ok) caminhosContrato(contratoId, alunaId);
  return resultado;
}
