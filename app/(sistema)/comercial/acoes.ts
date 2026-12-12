"use server";

// Comercial (RN-13 a RN-20). Permissão no servidor (RN-94); gravação pelo
// cliente auditado (RN-88). O "Fechou" acontece na venda (RN-18): ver
// registrarVenda em contratos/acoes.ts.
import { TZDate } from "@date-fns/tz";
import { revalidatePath } from "next/cache";
import { dbDaSessao } from "@/lib/auth/sessao";
import { esquemaJustificativa } from "@/lib/cadastro/esquemas";
import { DADOS_REVERSAO, reverterCancelamento } from "@/lib/cadastro/reverter";
import type { DbAuditado } from "@/lib/db";
import { FUSO, hojeEmSaoPaulo } from "@/lib/formatacao";
import Decimal from "decimal.js";
import { lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { proximoFollowUp } from "@/lib/regras/follow-up";
import { situacaoLead } from "@/lib/regras/lead";
import { lerValorMonetario } from "@/lib/regras/moeda";
import { esquemaLead, type EntradaLead } from "./esquema";

type Erro = { ok: false; erro: string; campos?: Partial<Record<string, string>> };
type Resultado = { ok: true } | Erro;
type ResultadoCriacao = { ok: true; id: number } | Erro;

const invalido = (campos: Record<string, string>): Erro => ({ ok: false, erro: "Revise os campos destacados.", campos });

function caminhos(id?: number) {
  revalidatePath("/comercial");
  if (id) revalidatePath(`/comercial/${id}`);
}

function lerDataPassada(texto: string, rotulo: string): Date | string {
  const data = lerDiaCalendario(texto);
  if (!data) return `Informe ${rotulo}.`;
  if (data > hojeEmSaoPaulo()) return "Não pode ser uma data futura.";
  return data;
}

/** Origem ativa; RN-20: aluna vinculada só quando a origem é "Ex-aluna". */
async function conferirVinculos(banco: DbAuditado, origemId: number, alunaId: number | null): Promise<Record<string, string>> {
  const erros: Record<string, string> = {};
  const origem = await banco.origemLead.findUnique({ where: { id: origemId }, select: { codigo: true, ativo: true, cancelado_em: true } });
  if (!origem || !origem.ativo || origem.cancelado_em) erros.origem_id = "Origem inativa ou inexistente.";
  if (alunaId !== null) {
    if (origem?.codigo !== "ex_aluna") erros.aluna_id = "Só lead com origem Ex-aluna se vincula a um cadastro.";
    const aluna = await banco.aluna.findUnique({ where: { id: alunaId }, select: { cancelado_em: true } });
    if (!aluna || aluna.cancelado_em) erros.aluna_id = "Aluno não encontrado.";
  }
  return erros;
}

function errosDeCampo(issues: { path: PropertyKey[]; message: string }[]): Erro {
  const campos: Record<string, string> = {};
  for (const p of issues) campos[p.path.map(String).join(".")] ??= p.message;
  return invalido(campos);
}

/** RN-13: nome, WhatsApp e origem obrigatórios; e-mail e país opcionais. */
export async function criarLead(entrada: EntradaLead): Promise<ResultadoCriacao> {
  const { banco, usuario } = await dbDaSessao("gerir_comercial");
  const v = esquemaLead.safeParse(entrada);
  if (!v.success) return errosDeCampo(v.error.issues);
  const d = v.data;
  const resultado = await banco.transacao(async (): Promise<ResultadoCriacao> => {
    const erros = await conferirVinculos(banco, d.origem_id, d.aluna_id);
    if (Object.keys(erros).length) return invalido(erros);
    const lead = await banco.lead.create({
      data: {
        nome: d.nome,
        whatsapp: d.whatsapp,
        pais: d.pais,
        email: d.email,
        origem_id: d.origem_id,
        data_entrada: d.data_entrada,
        aluna_id: d.aluna_id,
        observacoes: d.observacoes,
        criado_por: usuario.id,
      },
      select: { id: true },
    });
    return { ok: true, id: lead.id };
  });
  if (resultado.ok) caminhos(resultado.id);
  return resultado;
}

export async function editarLead(id: number, entrada: EntradaLead): Promise<ResultadoCriacao> {
  const { banco } = await dbDaSessao("gerir_comercial");
  const v = esquemaLead.safeParse(entrada);
  if (!v.success) return errosDeCampo(v.error.issues);
  const d = v.data;
  const resultado = await banco.transacao(async (): Promise<ResultadoCriacao> => {
    const atual = await banco.lead.findUnique({ where: { id }, select: { cancelado_em: true, estado: true, aluna_id: true } });
    if (!atual || atual.cancelado_em) return { ok: false, erro: "Lead não encontrado." };
    // Depois do Fechou, a aluna é a da venda: o vínculo não muda.
    const alunaId = atual.estado === "fechou" ? atual.aluna_id : d.aluna_id;
    const erros = await conferirVinculos(banco, d.origem_id, atual.estado === "fechou" ? null : alunaId);
    if (Object.keys(erros).length) return invalido(erros);
    await banco.lead.update({
      where: { id },
      data: { nome: d.nome, whatsapp: d.whatsapp, pais: d.pais, email: d.email, origem_id: d.origem_id, data_entrada: d.data_entrada, aluna_id: alunaId, observacoes: d.observacoes },
    });
    return { ok: true, id };
  });
  if (resultado.ok) caminhos(id);
  return resultado;
}

// No funil: as etapas abertas e o follow-up (Ganho e Perdido já saíram).
const NO_FUNIL = ["novo", "call_agendada", "call_realizada", "follow_up"] as const;

async function leadAberto(banco: DbAuditado, id: number) {
  const l = await banco.lead.findUnique({ where: { id }, select: { estado: true, cancelado_em: true, data_entrada: true } });
  if (!l || l.cancelado_em) return { ok: false, erro: "Lead não encontrado." } as const;
  if (!(NO_FUNIL as readonly string[]).includes(l.estado)) return { ok: false, erro: "Este lead já saiu do funil (Ganho ou Perdido)." } as const;
  return { ok: true, lead: l } as const;
}

/** Motivo de não fechamento ativo (RN-10, RN-16); "Outro" exige detalhe. */
async function conferirMotivo(banco: DbAuditado, motivoId: number, detalhe: string): Promise<Erro | null> {
  const motivo = await banco.motivoNaoFechamento.findUnique({ where: { id: motivoId }, select: { ativo: true, cancelado_em: true, exige_justificativa: true } });
  if (!motivo || !motivo.ativo || motivo.cancelado_em) return invalido({ motivo_id: "Motivo inativo ou inexistente." });
  if (motivo.exige_justificativa && !detalhe) return invalido({ detalhe: "Este motivo exige justificativa." });
  return null;
}

/** Fluxo 1: call agendada com data e hora previstas (fuso de São Paulo). */
export async function agendarCall(id: number, entrada: { data_hora: string }): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_comercial");
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(entrada.data_hora);
  if (!m) return invalido({ data_hora: "Informe a data e a hora da call." });
  const quando = new Date(new TZDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), FUSO).getTime());
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const r = await leadAberto(banco, id);
    if (!r.ok) return r;
    await banco.lead.update({ where: { id }, data: { estado: "call_agendada", call_agendada_para: quando } });
    return { ok: true };
  });
  if (resultado.ok) caminhos(id);
  return resultado;
}

export type EntradaCall = {
  data: string;
  plano_id: string;
  valor: string;
  temperatura: string;
  objecoes: string[];
  anotacoes: string;
};
const TEMPERATURAS = ["quente", "morno", "frio"] as const;

/**
 * Registro da call (11/12/2026): data, plano e valor oferecidos, objeções,
 * temperatura e anotações. Leva o lead a "Call realizada". Uma nova call
 * sobrescreve os dados; a auditoria guarda os anteriores.
 */
export async function registrarCall(id: number, entrada: EntradaCall): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_comercial");
  const campos: Record<string, string> = {};
  const data = lerDataPassada(entrada.data, "a data da call");
  if (typeof data === "string") campos.data = data;
  const planoId = entrada.plano_id ? Number(entrada.plano_id) : null;
  if (planoId !== null && (!Number.isInteger(planoId) || planoId <= 0)) campos.plano_id = "Plano inválido.";
  let valor: Decimal | null = null;
  if (entrada.valor.trim()) {
    const lido = lerValorMonetario(entrada.valor);
    if (lido === null || new Decimal(lido).lte(0)) campos.valor = "Valor inválido: use, por exemplo, 1.234,56.";
    else valor = new Decimal(lido);
  }
  const temperatura = entrada.temperatura ? (TEMPERATURAS as readonly string[]).includes(entrada.temperatura) ? (entrada.temperatura as (typeof TEMPERATURAS)[number]) : undefined : null;
  if (temperatura === undefined) campos.temperatura = "Temperatura inválida.";
  const objecoes = [...new Set(entrada.objecoes.map(Number))];
  if (objecoes.some((o) => !Number.isInteger(o) || o <= 0)) campos.objecoes = "Objeção inválida.";
  const anotacoes = entrada.anotacoes.trim();
  if (anotacoes.length > 4000) campos.anotacoes = "Use até 4000 caracteres.";
  if (Object.keys(campos).length) return invalido(campos);

  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const r = await leadAberto(banco, id);
    if (!r.ok) return r;
    if ((data as Date) < r.lead.data_entrada) return invalido({ data: "Anterior à entrada do lead." });
    if (planoId !== null) {
      const plano = await banco.plano.findUnique({ where: { id: planoId }, select: { cancelado_em: true } });
      if (!plano || plano.cancelado_em) return invalido({ plano_id: "Plano não encontrado." });
    }
    const validas = await banco.objecao.findMany({ where: { id: { in: objecoes }, cancelado_em: null }, select: { id: true } });
    if (validas.length !== objecoes.length) return invalido({ objecoes: "Objeção inativa ou inexistente." });

    await banco.lead.update({
      where: { id },
      data: {
        estado: "call_realizada",
        call_realizada_em: data as Date,
        call_plano_id: planoId,
        call_valor_oferecido: valor,
        call_temperatura: temperatura ?? null,
        call_anotacoes: anotacoes || null,
      },
    });
    // Objeções: as retiradas são canceladas (RN-86), as novas entram.
    const atuais = await banco.leadObjecao.findMany({ where: { lead_id: id, cancelado_em: null }, select: { id: true, objecao_id: true } });
    for (const a of atuais) {
      if (!objecoes.includes(a.objecao_id)) {
        await banco.leadObjecao.update({ where: { id: a.id }, data: { cancelado_em: new Date(), cancelamento_justificativa: "Retirada no registro da call." } });
      }
    }
    for (const o of objecoes) {
      if (!atuais.some((a) => a.objecao_id === o)) await banco.leadObjecao.create({ data: { lead_id: id, objecao_id: o, criado_por: usuario.id } });
    }
    return { ok: true };
  });
  if (resultado.ok) caminhos(id);
  return resultado;
}

/**
 * Contato anotado (RN-17). No follow-up, grava também o próximo contato:
 * o informado, ou o sugerido pela cadência (lib/regras/follow-up.ts).
 * Lead aberto que já passou dos 30 dias sem contato entra no follow-up com
 * este contato, pelo motivo "Sem retorno" (11/12/2026).
 */
export async function registrarInteracao(id: number, entrada: { data: string; descricao: string; proximo?: string }): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_comercial");
  const campos: Record<string, string> = {};
  const data = lerDataPassada(entrada.data, "a data do contato");
  if (typeof data === "string") campos.data = data;
  const descricao = entrada.descricao.trim();
  if (!descricao) campos.descricao = "Descreva o contato.";
  else if (descricao.length > 1000) campos.descricao = "Use até 1000 caracteres.";
  let proximoInformado: Date | null = null;
  if (entrada.proximo) {
    proximoInformado = lerDiaCalendario(entrada.proximo);
    if (!proximoInformado) campos.proximo = "Data inválida.";
    else if (typeof data !== "string" && proximoInformado <= data) campos.proximo = "Precisa ser depois da data deste contato.";
  }
  if (Object.keys(campos).length) return invalido(campos);
  const dia = data as Date;
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const l = await banco.lead.findUnique({
      where: { id },
      select: { cancelado_em: true, data_entrada: true, estado: true, followup_inicio: true, followup_proximo: true, interacoes: { where: { cancelado_em: null }, select: { data: true } } },
    });
    if (!l || l.cancelado_em) return { ok: false, erro: "Lead não encontrado." };
    if (dia < l.data_entrada) return invalido({ data: "Anterior à entrada do lead." });
    const ultimo = l.interacoes.reduce<Date | null>((m, i) => (!m || i.data > m ? i.data : m), null);
    const s = situacaoLead({ estado: l.estado, dataEntrada: l.data_entrada, ultimoContato: ultimo, followupProximo: l.followup_proximo }, hojeEmSaoPaulo());
    // No follow-up, o contato guarda o dia em que estava previsto (previsto × feito).
    const previsto = l.estado === "follow_up" || s.followupAutomatico ? s.proximo : null;
    await banco.interacaoLead.create({ data: { lead_id: id, data: dia, descricao, previsto_para: previsto, criado_por: usuario.id } });

    if (l.estado === "follow_up" || s.followupAutomatico) {
      let inicio = l.followup_inicio;
      const dados: Parameters<typeof banco.lead.update>[0]["data"] = {};
      if (s.followupAutomatico) {
        // A cadência começa no contato de retomada (ele é o 1º do follow-up).
        inicio = dia;
        const semRetorno = await banco.motivoNaoFechamento.findUnique({ where: { codigo: "sem_retorno" }, select: { id: true } });
        if (!semRetorno) return { ok: false, erro: "Motivo \"Sem retorno\" não cadastrado." };
        Object.assign(dados, { estado: "follow_up", followup_inicio: inicio, motivo_nao_fechamento_id: semRetorno.id, motivo_nao_fechamento_detalhe: null });
      }
      if (proximoInformado && proximoInformado < inicio!) return invalido({ proximo: "Anterior ao início do follow-up." });
      const feitos = [...l.interacoes.map((i) => i.data), dia].filter((x) => x >= inicio!).length;
      dados.followup_proximo = proximoInformado ?? proximoFollowUp(inicio!, feitos, dia);
      await banco.lead.update({ where: { id }, data: dados });
    }
    return { ok: true };
  });
  if (resultado.ok) caminhos(id);
  return resultado;
}

type EntradaDesfecho = { data: string; motivo_id: string; detalhe: string };

function lerDesfecho(entrada: EntradaDesfecho, rotulo: string) {
  const campos: Record<string, string> = {};
  const data = lerDataPassada(entrada.data, rotulo);
  if (typeof data === "string") campos.data = data;
  const motivoId = Number(entrada.motivo_id);
  if (!Number.isInteger(motivoId) || motivoId <= 0) campos.motivo_id = "Escolha o motivo.";
  const detalhe = entrada.detalhe.trim();
  if (detalhe.length > 1000) campos.detalhe = "Use até 1000 caracteres.";
  return { campos, data: data as Date, motivoId, detalhe };
}

/**
 * Resultado "Não fechou" (RN-16, 11/12/2026): com motivo, o lead entra no
 * follow-up; a cadência começa na data informada (1º contato em 3 dias).
 */
export async function marcarNaoFechou(id: number, entrada: EntradaDesfecho): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_comercial");
  const { campos, data, motivoId, detalhe } = lerDesfecho(entrada, "a data");
  if (Object.keys(campos).length) return invalido(campos);
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const r = await leadAberto(banco, id);
    if (!r.ok) return r;
    if (data < r.lead.data_entrada) return invalido({ data: "Anterior à entrada do lead." });
    const erro = await conferirMotivo(banco, motivoId, detalhe);
    if (erro) return erro;
    await banco.lead.update({
      where: { id },
      data: {
        estado: "follow_up",
        followup_inicio: data,
        followup_proximo: proximoFollowUp(data, 0, null),
        motivo_nao_fechamento_id: motivoId,
        motivo_nao_fechamento_detalhe: detalhe || null,
      },
    });
    return { ok: true };
  });
  if (resultado.ok) caminhos(id);
  return resultado;
}

/** Perdido (11/12/2026): o lead sai do funil sem fechar, com o motivo (RN-16). */
export async function marcarPerdido(id: number, entrada: EntradaDesfecho): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_comercial");
  const { campos, data, motivoId, detalhe } = lerDesfecho(entrada, "a data");
  if (Object.keys(campos).length) return invalido(campos);
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const r = await leadAberto(banco, id);
    if (!r.ok) return r;
    if (data < r.lead.data_entrada) return invalido({ data: "Anterior à entrada do lead." });
    const erro = await conferirMotivo(banco, motivoId, detalhe);
    if (erro) return erro;
    await banco.lead.update({
      where: { id },
      data: { estado: "nao_fechou", desfecho_em: data, motivo_nao_fechamento_id: motivoId, motivo_nao_fechamento_detalhe: detalhe || null },
    });
    return { ok: true };
  });
  if (resultado.ok) caminhos(id);
  return resultado;
}

/** Reabre um Perdido: volta ao follow-up, com contato para hoje e justificativa. */
export async function reabrirLead(id: number, justificativa: string): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_comercial");
  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return { ok: false, erro: texto.error.issues[0]?.message ?? "Justificativa inválida." };
  const hoje = hojeEmSaoPaulo();
  const resultado = await banco.transacao(
    async (): Promise<Resultado> => {
      const l = await banco.lead.findUnique({ where: { id }, select: { estado: true, cancelado_em: true, followup_inicio: true } });
      if (!l || l.cancelado_em) return { ok: false, erro: "Lead não encontrado." };
      if (l.estado !== "nao_fechou") return { ok: false, erro: "Só um lead perdido pode ser reaberto." };
      await banco.lead.update({
        where: { id },
        data: { estado: "follow_up", desfecho_em: null, followup_inicio: l.followup_inicio ?? hoje, followup_proximo: hoje },
      });
      return { ok: true };
    },
    { justificativa: texto.data },
  );
  if (resultado.ok) caminhos(id);
  return resultado;
}

/** RN-19: lead inválido é cancelado com justificativa; nada se exclui. */
export async function cancelarLead(id: number, justificativa: string): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_comercial");
  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return { ok: false, erro: texto.error.issues[0]?.message ?? "Justificativa inválida." };
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const l = await banco.lead.findUnique({ where: { id }, select: { cancelado_em: true, estado: true } });
    if (!l) return { ok: false, erro: "Lead não encontrado." };
    if (l.cancelado_em) return { ok: false, erro: "Este lead já foi cancelado." };
    if (l.estado === "fechou") return { ok: false, erro: "Lead que fechou tem contrato: cancele o registro do contrato, se for o caso." };
    await banco.lead.update({ where: { id }, data: { cancelado_em: new Date(), cancelamento_justificativa: texto.data } });
    return { ok: true };
  });
  if (resultado.ok) caminhos(id);
  return resultado;
}

export async function reverterCancelamentoLead(id: number, justificativa: string): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_comercial");
  const resultado = await reverterCancelamento({
    banco,
    justificativa,
    naoEncontrado: "Lead não encontrado.",
    buscar: () => banco.lead.findUnique({ where: { id }, select: { cancelado_em: true } }),
    conflito: async () => null,
    limpar: async () => {
      await banco.lead.update({ where: { id }, data: DADOS_REVERSAO });
    },
  });
  if (resultado.ok) caminhos(id);
  return resultado;
}
