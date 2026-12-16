"use server";

// Fases de treino (RN-45 a RN-58). Permissão no servidor (RN-94); gravação
// pelo cliente auditado (RN-88). Toda ação exige contrato Ativo.
import { revalidatePath } from "next/cache";
import { dbDaSessao } from "@/lib/auth/sessao";
import { esquemaJustificativa } from "@/lib/cadastro/esquemas";
import type { DbAuditado } from "@/lib/db";
import { cancelarPrevisaoOriginal, gravarPrevisaoOriginal } from "@/lib/fases/gravacao";
import { formatarDiaCalendario, hojeEmSaoPaulo } from "@/lib/formatacao";
import { lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { diasCorridosEntre } from "@/lib/regras/dias-uteis";
import { fimDaVigencia, limiteDeFases, saldoAvaliacoes, situacaoFase } from "@/lib/regras/fases";

type Resultado = { ok: true } | { ok: false; erro: string; campos?: Partial<Record<string, string>> };

export type ItemFase = "fotos" | "anamnese" | "montagem" | "dieta";
const COLUNA: Record<ItemFase, "fotos_em" | "anamnese_em" | "montagem_em" | "dieta_enviada_em"> = {
  fotos: "fotos_em",
  anamnese: "anamnese_em",
  montagem: "montagem_em",
  dieta: "dieta_enviada_em",
};

const invalido = (campo: string, mensagem: string): Resultado => ({ ok: false, erro: "Revise os campos destacados.", campos: { [campo]: mensagem } });

function lerDataPassada(texto: string, rotulo: string): Date | string {
  const data = lerDiaCalendario(texto);
  if (!data) return `Informe ${rotulo}.`;
  if (data > hojeEmSaoPaulo()) return "Não pode ser uma data futura.";
  return data;
}

function caminhos(contratoId: number, alunaId: number) {
  revalidatePath(`/contratos/${contratoId}`);
  revalidatePath(`/alunas/${alunaId}`);
  revalidatePath("/alunas");
  revalidatePath("/onboarding");
  revalidatePath("/trocas");
}

const SELECAO_FASE = {
  id: true,
  numero: true,
  contrato_id: true,
  data_inicio: true,
  dias_pausados: true,
  fotos_em: true,
  anamnese_em: true,
  montagem_em: true,
  dieta_enviada_em: true,
  call_entrega_em: true,
  cancelado_em: true,
  contrato: {
    select: {
      aluna_id: true,
      estado: true,
      cancelado_em: true,
      data_fechamento: true,
      data_primeiro_treino: true,
      duracao_meses: true,
      intervalo_troca_semanas: true,
      inclui_dieta: true,
      inclui_call_entrega: true,
      avaliacoes_posturais_incluidas: true,
      contrato_anterior_id: true,
      dias_pausados: true,
      dias_prorrogados: true,
    },
  },
} as const;

/** Fase válida de contrato Ativo, com as vizinhas (anterior e seguinte) e o que dela depende. */
async function carregarFase(banco: DbAuditado, faseId: number) {
  const fase = await banco.faseTreino.findUnique({ where: { id: faseId }, select: SELECAO_FASE });
  if (!fase || fase.cancelado_em) return { ok: false, erro: "Fase não encontrada." } as const;
  const c = fase.contrato;
  if (c.cancelado_em) return { ok: false, erro: "Contrato cancelado." } as const;
  if (c.estado === "pausado") return { ok: false, erro: "Contrato em pausa médica: registre o retorno antes." } as const;
  if (c.estado === "suspenso_inadimplencia") return { ok: false, erro: "Contrato suspenso por inadimplência: as trocas e o onboarding ficam bloqueados até a reativação." } as const;
  if (c.estado !== "ativo" || !c.data_primeiro_treino) return { ok: false, erro: "Só contratos ativos têm fases em andamento." } as const;
  // Em sequência: dentro da transação o cliente atende uma consulta por vez.
  const anterior =
    fase.numero > 1
      ? await banco.faseTreino.findFirst({ where: { contrato_id: fase.contrato_id, numero: fase.numero - 1, cancelado_em: null }, select: SELECAO_FASE })
      : null;
  const seguinte = await banco.faseTreino.findFirst({ where: { contrato_id: fase.contrato_id, numero: fase.numero + 1, cancelado_em: null }, select: { id: true, data_inicio: true } });
  const fimVigencia = fimDaVigencia(c.data_primeiro_treino, c.duracao_meses, c.dias_pausados + c.dias_prorrogados);
  const situacao = situacaoFase(
    {
      numero: fase.numero,
      limiteFases: limiteDeFases(c.duracao_meses, c.intervalo_troca_semanas, c.dias_prorrogados),
      inicio: fase.data_inicio,
      intervaloSemanas: c.intervalo_troca_semanas,
      fimVigencia,
      fotos: fase.fotos_em,
      anamnese: fase.anamnese_em,
      montagem: fase.montagem_em,
      entrega: seguinte?.data_inicio ?? null,
      diasPausados: fase.dias_pausados,
    },
    hojeEmSaoPaulo(),
  );
  return { ok: true, fase, contrato: c, anterior, seguinte, fimVigencia, situacao } as const;
}

/** Datas já registradas dentro de uma fase (itens, ajustes, avaliações), para validar mudanças de período. */
async function datasDaFase(banco: DbAuditado, fase: { id: number; fotos_em: Date | null; anamnese_em: Date | null; montagem_em: Date | null; dieta_enviada_em: Date | null; call_entrega_em: Date | null }) {
  const ajustes = await banco.ajusteFase.findMany({ where: { fase_id: fase.id, cancelado_em: null }, select: { data: true } });
  const avaliacoes = await banco.avaliacaoPostural.findMany({ where: { fase_id: fase.id, cancelado_em: null }, select: { data: true } });
  const itens: Array<[string, Date | null]> = [
    ["fotos da troca", fase.fotos_em],
    ["anamnese da troca", fase.anamnese_em],
    ["montagem", fase.montagem_em],
    ["envio da dieta", fase.dieta_enviada_em],
    ["call de entrega", fase.call_entrega_em],
    ...ajustes.map((a): [string, Date] => ["ajuste", a.data]),
    ...avaliacoes.map((a): [string, Date] => ["avaliação postural", a.data]),
  ];
  return itens.filter((i): i is [string, Date] => i[1] !== null);
}

// ---------------------------------------------------------------------------

/**
 * Marca (data) ou desmarca (null) um item da fase. Fotos e anamnese da
 * troca (RN-53) e início da montagem (RN-48) só na fase aberta, fora da
 * última (sem próxima troca, RN-32). Dieta (RN-55) em qualquer fase de
 * plano com dieta.
 */
export async function marcarItemFase(faseId: number, item: ItemFase, texto: string | null): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_fases");
  if (!(item in COLUNA)) return { ok: false, erro: "Item inválido." };
  let data: Date | null = null;
  if (texto !== null) {
    const lida = lerDataPassada(texto, "a data");
    if (typeof lida === "string") return invalido("data", lida);
    data = lida;
  }

  let destino = { contrato: 0, aluna: 0 };
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const f = await carregarFase(banco, faseId);
    if (!f.ok) return { ok: false, erro: f.erro };
    if (item === "dieta") {
      if (!f.contrato.inclui_dieta) return { ok: false, erro: "O plano deste contrato não inclui dieta." };
    } else {
      if (f.seguinte) return { ok: false, erro: "Esta fase já foi entregue." };
      if (f.situacao.ultima) return { ok: false, erro: "Última fase da vigência: não há próxima troca." };
    }
    if (data && data < f.fase.data_inicio) return invalido("data", `Anterior ao início da fase (${formatarDiaCalendario(f.fase.data_inicio)}).`);
    destino = { contrato: f.fase.contrato_id, aluna: f.contrato.aluna_id };
    await banco.faseTreino.update({ where: { id: faseId }, data: { [COLUNA[item]]: data } });
    return { ok: true };
  });

  if (resultado.ok) caminhos(destino.contrato, destino.aluna);
  return resultado;
}

/**
 * RN-49: a entrega da fase N fecha a fase e abre a N+1 com dia zero na data
 * da entrega. RN-54: call de entrega, se o plano inclui. Sem fotos e
 * anamnese a entrega é registrada mesmo assim (decisão de 29/09/2026: a
 * tela avisa). RN-04: não abre fase depois do fim da vigência.
 */
export async function registrarEntregaFase(faseId: number, entrada: { data_entrega: string; data_call: string }): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_fases");
  const entrega = lerDataPassada(entrada.data_entrega, "a data da entrega");
  if (typeof entrega === "string") return invalido("data_entrega", entrega);
  let call: Date | null = null;
  if (entrada.data_call) {
    const lida = lerDataPassada(entrada.data_call, "a data da call");
    if (typeof lida === "string") return invalido("data_call", lida);
    call = lida;
  }

  let destino = { contrato: 0, aluna: 0 };
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const f = await carregarFase(banco, faseId);
    if (!f.ok) return { ok: false, erro: f.erro };
    if (f.seguinte) return { ok: false, erro: "Esta fase já foi entregue." };
    if (f.situacao.ultima) return { ok: false, erro: "Última fase da vigência: não há próxima fase a entregar." };
    if (entrega <= f.fase.data_inicio) return invalido("data_entrega", `Precisa ser depois do início da fase (${formatarDiaCalendario(f.fase.data_inicio)}).`);
    if (entrega >= f.fimVigencia) return invalido("data_entrega", `A vigência termina em ${formatarDiaCalendario(f.fimVigencia)}: não abre nova fase.`);
    const depois = (await datasDaFase(banco, f.fase)).find(([, d]) => d > entrega);
    if (depois) return invalido("data_entrega", `Há registro desta fase depois dessa data (${depois[0]} em ${formatarDiaCalendario(depois[1])}).`);
    if (call && !f.contrato.inclui_call_entrega) return { ok: false, erro: "O plano deste contrato não inclui call de entrega." };
    if (call && call < entrega) return invalido("data_call", "Anterior à entrega.");
    destino = { contrato: f.fase.contrato_id, aluna: f.contrato.aluna_id };

    await banco.faseTreino.create({
      data: { contrato_id: f.fase.contrato_id, numero: f.fase.numero + 1, data_inicio: entrega, call_entrega_em: call, criado_por: usuario.id },
    });
    return { ok: true };
  });

  if (resultado.ok) caminhos(destino.contrato, destino.aluna);
  return resultado;
}

/**
 * RN-58: corrigir a data de início de uma fase (= entrega da anterior) exige
 * justificativa e recalcula o ciclo seguinte. Na Fase 1 é a data do 1º
 * treino: muda a vigência e a previsão original é regravada (a antiga fica
 * cancelada, com a mesma justificativa).
 */
export async function corrigirInicioFase(faseId: number, entrada: { data: string; justificativa: string }): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_fases");
  const data = lerDataPassada(entrada.data, "a data");
  if (typeof data === "string") return invalido("data", data);
  const texto = esquemaJustificativa.safeParse(entrada.justificativa);
  if (!texto.success) return invalido("justificativa", texto.error.issues[0]?.message ?? "Justificativa inválida.");

  let destino = { contrato: 0, aluna: 0 };
  const resultado = await banco.transacao(
    async (): Promise<Resultado> => {
      const f = await carregarFase(banco, faseId);
      if (!f.ok) return { ok: false, erro: f.erro };
      const { fase, contrato, anterior, seguinte } = f;
      if (data.getTime() === fase.data_inicio.getTime()) return invalido("data", "É a data atual.");
      if (fase.numero === 1 && data < contrato.data_fechamento) return invalido("data", "Anterior ao fechamento da venda.");
      if (anterior && data <= anterior.data_inicio) return invalido("data", `Precisa ser depois do início da Fase ${anterior.numero} (${formatarDiaCalendario(anterior.data_inicio)}).`);
      if (seguinte && data >= seguinte.data_inicio) return invalido("data", `Precisa ser antes do início da Fase ${fase.numero + 1} (${formatarDiaCalendario(seguinte.data_inicio)}).`);
      if (fase.numero > 1 && data >= fimDaVigencia(contrato.data_primeiro_treino!, contrato.duracao_meses, contrato.dias_pausados + contrato.dias_prorrogados)) {
        return invalido("data", "Depois do fim da vigência.");
      }
      const antes = (await datasDaFase(banco, fase)).find(([, d]) => d < data);
      if (antes) return invalido("data", `Há registro desta fase antes dessa data (${antes[0]} em ${formatarDiaCalendario(antes[1])}).`);
      if (anterior) {
        const depois = (await datasDaFase(banco, anterior)).find(([n, d]) => n !== "envio da dieta" && d > data);
        if (depois) return invalido("data", `Há registro da Fase ${anterior.numero} depois dessa data (${depois[0]} em ${formatarDiaCalendario(depois[1])}).`);
      }
      destino = { contrato: fase.contrato_id, aluna: contrato.aluna_id };

      await banco.faseTreino.update({ where: { id: faseId }, data: { data_inicio: data } });
      if (fase.numero === 1) {
        await banco.contrato.update({ where: { id: fase.contrato_id }, data: { data_primeiro_treino: data } });
        await cancelarPrevisaoOriginal(banco, fase.contrato_id, `Data do 1º treino corrigida: ${texto.data}`);
        await gravarPrevisaoOriginal(banco, usuario.id, { id: fase.contrato_id, ...contrato }, data);
      }
      return { ok: true };
    },
    { justificativa: texto.data },
  );

  if (resultado.ok) caminhos(destino.contrato, destino.aluna);
  return resultado;
}

/**
 * RN-57: fase lançada errada é cancelada com justificativa. Só a última
 * fase aberta: a anterior volta a ficar aberta. Na Fase 1, desfaz a entrega
 * do treino inicial: o contrato volta para Em onboarding (RN-31).
 */
export async function cancelarFase(faseId: number, justificativa: string): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_fases");
  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return { ok: false, erro: texto.error.issues[0]?.message ?? "Justificativa inválida." };

  let destino = { contrato: 0, aluna: 0 };
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const f = await carregarFase(banco, faseId);
    if (!f.ok) return { ok: false, erro: f.erro };
    if (f.seguinte) return { ok: false, erro: "Só a fase mais recente pode ser cancelada." };
    // Renovação não passa pelo onboarding (decisão de 29/09/2026): não há para onde voltar.
    if (f.fase.numero === 1 && f.contrato.contrato_anterior_id) {
      return { ok: false, erro: "Contrato de renovação: corrija a data do 1º treino ou cancele o registro do contrato." };
    }
    destino = { contrato: f.fase.contrato_id, aluna: f.contrato.aluna_id };

    const agora = new Date();
    const motivo = `Fase ${f.fase.numero} cancelada: ${texto.data}`;
    await banco.faseTreino.update({ where: { id: faseId }, data: { cancelado_em: agora, cancelamento_justificativa: texto.data } });
    await banco.ajusteFase.updateMany({ where: { fase_id: faseId, cancelado_em: null }, data: { cancelado_em: agora, cancelamento_justificativa: motivo } });
    await banco.avaliacaoPostural.updateMany({ where: { fase_id: faseId, cancelado_em: null }, data: { cancelado_em: agora, cancelamento_justificativa: motivo } });
    if (f.fase.numero === 1) {
      await banco.contrato.update({ where: { id: f.fase.contrato_id }, data: { estado: "em_onboarding", data_primeiro_treino: null } });
      await banco.onboarding.updateMany({ where: { contrato_id: f.fase.contrato_id }, data: { data_call_entrega: null } });
      await cancelarPrevisaoOriginal(banco, f.fase.contrato_id, `Entrega do treino inicial desfeita: ${texto.data}`);
    }
    return { ok: true };
  });

  if (resultado.ok) caminhos(destino.contrato, destino.aluna);
  return resultado;
}

/** RN-56: ajuste no meio do ciclo, na fase aberta; não altera a próxima troca. */
export async function registrarAjuste(faseId: number, entrada: { data: string; descricao: string }): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_fases");
  const data = lerDataPassada(entrada.data, "a data do ajuste");
  if (typeof data === "string") return invalido("data", data);
  const descricao = entrada.descricao.trim();
  if (!descricao) return invalido("descricao", "Descreva o ajuste.");
  if (descricao.length > 1000) return invalido("descricao", "Use até 1000 caracteres.");

  let destino = { contrato: 0, aluna: 0 };
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const f = await carregarFase(banco, faseId);
    if (!f.ok) return { ok: false, erro: f.erro };
    if (f.seguinte) return { ok: false, erro: "Esta fase já foi entregue: registre o ajuste na fase atual." };
    if (data < f.fase.data_inicio) return invalido("data", `Anterior ao início da fase (${formatarDiaCalendario(f.fase.data_inicio)}).`);
    destino = { contrato: f.fase.contrato_id, aluna: f.contrato.aluna_id };
    await banco.ajusteFase.create({ data: { fase_id: faseId, data, descricao, criado_por: usuario.id } });
    return { ok: true };
  });

  if (resultado.ok) caminhos(destino.contrato, destino.aluna);
  return resultado;
}

/**
 * RN-52: avaliação postural na fase em que aconteceu, contra o saldo do
 * plano (a do onboarding conta como a 1ª). Além do saldo, só com
 * justificativa (RN-87).
 */
export async function registrarAvaliacao(faseId: number, entrada: { data: string; justificativa: string }): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_fases");
  const data = lerDataPassada(entrada.data, "a data da avaliação");
  if (typeof data === "string") return invalido("data", data);

  let destino = { contrato: 0, aluna: 0 };
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const f = await carregarFase(banco, faseId);
    if (!f.ok) return { ok: false, erro: f.erro };
    if (data < f.fase.data_inicio) return invalido("data", `Anterior ao início da fase (${formatarDiaCalendario(f.fase.data_inicio)}).`);
    if (f.seguinte && data >= f.seguinte.data_inicio) return invalido("data", `Depois do fim da fase (${formatarDiaCalendario(f.seguinte.data_inicio)}).`);
    const onboarding = await banco.onboarding.findUnique({ where: { contrato_id: f.fase.contrato_id }, select: { fotos_em: true } });
    const registradas = await banco.avaliacaoPostural.count({ where: { contrato_id: f.fase.contrato_id, cancelado_em: null } });
    const saldo = saldoAvaliacoes(f.contrato.avaliacoes_posturais_incluidas, Boolean(onboarding?.fotos_em), registradas);
    const alemDoSaldo = saldo <= 0;
    let justificativa: string | null = null;
    if (alemDoSaldo) {
      const texto = esquemaJustificativa.safeParse(entrada.justificativa);
      if (!texto.success) return invalido("justificativa", "Saldo esgotado: informe a justificativa.");
      justificativa = texto.data;
    }
    destino = { contrato: f.fase.contrato_id, aluna: f.contrato.aluna_id };
    await banco.avaliacaoPostural.create({
      data: { contrato_id: f.fase.contrato_id, fase_id: faseId, data, alem_do_saldo: alemDoSaldo, justificativa, criado_por: usuario.id },
    });
    return { ok: true };
  });

  if (resultado.ok) caminhos(destino.contrato, destino.aluna);
  return resultado;
}

/** Cancela um ajuste ou uma avaliação lançados errado (RN-86), com justificativa. */
export async function cancelarRegistroFase(tipo: "ajuste" | "avaliacao", id: number, justificativa: string): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_fases");
  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return { ok: false, erro: texto.error.issues[0]?.message ?? "Justificativa inválida." };

  let destino = { contrato: 0, aluna: 0 };
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const registro =
      tipo === "ajuste"
        ? await banco.ajusteFase.findUnique({ where: { id }, select: { cancelado_em: true, fase_id: true } })
        : await banco.avaliacaoPostural.findUnique({ where: { id }, select: { cancelado_em: true, fase_id: true } });
    if (!registro || registro.cancelado_em) return { ok: false, erro: "Registro não encontrado." };
    const f = await carregarFase(banco, registro.fase_id);
    if (!f.ok) return { ok: false, erro: f.erro };
    destino = { contrato: f.fase.contrato_id, aluna: f.contrato.aluna_id };
    const dados = { cancelado_em: new Date(), cancelamento_justificativa: texto.data };
    if (tipo === "ajuste") await banco.ajusteFase.update({ where: { id }, data: dados });
    else await banco.avaliacaoPostural.update({ where: { id }, data: dados });
    return { ok: true };
  });

  if (resultado.ok) caminhos(destino.contrato, destino.aluna);
  return resultado;
}

/** RN-47: observações da fase. */
export async function salvarObservacoesFase(faseId: number, texto: string): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_fases");
  const observacoes = texto.trim();
  if (observacoes.length > 2000) return invalido("observacoes", "Use até 2000 caracteres.");

  let destino = { contrato: 0, aluna: 0 };
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const f = await carregarFase(banco, faseId);
    if (!f.ok) return { ok: false, erro: f.erro };
    destino = { contrato: f.fase.contrato_id, aluna: f.contrato.aluna_id };
    await banco.faseTreino.update({ where: { id: faseId }, data: { observacoes: observacoes || null } });
    return { ok: true };
  });

  if (resultado.ok) caminhos(destino.contrato, destino.aluna);
  return resultado;
}

/**
 * RN-83: pausa médica — data de início, previsão de retorno e motivo; quem
 * autoriza é o usuário que registra (decisão de 29/09/2026). O contrato fica
 * Pausado e as trocas, bloqueadas. Só contrato ativo.
 */
export async function pausarContrato(contratoId: number, entrada: { inicio: string; previsao_retorno: string; motivo: string }): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_fases");
  const campos: Record<string, string> = {};
  const inicio = lerDataPassada(entrada.inicio, "a data de início");
  if (typeof inicio === "string") campos.inicio = inicio;
  const previsao = lerDiaCalendario(entrada.previsao_retorno);
  if (!previsao) campos.previsao_retorno = "Informe a previsão de retorno.";
  else if (typeof inicio !== "string" && previsao <= inicio) campos.previsao_retorno = "Precisa ser depois do início.";
  const motivo = entrada.motivo.trim();
  if (!motivo) campos.motivo = "Informe o motivo.";
  else if (motivo.length > 1000) campos.motivo = "Use até 1000 caracteres.";
  if (Object.keys(campos).length) return { ok: false, erro: "Revise os campos destacados.", campos };

  let alunaId = 0;
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const c = await banco.contrato.findUnique({ where: { id: contratoId }, select: { aluna_id: true, estado: true, cancelado_em: true } });
    if (!c || c.cancelado_em) return { ok: false, erro: "Contrato não encontrado." };
    if (c.estado !== "ativo") return { ok: false, erro: "Só contrato ativo pode entrar em pausa médica." };
    const fase = await banco.faseTreino.findFirst({ where: { contrato_id: contratoId, cancelado_em: null }, orderBy: { numero: "desc" }, select: { id: true, data_inicio: true } });
    if (!fase) return { ok: false, erro: "Contrato sem fase de treino aberta." };
    if ((inicio as Date) < fase.data_inicio) return invalido("inicio", `Anterior ao início da fase atual (${formatarDiaCalendario(fase.data_inicio)}).`);
    alunaId = c.aluna_id;
    await banco.pausa.create({
      data: { contrato_id: contratoId, fase_id: fase.id, inicio: inicio as Date, previsao_retorno: previsao!, motivo, criado_por: usuario.id },
    });
    await banco.contrato.update({ where: { id: contratoId }, data: { estado: "pausado" } });
    return { ok: true };
  });

  if (resultado.ok) caminhos(contratoId, alunaId);
  return resultado;
}

/**
 * RN-84: no retorno, os dias pausados somam ao fim da vigência e à próxima
 * troca da fase em que a pausa aconteceu; o contrato volta a Ativo. As
 * parcelas não mudam (decisão de 29/09/2026).
 */
export async function retornarDaPausa(contratoId: number, entrada: { retorno: string }): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_fases");
  const retorno = lerDataPassada(entrada.retorno, "a data do retorno");
  if (typeof retorno === "string") return invalido("retorno", retorno);

  let alunaId = 0;
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const c = await banco.contrato.findUnique({ where: { id: contratoId }, select: { aluna_id: true, estado: true, cancelado_em: true } });
    if (!c || c.cancelado_em) return { ok: false, erro: "Contrato não encontrado." };
    const pausa = await banco.pausa.findFirst({ where: { contrato_id: contratoId, retorno: null, cancelado_em: null } });
    if (c.estado !== "pausado" || !pausa) return { ok: false, erro: "Este contrato não está em pausa." };
    if (retorno < pausa.inicio) return invalido("retorno", `Anterior ao início da pausa (${formatarDiaCalendario(pausa.inicio)}).`);
    alunaId = c.aluna_id;
    const dias = diasCorridosEntre(pausa.inicio, retorno);
    await banco.pausa.update({ where: { id: pausa.id }, data: { retorno, dias } });
    await banco.faseTreino.update({ where: { id: pausa.fase_id }, data: { dias_pausados: { increment: dias } } });
    await banco.contrato.update({ where: { id: contratoId }, data: { estado: "ativo", dias_pausados: { increment: dias } } });
    return { ok: true };
  });

  if (resultado.ok) caminhos(contratoId, alunaId);
  return resultado;
}
