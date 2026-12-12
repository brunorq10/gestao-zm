import "server-only";

// Números do menu lateral (pedido de 30/11/2026): só o que exige ação já,
// com as mesmas contas das telas — o número do menu bate com o da tela.
import { pode } from "@/lib/auth/permissoes";
import type { UsuarioAtual } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import type { IconeMenu } from "@/lib/navegacao";
import { INCLUSAO_PARCELA, montarParcela } from "../financeiro/situacao";
import { montarSituacao } from "../onboarding/situacao";
import { montarFases } from "../trocas/situacao";

export type Contador = { valor: number; descricao: string };

export async function contadoresDoMenu(usuario: UsuarioAtual, hoje: Date): Promise<Partial<Record<IconeMenu, Contador>>> {
  const ve = (p: Parameters<typeof pode>[1]) => pode(usuario.perfil, p);
  const [fases, onboardings, parcelas] = await Promise.all([
    ve("gerir_fases")
      ? db.contrato.findMany({
          where: { cancelado_em: null, estado: { in: ["ativo", "suspenso_inadimplencia", "pausado"] }, data_primeiro_treino: { not: null }, aluna: { cancelado_em: null } },
          select: {
            id: true,
            estado: true,
            data_primeiro_treino: true,
            duracao_meses: true,
            dias_pausados: true,
            dias_prorrogados: true,
            pausas: { where: { retorno: null, cancelado_em: null }, select: { inicio: true } },
            intervalo_troca_semanas: true,
            inclui_dieta: true,
            avaliacoes_posturais_incluidas: true,
            onboarding: { select: { fotos_em: true, data_call_entrega: true } },
            fases: { where: { cancelado_em: null } },
          },
        })
      : [],
    ve("gerir_onboarding")
      ? db.contrato.findMany({
          where: { cancelado_em: null, aluna: { cancelado_em: null }, OR: [{ estado: "em_onboarding" }, { estado: "suspenso_inadimplencia", data_primeiro_treino: null }] },
          select: { id: true, data_fechamento: true, data_primeiro_treino: true, onboarding: true },
        })
      : [],
    ve("gerir_financeiro")
      ? db.parcela.findMany({
          where: { cancelado_em: null, vencimento: { lt: hoje }, contrato: { cancelado_em: null, aluna: { cancelado_em: null } } },
          include: INCLUSAO_PARCELA,
        })
      : [],
  ]);

  const resultado: Partial<Record<IconeMenu, Contador>> = {};
  if (ve("gerir_fases")) {
    const atrasadas = fases.filter((c) => {
      if (c.fases.length === 0) return false;
      const v = montarFases(
        { ...c, data_primeiro_treino: c.data_primeiro_treino!, pausaAberta: c.pausas[0]?.inicio ?? null, fases: c.fases.map((f) => ({ ...f, ajustes: [], avaliacoes: [] })), previsao_original: [] },
        hoje,
      );
      return v.fases[0]?.estado === "atrasada";
    }).length;
    if (atrasadas) resultado.trocas = { valor: atrasadas, descricao: `${atrasadas} ${atrasadas === 1 ? "troca atrasada" : "trocas atrasadas"}` };
  }
  if (ve("gerir_onboarding")) {
    const travados = onboardings.filter((c) => {
      if (!c.onboarding) return false;
      const s = montarSituacao({ ...c, onboarding: c.onboarding }, hoje);
      return s.pendenciaAtiva || s.atrasoDiasUteis > 0;
    }).length;
    if (travados) resultado.onboarding = { valor: travados, descricao: `${travados} ${travados === 1 ? "onboarding travado" : "onboardings travados"} (15+ dias ou prazo vencido)` };
  }
  if (ve("gerir_financeiro")) {
    const vencidas = parcelas.filter((p) => montarParcela(p, hoje).estado === "vencida").length;
    if (vencidas) resultado.financeiro = { valor: vencidas, descricao: `${vencidas} ${vencidas === 1 ? "parcela vencida" : "parcelas vencidas"}` };
  }
  return resultado;
}
