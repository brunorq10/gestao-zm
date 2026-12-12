"use server";

// Escritas das listas de motivos. Permissão conferida no servidor (RN-94);
// gravação pelo cliente auditado (RN-88).
import { revalidatePath } from "next/cache";
import { dbDaSessao } from "@/lib/auth/sessao";
import { esquemaJustificativa } from "@/lib/cadastro/esquemas";
import { DADOS_REVERSAO, reverterCancelamento } from "@/lib/cadastro/reverter";
import type { ResultadoAcao as ResultadoAcaoBase } from "@/lib/cadastro/situacao";
import type { DbAuditado } from "@/lib/db";
import { gerarCodigo } from "@/lib/texto";
import { esquemaMotivo, type CampoMotivo, type EntradaMotivo } from "./esquema";
import { CONFIG_TIPO, TIPOS, type TipoMotivo } from "./tipos";

type ResultadoAcao = ResultadoAcaoBase<CampoMotivo>;

const CAMINHO = "/motivos";
const NAO_ENCONTRADO: ResultadoAcao = { ok: false, erro: "Motivo não encontrado." };
const JA_CANCELADO: ResultadoAcao = { ok: false, erro: "Este motivo foi cancelado e não pode mais ser alterado." };
const TIPO_INVALIDO: ResultadoAcao = { ok: false, erro: "Lista de motivos inválida." };

// As duas tabelas têm colunas idênticas; o tipo de uma serve para as duas.
function tabela(banco: DbAuditado, tipo: TipoMotivo) {
  return (tipo === "saida" ? banco.motivoSaida : tipo === "nao_fechamento" ? banco.motivoNaoFechamento : tipo === "origem" ? banco.origemLead : tipo === "objecao" ? banco.objecao : banco.categoriaDespesa) as DbAuditado["motivoSaida"];
}

export async function salvarMotivo(tipo: TipoMotivo, id: number | null, entrada: EntradaMotivo): Promise<ResultadoAcao> {
  const { usuario, banco } = await dbDaSessao("configurar_cadastros");
  if (!TIPOS.includes(tipo)) return TIPO_INVALIDO;

  const validacao = esquemaMotivo.safeParse(entrada);
  if (!validacao.success) {
    const campos: Partial<Record<CampoMotivo, string>> = {};
    for (const p of validacao.error.issues) campos[p.path[0] as CampoMotivo] ??= p.message;
    return { ok: false, erro: "Revise os campos destacados.", campos };
  }
  // RN-11: origem não tem justificativa — o campo fica sempre falso.
  const dados = { ...validacao.data, exige_justificativa: CONFIG_TIPO[tipo].justificativa && validacao.data.exige_justificativa };
  const motivos = tabela(banco, tipo);

  const resultado = await banco.transacao(async (): Promise<ResultadoAcao> => {
    const mesmoNome = await motivos.findFirst({
      where: {
        nome: { equals: dados.nome, mode: "insensitive" },
        cancelado_em: null,
        ...(id !== null ? { NOT: { id } } : {}),
      },
      select: { id: true },
    });
    if (mesmoNome) {
      return { ok: false, erro: "Revise os campos destacados.", campos: { nome: "Já existe um motivo com este nome nesta lista." } };
    }

    if (id === null) {
      // Código estável, gerado uma vez; único mesmo entre cancelados.
      const base = gerarCodigo(dados.nome, 36);
      let codigo = base;
      for (let n = 2; await motivos.findUnique({ where: { codigo }, select: { id: true } }); n++) {
        codigo = `${base}_${n}`;
      }
      const ultimo = await motivos.aggregate({ _max: { ordem: true } });
      await motivos.create({
        data: { ...dados, codigo, ordem: (ultimo._max.ordem ?? 0) + 1, criado_por: usuario.id },
      });
      return { ok: true };
    }

    const atual = await motivos.findUnique({ where: { id }, select: { cancelado_em: true } });
    if (!atual) return NAO_ENCONTRADO;
    if (atual.cancelado_em) return JA_CANCELADO;
    await motivos.update({ where: { id }, data: dados });
    return { ok: true };
  });

  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}

export async function alterarAtivacaoMotivo(tipo: TipoMotivo, id: number, ativo: boolean): Promise<ResultadoAcao> {
  const { banco } = await dbDaSessao("configurar_cadastros");
  if (!TIPOS.includes(tipo)) return TIPO_INVALIDO;
  const motivos = tabela(banco, tipo);

  const resultado = await banco.transacao(async (): Promise<ResultadoAcao> => {
    const atual = await motivos.findUnique({ where: { id }, select: { cancelado_em: true, ativo: true } });
    if (!atual) return NAO_ENCONTRADO;
    if (atual.cancelado_em) return JA_CANCELADO;
    if (atual.ativo !== ativo) await motivos.update({ where: { id }, data: { ativo } });
    return { ok: true };
  });

  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}

/** RN-86: cancelado com justificativa obrigatória, nunca excluído. */
export async function cancelarMotivo(tipo: TipoMotivo, id: number, justificativa: string): Promise<ResultadoAcao> {
  const { banco } = await dbDaSessao("configurar_cadastros");
  if (!TIPOS.includes(tipo)) return TIPO_INVALIDO;
  const motivos = tabela(banco, tipo);

  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return { ok: false, erro: texto.error.issues[0]?.message ?? "Justificativa inválida." };

  const resultado = await banco.transacao(async (): Promise<ResultadoAcao> => {
    const atual = await motivos.findUnique({ where: { id }, select: { cancelado_em: true } });
    if (!atual) return NAO_ENCONTRADO;
    if (atual.cancelado_em) return JA_CANCELADO;
    await motivos.update({ where: { id }, data: { cancelado_em: new Date(), cancelamento_justificativa: texto.data } });
    return { ok: true };
  });

  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}

/** Desfaz cancelamento feito por engano (decisão de 28/09/2026), com justificativa. */
export async function reverterCancelamentoMotivo(tipo: TipoMotivo, id: number, justificativa: string): Promise<ResultadoAcao> {
  const { banco } = await dbDaSessao("configurar_cadastros");
  if (!TIPOS.includes(tipo)) return TIPO_INVALIDO;
  const motivos = tabela(banco, tipo);
  const resultado = await reverterCancelamento({
    banco,
    justificativa,
    naoEncontrado: "Motivo não encontrado.",
    buscar: () => motivos.findUnique({ where: { id }, select: { cancelado_em: true } }),
    conflito: async () => {
      const { nome } = await motivos.findUniqueOrThrow({ where: { id }, select: { nome: true } });
      const outro = await motivos.findFirst({
        where: { nome: { equals: nome, mode: "insensitive" }, cancelado_em: null, NOT: { id } },
        select: { id: true },
      });
      return outro ? `Já existe outro motivo válido chamado "${nome}" nesta lista. Renomeie um deles antes de reverter.` : null;
    },
    limpar: () => motivos.update({ where: { id }, data: DADOS_REVERSAO }),
  });
  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}
