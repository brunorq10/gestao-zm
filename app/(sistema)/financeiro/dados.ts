// Dados da lista de parcelas do Financeiro: a mesma consulta, filtros e ordem
// servem a tela e a exportação em CSV (exportar/route.ts).
import { db } from "@/lib/db";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { opcao, texto, type ParametrosBusca } from "@/lib/listagem";
import { INCLUSAO_PARCELA, montarParcela, type ParcelaVisao } from "./situacao";

export const FILTROS = ["em_aberto", "vencidas", "vencendo", "pagas", "a_conferir", "todas"] as const;
export type Filtro = (typeof FILTROS)[number];
export const passa = (f: Filtro, p: ParcelaVisao) =>
  f === "todas" ||
  (f === "em_aberto" && p.estado !== "paga") ||
  (f === "vencidas" && p.estado === "vencida") ||
  (f === "vencendo" && p.estado === "vencendo") ||
  (f === "pagas" && p.estado === "paga") ||
  (f === "a_conferir" && p.aConferir);

export async function carregarParcelas(sp: ParametrosBusca) {
  const busca = texto(sp, "busca");
  const filtro = opcao(sp, "filtro", FILTROS, "em_aberto");
  // "Parcelas da aluna" (pedido de 30/11/2026): todas as parcelas dela, de todos os contratos.
  const alunaTexto = texto(sp, "aluna");
  const alunaId = alunaTexto && /^\d+$/.test(alunaTexto) ? Number(alunaTexto) : null;
  const params = { busca, filtro: filtro === "em_aberto" ? undefined : filtro, aluna: alunaId ? String(alunaId) : undefined };

  const hoje = hojeEmSaoPaulo();
  const dados = await db.parcela.findMany({
    where: {
      cancelado_em: null,
      contrato: { cancelado_em: null, aluna: { cancelado_em: null, ...(alunaId ? { id: alunaId } : {}), ...(busca ? { nome: { contains: busca, mode: "insensitive" } } : {}) } },
    },
    include: INCLUSAO_PARCELA,
  });
  // Valor original de cada parcela em texto ("900.00"), para a exportação.
  const valorOriginal = new Map(dados.map((p) => [p.id, p.valor.toFixed(2)]));

  // Situação depende de somas e datas: calcula, ordena e pagina aqui.
  const todas = dados.map((p) => montarParcela(p, hoje));
  const ordem = (p: ParcelaVisao) => (p.estado === "vencida" ? 0 : p.estado === "vencendo" ? 1 : p.estado === "a_vencer" ? 2 : 3);
  // Na visão de uma aluna, em ordem de vencimento (baixar uma depois da outra).
  todas.sort(
    (a, b) =>
      (alunaId ? a.vencimentoIso.localeCompare(b.vencimentoIso) : 0) ||
      ordem(a) - ordem(b) ||
      b.diasAtraso - a.diasAtraso ||
      (a.estado === "paga" ? b.vencimentoIso.localeCompare(a.vencimentoIso) : a.vencimentoIso.localeCompare(b.vencimentoIso)),
  );
  const contagem = Object.fromEntries(FILTROS.map((f) => [f, todas.filter((p) => passa(f, p)).length])) as Record<Filtro, number>;
  const filtradas = todas.filter((p) => passa(filtro, p));

  return { busca, filtro, alunaId, params, todas, contagem, filtradas, valorOriginal };
}
