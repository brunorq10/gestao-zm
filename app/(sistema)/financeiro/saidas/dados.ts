import "server-only";
// Dados das Saídas (04/12/2026): lançamentos do período e despesas fixas.
import { db } from "@/lib/db";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { dataDoPagamento, estadoDespesa } from "@/lib/regras/despesas";
import { formatarDataHora } from "@/lib/formatacao";
import { garantirLancamentosFixos } from "./gerar";
import type { FixaVisao, SaidaVisao } from "./tipos";

const texto = (d: Date) => diaCalendarioParaTexto(d);

/** `periodos`: um mês, ou um intervalo por ano escolhido (vários anos se somam). */
export async function carregarSaidas(periodos: Array<{ gte: Date; lt: Date }>, hoje: Date) {
  const inicio = periodos.reduce((m, p) => (p.gte < m ? p.gte : m), periodos[0]!.gte);
  await garantirLancamentosFixos(hoje);
  const [lancamentos, vencidasAntes, fixas, categorias] = await Promise.all([
    db.despesa.findMany({
      where: { cancelado_em: null, OR: periodos.map((p) => ({ vencimento: p })) },
      orderBy: [{ vencimento: "asc" }, { id: "asc" }],
      include: { categoria: { select: { nome: true } } },
    }),
    // Vencidas de antes do período, ainda não pagas: aparecem no total "Vencido".
    db.despesa.findMany({
      where: { cancelado_em: null, pagamento_automatico: false, pago_em: null, vencimento: { lt: inicio } },
      select: { valor: true },
    }),
    db.despesaFixa.findMany({
      where: { cancelado_em: null },
      orderBy: [{ fim: { sort: "desc", nulls: "first" } }, { descricao: "asc" }],
      include: { categoria: { select: { nome: true } } },
    }),
    db.categoriaDespesa.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { ordem: "asc" }, select: { id: true, nome: true } }),
  ]);

  const saidas: SaidaVisao[] = lancamentos.map((l) => {
    const base = { vencimento: l.vencimento, pagamentoAutomatico: l.pagamento_automatico, pagoEm: l.pago_em };
    const pagamento = dataDoPagamento(base, hoje);
    return {
      id: l.id,
      descricao: l.descricao,
      categoriaId: l.categoria_id,
      categoria: l.categoria.nome,
      valor: l.valor.toFixed(2),
      vencimento: texto(l.vencimento),
      forma: l.forma,
      automatico: l.pagamento_automatico,
      pagoEm: l.pago_em ? texto(l.pago_em) : null,
      pagamento: pagamento ? texto(pagamento) : null,
      estado: estadoDespesa(base, hoje),
      fixa: l.despesa_fixa_id ? { id: l.despesa_fixa_id } : null,
      observacao: l.observacao,
      cancelada: l.cancelado_em ? { em: formatarDataHora(l.cancelado_em), justificativa: l.cancelamento_justificativa ?? "" } : null,
    };
  });

  const mesAtual = texto(hoje).slice(0, 7);
  const listaFixas: FixaVisao[] = fixas.map((f) => ({
    id: f.id,
    descricao: f.descricao,
    categoriaId: f.categoria_id,
    categoria: f.categoria.nome,
    valor: f.valor.toFixed(2),
    dia: f.dia_vencimento,
    forma: f.forma,
    automatico: f.pagamento_automatico,
    inicio: texto(f.inicio).slice(0, 7),
    fim: f.fim ? texto(f.fim).slice(0, 7) : null,
    observacao: f.observacao,
    encerrada: f.fim !== null && texto(f.fim).slice(0, 7) < mesAtual,
  }));

  return { saidas, vencidasAntes: vencidasAntes.map((v) => v.valor.toFixed(2)), fixas: listaFixas, categorias };
}
