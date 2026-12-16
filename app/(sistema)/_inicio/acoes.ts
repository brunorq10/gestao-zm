"use server";

// "Fazer hoje" do Início (16/12/2026): marcar e desmarcar uma demanda. A
// marcação vale só no dia e não dá baixa nem entrega treino: se amanhã a
// demanda continuar em aberto, ela volta à lista.
import { revalidatePath } from "next/cache";
import type { Permissao } from "@/lib/auth/permissoes";
import { dbDaSessao } from "@/lib/auth/sessao";
import { Prisma } from "@/lib/generated/prisma/client";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";

// Prefixo da chave da demanda (dados.ts) → permissão do módulo (RN-94).
const PERMISSAO: Record<string, Permissao> = {
  troca: "gerir_fases",
  s7: "gerir_fases",
  vig: "gerir_fases",
  pausa: "gerir_fases",
  prazo: "gerir_onboarding",
  pend: "gerir_onboarding",
  parcela: "gerir_financeiro",
  saida: "gerir_financeiro",
  call: "gerir_comercial",
  followup: "gerir_comercial",
};

export async function marcarDemanda(chave: string, dia: string, feita: boolean): Promise<{ ok: true } | { ok: false; erro: string }> {
  const prefixo = /^([a-z0-9]+)-\d{1,9}(-\d{1,3})?$/.exec(String(chave))?.[1];
  const permissao = prefixo && Object.hasOwn(PERMISSAO, prefixo) ? PERMISSAO[prefixo] : undefined;
  if (!permissao) return { ok: false, erro: "Demanda não reconhecida. Atualize a página." };
  const { usuario, banco } = await dbDaSessao(permissao);
  const hoje = hojeEmSaoPaulo();
  // Página aberta desde ontem: a lista mudou.
  if (dia !== diaCalendarioParaTexto(hoje)) return { ok: false, erro: "O dia virou. Atualize a página para ver as demandas de hoje." };

  if (feita) {
    try {
      const viva = await banco.demandaConcluida.findFirst({ where: { chave, dia: hoje, cancelado_em: null }, select: { id: true } });
      if (!viva) await banco.demandaConcluida.create({ data: { chave, dia: hoje, criado_por: usuario.id } });
    } catch (e) {
      // Outra pessoa marcou no mesmo instante: já está feita.
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  } else {
    await banco.demandaConcluida.updateMany({ where: { chave, dia: hoje, cancelado_em: null }, data: { cancelado_em: new Date(), cancelamento_justificativa: "Desfeito no Início." } });
  }
  revalidatePath("/");
  return { ok: true };
}
