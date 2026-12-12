// Dados do Financeiro por aluno: a mesma consulta, filtros, cálculos e ordem
// servem a tela e a exportação em CSV (exportar/route.ts).
import Decimal from "decimal.js";
import { db } from "@/lib/db";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { opcao, texto, type ParametrosBusca } from "@/lib/listagem";
import { resumoFinanceiro, type ResumoFinanceiro } from "@/lib/regras/resumo-financeiro";
import { recebidoDaParcela } from "../calculo";

export const FILTROS = ["todas", "em_atraso", "em_dia", "quitadas"] as const;
export type Filtro = (typeof FILTROS)[number];
const passa = (f: Filtro, r: ResumoFinanceiro) =>
  f === "todas" || (f === "em_atraso" && r.situacao === "em_atraso") || (f === "em_dia" && r.situacao === "em_dia") || (f === "quitadas" && r.situacao === "quitado");

export const ROTULO_SITUACAO_ALUNA: Record<ResumoFinanceiro["situacao"], string> = {
  em_atraso: "Em atraso",
  quitado: "Quitado",
  em_dia: "Em dia",
  sem_parcelas: "Sem parcelas",
};

export async function carregarFinanceiroPorAluna(sp: ParametrosBusca) {
  const busca = texto(sp, "busca");
  const filtro = opcao(sp, "filtro", FILTROS, "todas");
  const params = { busca, filtro: filtro === "todas" ? undefined : filtro };
  const hoje = hojeEmSaoPaulo();

  const contratos = await db.contrato.findMany({
    where: { cancelado_em: null, aluna: { cancelado_em: null, ...(busca ? { nome: { contains: busca, mode: "insensitive" } } : {}) } },
    select: {
      id: true,
      estado: true,
      plano_nome: true,
      valor_vendido: true,
      aluna: { select: { id: true, nome: true } },
      parcelas: {
        where: { cancelado_em: null },
        select: {
          valor: true,
          vencimento: true,
          recebimentos: {
            where: { cancelado_em: null },
            select: { id: true, tipo: true, data: true, valor: true, valor_encargos: true, valor_liquido: true, estorno: { select: { cancelado_em: true } } },
          },
        },
      },
    },
  });

  // Situação calculada: soma, ordena e pagina aqui (uma linha por venda).
  const todas = contratos.map((c) => ({
    c,
    // Auditoria de 04/12/2026: multa e juros recebidos (fora do "Pago", que é
    // o principal das parcelas), para o total fechar com o Recebido de Vendas.
    encargos: c.parcelas
      .flatMap((p) => p.recebimentos)
      .reduce((t, x) => (x.tipo === "baixa" ? t.plus(x.valor_encargos.toFixed(2)) : t.minus(x.valor_encargos.toFixed(2))), new Decimal(0)),
    r: resumoFinanceiro(
      {
        parcelas: c.parcelas.map((p) => ({ valor: p.valor.toFixed(2), vencimento: p.vencimento, recebido: recebidoDaParcela(p.recebimentos) })),
        recebimentos: c.parcelas.flatMap((p) =>
          p.recebimentos.map((x) => ({
            data: x.data,
            tipo: x.tipo,
            liquido: x.valor_liquido ? x.valor_liquido.toFixed(2) : null,
            estornada: x.estorno !== null && x.estorno.cancelado_em === null,
          })),
        ),
      },
      hoje,
    ),
  }));
  const peso = { em_atraso: 0, em_dia: 1, sem_parcelas: 2, quitado: 3 } as const;
  todas.sort(
    (a, b) =>
      peso[a.r.situacao] - peso[b.r.situacao] ||
      b.r.diasAtraso - a.r.diasAtraso ||
      b.r.vencido.comparedTo(a.r.vencido) ||
      a.c.aluna.nome.localeCompare(b.c.aluna.nome, "pt-BR"),
  );
  const contagem = Object.fromEntries(FILTROS.map((f) => [f, todas.filter((x) => passa(f, x.r)).length])) as Record<Filtro, number>;
  const filtradas = todas.filter((x) => passa(filtro, x.r));

  return { busca, filtro, params, todas, contagem, filtradas };
}
