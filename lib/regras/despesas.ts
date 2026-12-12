// Saídas (despesas da consultoria) — 04/12/2026. O BRD não trata despesas;
// regras decididas com o usuário em 04/12/2026 (docs/ADIADO.md):
// - Despesa fixa gera um lançamento por mês, sozinha, de `inicio` até `fim`
//   (ou sem fim), até o mês seguinte ao atual. Dia 31 em mês curto = último dia.
// - Pagamento automático conta como pago no vencimento, sem ação.
// - Pagamento manual fica "a pagar" até ser marcado como pago; depois do
//   vencimento, "vencida".
// - Saídas do mês = o que foi pago no mês (pela data do pagamento; a
//   automática, pela do vencimento).
// Todas as datas são dias de calendário (UTC à meia-noite).
import Decimal from "decimal.js";

type Dinheiro = Decimal | string;

const primeiroDia = (ano: number, mes0: number) => new Date(Date.UTC(ano, mes0, 1));
export const inicioDoMes = (data: Date) => primeiroDia(data.getUTCFullYear(), data.getUTCMonth());
export const somarMeses = (mes: Date, n: number) => primeiroDia(mes.getUTCFullYear(), mes.getUTCMonth() + n);

/** Vencimento no mês: o dia escolhido, ou o último dia se o mês for mais curto. */
export function vencimentoNoMes(competencia: Date, dia: number): Date {
  const ano = competencia.getUTCFullYear();
  const mes0 = competencia.getUTCMonth();
  const ultimo = new Date(Date.UTC(ano, mes0 + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ano, mes0, Math.min(dia, ultimo)));
}

/** Até onde a geração automática vai: o mês seguinte ao de hoje. */
export const limiteDeGeracao = (hoje: Date) => somarMeses(inicioDoMes(hoje), 1);

/** Meses (dia 1) que a despesa fixa deve ter, de `inicio` até `fim` ou `ate`, o que vier antes. */
export function competenciasDevidas(inicio: Date, fim: Date | null, ate: Date): Date[] {
  const ultimo = fim && fim < ate ? fim : ate;
  const meses: Date[] = [];
  for (let m = inicioDoMes(inicio); m <= ultimo; m = somarMeses(m, 1)) meses.push(m);
  return meses;
}

export type EstadoDespesa = "paga" | "agendada" | "a_pagar" | "vencida";

export type DespesaCalculo = { vencimento: Date; pagamentoAutomatico: boolean; pagoEm: Date | null; valor: Dinheiro };

/** Data em que a saída aconteceu; null se ainda não foi paga. */
export function dataDoPagamento(d: Pick<DespesaCalculo, "vencimento" | "pagamentoAutomatico" | "pagoEm">, hoje: Date): Date | null {
  if (d.pagoEm) return d.pagoEm;
  return d.pagamentoAutomatico && d.vencimento <= hoje ? d.vencimento : null;
}

export function estadoDespesa(d: Pick<DespesaCalculo, "vencimento" | "pagamentoAutomatico" | "pagoEm">, hoje: Date): EstadoDespesa {
  if (dataDoPagamento(d, hoje)) return "paga";
  if (d.pagamentoAutomatico) return "agendada";
  return d.vencimento < hoje ? "vencida" : "a_pagar";
}

export type SaidasMes = { pago: Decimal; aPagar: Decimal };

/**
 * Por mês do ano: `pago` pela data do pagamento; `aPagar` (não pagas, inclusive
 * vencidas e automáticas ainda por vir) pelo vencimento.
 */
export function saidasPorMes(ano: number, despesas: ReadonlyArray<DespesaCalculo>, hoje: Date): { meses: SaidasMes[]; total: SaidasMes } {
  const meses = Array.from({ length: 12 }, () => ({ pago: new Decimal(0), aPagar: new Decimal(0) }));
  for (const d of despesas) {
    const pagamento = dataDoPagamento(d, hoje);
    const data = pagamento ?? d.vencimento;
    if (data.getUTCFullYear() !== ano) continue;
    const m = meses[data.getUTCMonth()]!;
    if (pagamento) m.pago = m.pago.plus(new Decimal(d.valor));
    else m.aPagar = m.aPagar.plus(new Decimal(d.valor));
  }
  const total = meses.reduce((t, m) => ({ pago: t.pago.plus(m.pago), aPagar: t.aPagar.plus(m.aPagar) }), { pago: new Decimal(0), aPagar: new Decimal(0) });
  return { meses, total };
}

/**
 * Alertas do Início (pedido de 04/12/2026): só as manuais não pagas.
 * Hoje inclui as vencidas; semana de segunda a domingo.
 */
export function alertasDeSaidas<T extends Pick<DespesaCalculo, "vencimento" | "pagamentoAutomatico" | "pagoEm">>(despesas: ReadonlyArray<T>, hoje: Date) {
  const segunda = new Date(hoje.getTime() - ((hoje.getUTCDay() + 6) % 7) * 86_400_000);
  const domingo = new Date(segunda.getTime() + 6 * 86_400_000);
  const domingoQueVem = new Date(segunda.getTime() + 13 * 86_400_000);
  const abertas = despesas.filter((d) => !d.pagamentoAutomatico && !d.pagoEm).sort((a, b) => a.vencimento.getTime() - b.vencimento.getTime());
  return {
    hoje: abertas.filter((d) => d.vencimento <= hoje),
    estaSemana: abertas.filter((d) => d.vencimento > hoje && d.vencimento <= domingo),
    proximaSemana: abertas.filter((d) => d.vencimento > domingo && d.vencimento <= domingoQueVem),
  };
}
