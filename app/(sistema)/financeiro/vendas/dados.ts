// Dados do Controle de vendas: a mesma consulta, filtros e cálculos servem a
// tela e a exportação em CSV (exportar/route.ts), para os números baterem.
import { db } from "@/lib/db";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { texto, type ParametrosBusca } from "@/lib/listagem";
import { anosNaUrl, intervalosDosAnos, lerAnos, lerMes } from "@/lib/regras/periodo-anos";
import { indicadoresVendas, type VendaIndicador } from "@/lib/regras/indicadores-vendas";
import { resumoFinanceiro, type ResumoFinanceiro } from "@/lib/regras/resumo-financeiro";
import { recebidoDaVenda, type VendaPorMes } from "@/lib/regras/vendas-por-mes";
import Decimal from "decimal.js";
import { recebidoDaParcela } from "../calculo";

export const ROTULO_SITUACAO_VENDA: Record<ResumoFinanceiro["situacao"], string> = {
  quitado: "Quitada",
  em_dia: "Em dia",
  em_atraso: "Em atraso",
  sem_parcelas: "Sem parcelas",
};

export async function carregarVendas(sp: ParametrosBusca) {
  const hoje = hojeEmSaoPaulo();
  const anoAtual = hoje.getUTCFullYear();
  const limite = await db.contrato.aggregate({ where: { cancelado_em: null }, _min: { data_fechamento: true } });
  const primeiroAno = Math.min(anoAtual, limite._min.data_fechamento?.getUTCFullYear() ?? anoAtual);
  // Um ou mais anos, somados (04/12/2026); o mês só com um ano.
  const anos = lerAnos(sp, primeiroAno, anoAtual, anoAtual);
  const mes = lerMes(sp, anos);
  const ano = anos[0]!;
  const filtro = { plano: texto(sp, "plano"), forma: texto(sp, "forma"), tipo: texto(sp, "tipo"), busca: texto(sp, "busca") };
  const params = { anos: anosNaUrl(anos, anoAtual), mes: mes ? String(mes) : undefined, ...filtro };

  const periodos = mes ? [{ gte: new Date(Date.UTC(ano, mes - 1, 1)), lt: new Date(Date.UTC(ano, mes, 1)) }] : intervalosDosAnos(anos);
  const contratos = await db.contrato.findMany({
    where: { cancelado_em: null, OR: periodos.map((p) => ({ data_fechamento: p })) },
    orderBy: [{ data_fechamento: "desc" }, { id: "desc" }],
    select: {
      id: true,
      data_fechamento: true,
      valor_vendido: true,
      plano_valor_padrao: true,
      plano_nome: true,
      contrato_anterior_id: true,
      aluna: { select: { nome: true, estado: true } },
      condicoes_pagamento: { where: { cancelado_em: null }, orderBy: { ordem: "asc" }, select: { valor: true, quantidade_parcelas: true, forma_pagamento: { select: { nome: true } } } },
      parcelas: {
        where: { cancelado_em: null },
        select: {
          valor: true,
          vencimento: true,
          recebimentos: { where: { cancelado_em: null }, select: { tipo: true, data: true, valor: true, valor_encargos: true, valor_liquido: true, estorno: { select: { cancelado_em: true } } } },
        },
      },
    },
  });

  const vendas = contratos.map((c) => {
    const venda: VendaIndicador = {
      fechamento: c.data_fechamento,
      vendido: c.valor_vendido.toFixed(2),
      padrao: c.plano_valor_padrao.toFixed(2),
      plano: c.plano_nome,
      renovacao: c.contrato_anterior_id !== null,
      uf: c.aluna.estado,
      partes: c.condicoes_pagamento.map((p) => ({ forma: p.forma_pagamento.nome, valor: p.valor.toFixed(2), parcelas: p.quantidade_parcelas })),
    };
    const financeiro = resumoFinanceiro(
      {
        parcelas: c.parcelas.map((p) => ({ valor: p.valor.toFixed(2), vencimento: p.vencimento, recebido: recebidoDaParcela(p.recebimentos) })),
        recebimentos: c.parcelas.flatMap((p) =>
          p.recebimentos.map((x) => ({ data: x.data, tipo: x.tipo, liquido: x.valor_liquido ? x.valor_liquido.toFixed(2) : null, estornada: x.estorno !== null && x.estorno.cancelado_em === null })),
        ),
      },
      hoje,
    );
    // Auditoria de 04/12/2026: base única de recebido e a receber (cartões, Por mês, linhas e CSV).
    const porMes: VendaPorMes = {
      fechamento: c.data_fechamento,
      vendido: c.valor_vendido.toFixed(2),
      recebimentos: c.parcelas.flatMap((p) => p.recebimentos.map((x) => ({ data: x.data, tipo: x.tipo, valor: x.valor.toFixed(2), encargos: x.valor_encargos.toFixed(2) }))),
      parcelas: c.parcelas.map((p) => ({ vencimento: p.vencimento, saldo: Decimal.max(0, new Decimal(p.valor.toFixed(2)).minus(recebidoDaParcela(p.recebimentos))).toFixed(2) })),
    };
    return { c, venda, financeiro, porMes, recebido: recebidoDaVenda(porMes.recebimentos) };
  });

  // Opções dos filtros: o que existe no período (antes de filtrar).
  const opcoesPlano = [...new Set(vendas.map((v) => v.venda.plano))].sort((a, b) => a.localeCompare(b, "pt-BR")).map((p) => [p, p] as const);
  const opcoesForma = [...new Set(vendas.flatMap((v) => v.venda.partes.map((p) => p.forma)))].sort((a, b) => a.localeCompare(b, "pt-BR")).map((f) => [f, f] as const);

  const busca = filtro.busca?.toLocaleLowerCase("pt-BR");
  const passa = (x: { plano: string; formas: string[]; renovacao: boolean; nome: string }) =>
    (!filtro.plano || x.plano === filtro.plano) &&
    (!filtro.forma || x.formas.includes(filtro.forma)) &&
    (filtro.tipo !== "nova" || !x.renovacao) &&
    (filtro.tipo !== "renovacao" || x.renovacao) &&
    (!busca || x.nome.toLocaleLowerCase("pt-BR").includes(busca));
  const filtradas = vendas.filter(({ c, venda }) => passa({ plano: venda.plano, formas: venda.partes.map((p) => p.forma), renovacao: venda.renovacao, nome: c.aluna.nome }));

  const i = indicadoresVendas(filtradas.map((v) => v.venda));

  return { hoje, anoAtual, primeiroAno, anos, mes, filtro, params, opcoesPlano, opcoesForma, passa, filtradas, i };
}
