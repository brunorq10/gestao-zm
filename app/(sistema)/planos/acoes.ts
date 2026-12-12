"use server";

// Escritas do cadastro de planos. Toda ação confere a permissão no servidor
// (RN-94) e grava pelo cliente auditado (RN-88).
import { revalidatePath } from "next/cache";
import { dbDaSessao } from "@/lib/auth/sessao";
import type { ResultadoAcao as ResultadoAcaoBase } from "@/lib/cadastro/situacao";
import { esquemaJustificativa } from "@/lib/cadastro/esquemas";
import { DADOS_REVERSAO, reverterCancelamento } from "@/lib/cadastro/reverter";
import { esquemaPlano, type CampoPlano, type EntradaPlano } from "./esquema";

type ResultadoAcao = ResultadoAcaoBase<CampoPlano>;

const NAO_ENCONTRADO: ResultadoAcao = { ok: false, erro: "Plano não encontrado." };
const JA_CANCELADO: ResultadoAcao = { ok: false, erro: "Este plano foi cancelado e não pode mais ser alterado." };

export async function salvarPlano(id: number | null, entrada: EntradaPlano): Promise<ResultadoAcao> {
  const { usuario, banco } = await dbDaSessao("configurar_cadastros");

  const validacao = esquemaPlano.safeParse(entrada);
  if (!validacao.success) {
    const campos: Partial<Record<CampoPlano, string>> = {};
    for (const problema of validacao.error.issues) {
      const campo = problema.path[0] as CampoPlano;
      campos[campo] ??= problema.message;
    }
    return { ok: false, erro: "Revise os campos destacados.", campos };
  }
  const dados = validacao.data;

  const resultado = await banco.transacao(async (): Promise<ResultadoAcao> => {
    const mesmoNome = await banco.plano.findFirst({
      where: {
        nome: { equals: dados.nome, mode: "insensitive" },
        cancelado_em: null,
        ...(id !== null ? { NOT: { id } } : {}),
      },
      select: { id: true },
    });
    if (mesmoNome) {
      return { ok: false, erro: "Revise os campos destacados.", campos: { nome: "Já existe um plano com este nome." } };
    }

    if (id === null) {
      await banco.plano.create({ data: { ...dados, criado_por: usuario.id } });
      return { ok: true };
    }

    // RN-05: a alteração vale para contratos novos; os existentes guardam
    // as condições da venda (congeladas no contrato, módulo Contratos).
    const atual = await banco.plano.findUnique({ where: { id }, select: { cancelado_em: true } });
    if (!atual) return NAO_ENCONTRADO;
    if (atual.cancelado_em) return JA_CANCELADO;
    await banco.plano.update({ where: { id }, data: dados });
    return { ok: true };
  });

  if (resultado.ok) revalidatePath("/planos");
  return resultado;
}

/** RN-06: plano que saiu de linha é inativado, não excluído. */
export async function alterarAtivacaoPlano(id: number, ativo: boolean): Promise<ResultadoAcao> {
  const { banco } = await dbDaSessao("configurar_cadastros");

  const resultado = await banco.transacao(async (): Promise<ResultadoAcao> => {
    const atual = await banco.plano.findUnique({ where: { id }, select: { cancelado_em: true, ativo: true } });
    if (!atual) return NAO_ENCONTRADO;
    if (atual.cancelado_em) return JA_CANCELADO;
    if (atual.ativo === ativo) return { ok: true };
    await banco.plano.update({ where: { id }, data: { ativo } });
    return { ok: true };
  });

  if (resultado.ok) revalidatePath("/planos");
  return resultado;
}

/** RN-86: registro lançado errado é cancelado com justificativa obrigatória. */
export async function cancelarPlano(id: number, justificativa: string): Promise<ResultadoAcao> {
  const { banco } = await dbDaSessao("configurar_cadastros");

  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return { ok: false, erro: texto.error.issues[0]?.message ?? "Justificativa inválida." };

  const resultado = await banco.transacao(async (): Promise<ResultadoAcao> => {
    const atual = await banco.plano.findUnique({ where: { id }, select: { cancelado_em: true } });
    if (!atual) return NAO_ENCONTRADO;
    if (atual.cancelado_em) return JA_CANCELADO;
    await banco.plano.update({
      where: { id },
      data: { cancelado_em: new Date(), cancelamento_justificativa: texto.data },
    });
    return { ok: true };
  });

  if (resultado.ok) revalidatePath("/planos");
  return resultado;
}

/** Desfaz cancelamento feito por engano (decisão de 28/09/2026), com justificativa. */
export async function reverterCancelamentoPlano(id: number, justificativa: string): Promise<ResultadoAcao> {
  const { banco } = await dbDaSessao("configurar_cadastros");
  const resultado = await reverterCancelamento({
    banco,
    justificativa,
    naoEncontrado: "Plano não encontrado.",
    buscar: () => banco.plano.findUnique({ where: { id }, select: { cancelado_em: true } }),
    conflito: async () => {
      const { nome } = await banco.plano.findUniqueOrThrow({ where: { id }, select: { nome: true } });
      const outro = await banco.plano.findFirst({
        where: { nome: { equals: nome, mode: "insensitive" }, cancelado_em: null, NOT: { id } },
        select: { id: true },
      });
      return outro ? `Já existe outro plano válido chamado "${nome}". Renomeie um deles antes de reverter.` : null;
    },
    limpar: () => banco.plano.update({ where: { id }, data: DADOS_REVERSAO }),
  });
  if (resultado.ok) revalidatePath("/planos");
  return resultado;
}
