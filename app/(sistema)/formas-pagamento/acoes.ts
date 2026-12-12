"use server";

// Escritas do cadastro de formas de pagamento. Permissão conferida no
// servidor (RN-94); gravação pelo cliente auditado (RN-88).
import { revalidatePath } from "next/cache";
import { dbDaSessao } from "@/lib/auth/sessao";
import type { ResultadoAcao as ResultadoAcaoBase } from "@/lib/cadastro/situacao";
import { gerarCodigo } from "@/lib/texto";
import { esquemaJustificativa } from "@/lib/cadastro/esquemas";
import { DADOS_REVERSAO, reverterCancelamento } from "@/lib/cadastro/reverter";
import { esquemaFormaPagamento, type CampoFormaPagamento, type EntradaFormaPagamento } from "./esquema";

type ResultadoAcao = ResultadoAcaoBase<CampoFormaPagamento>;

const CAMINHO = "/formas-pagamento";
const NAO_ENCONTRADA: ResultadoAcao = { ok: false, erro: "Forma de pagamento não encontrada." };
const JA_CANCELADA: ResultadoAcao = { ok: false, erro: "Esta forma de pagamento foi cancelada e não pode mais ser alterada." };

export async function salvarFormaPagamento(id: number | null, entrada: EntradaFormaPagamento): Promise<ResultadoAcao> {
  const { usuario, banco } = await dbDaSessao("configurar_cadastros");

  const validacao = esquemaFormaPagamento.safeParse(entrada);
  if (!validacao.success) {
    const campos: Partial<Record<CampoFormaPagamento, string>> = {};
    for (const p of validacao.error.issues) campos[p.path[0] as CampoFormaPagamento] ??= p.message;
    return { ok: false, erro: "Revise os campos destacados.", campos };
  }
  const dados = validacao.data;

  const resultado = await banco.transacao(async (): Promise<ResultadoAcao> => {
    const mesmoNome = await banco.formaPagamento.findFirst({
      where: {
        nome: { equals: dados.nome, mode: "insensitive" },
        cancelado_em: null,
        ...(id !== null ? { NOT: { id } } : {}),
      },
      select: { id: true },
    });
    if (mesmoNome) {
      return { ok: false, erro: "Revise os campos destacados.", campos: { nome: "Já existe uma forma de pagamento com este nome." } };
    }

    if (id === null) {
      // Código gerado uma vez e nunca alterado, nem se o nome mudar: é por
      // ele que o sistema identifica a forma. Único entre todas, inclusive
      // as canceladas.
      const base = gerarCodigo(dados.nome, 36);
      let codigo = base;
      for (let n = 2; await banco.formaPagamento.findUnique({ where: { codigo }, select: { id: true } }); n++) {
        codigo = `${base}_${n}`;
      }
      // Nova forma entra no fim da ordem de exibição.
      const ultima = await banco.formaPagamento.aggregate({ _max: { ordem: true } });
      await banco.formaPagamento.create({
        data: { ...dados, codigo, ordem: (ultima._max.ordem ?? 0) + 1, criado_por: usuario.id },
      });
      return { ok: true };
    }

    const atual = await banco.formaPagamento.findUnique({ where: { id }, select: { cancelado_em: true } });
    if (!atual) return NAO_ENCONTRADA;
    if (atual.cancelado_em) return JA_CANCELADA;
    await banco.formaPagamento.update({ where: { id }, data: dados });
    return { ok: true };
  });

  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}

export async function alterarAtivacaoFormaPagamento(id: number, ativo: boolean): Promise<ResultadoAcao> {
  const { banco } = await dbDaSessao("configurar_cadastros");

  const resultado = await banco.transacao(async (): Promise<ResultadoAcao> => {
    const atual = await banco.formaPagamento.findUnique({ where: { id }, select: { cancelado_em: true, ativo: true } });
    if (!atual) return NAO_ENCONTRADA;
    if (atual.cancelado_em) return JA_CANCELADA;
    if (atual.ativo !== ativo) await banco.formaPagamento.update({ where: { id }, data: { ativo } });
    return { ok: true };
  });

  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}

/** RN-86: cancelada com justificativa obrigatória, nunca excluída. */
export async function cancelarFormaPagamento(id: number, justificativa: string): Promise<ResultadoAcao> {
  const { banco } = await dbDaSessao("configurar_cadastros");

  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return { ok: false, erro: texto.error.issues[0]?.message ?? "Justificativa inválida." };

  const resultado = await banco.transacao(async (): Promise<ResultadoAcao> => {
    const atual = await banco.formaPagamento.findUnique({ where: { id }, select: { cancelado_em: true } });
    if (!atual) return NAO_ENCONTRADA;
    if (atual.cancelado_em) return JA_CANCELADA;
    await banco.formaPagamento.update({
      where: { id },
      data: { cancelado_em: new Date(), cancelamento_justificativa: texto.data },
    });
    return { ok: true };
  });

  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}

/** Desfaz cancelamento feito por engano (decisão de 28/09/2026), com justificativa. */
export async function reverterCancelamentoFormaPagamento(id: number, justificativa: string): Promise<ResultadoAcao> {
  const { banco } = await dbDaSessao("configurar_cadastros");
  const resultado = await reverterCancelamento({
    banco,
    justificativa,
    naoEncontrado: "Forma de pagamento não encontrada.",
    buscar: () => banco.formaPagamento.findUnique({ where: { id }, select: { cancelado_em: true } }),
    conflito: async () => {
      const { nome } = await banco.formaPagamento.findUniqueOrThrow({ where: { id }, select: { nome: true } });
      const outra = await banco.formaPagamento.findFirst({
        where: { nome: { equals: nome, mode: "insensitive" }, cancelado_em: null, NOT: { id } },
        select: { id: true },
      });
      return outra ? `Já existe outra forma de pagamento válida chamada "${nome}". Renomeie uma delas antes de reverter.` : null;
    },
    limpar: () => banco.formaPagamento.update({ where: { id }, data: DADOS_REVERSAO }),
  });
  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}
