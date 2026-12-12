// Situação financeira de uma venda (RN-24 a RN-26, RN-66 a RN-70). Função
// pura: recebe as parcelas (com o principal já recebido) e os recebimentos.
import Decimal from "decimal.js";
import { faixaAtraso, situacaoParcela, type FaixaAtraso } from "./parcelas";

type Dinheiro = Decimal | string;

export type ResumoFinanceiro = {
  /** Soma das parcelas (inclui cobranças de estorno, RN-71). */
  devido: Decimal;
  /** Principal já abatido das parcelas. */
  pago: Decimal;
  /** Saldo em aberto (a vencer + vencido). */
  falta: Decimal;
  vencido: Decimal;
  /** Maior atraso entre as parcelas vencidas. */
  diasAtraso: number;
  faixa: FaixaAtraso | null;
  parcelasVencidas: number;
  /** RN-26: líquido que ficou na conta (baixas conferidas menos estornos). */
  liquido: Decimal;
  ultimoPagamento: Date | null;
  proximoVencimento: { data: Date; valor: Decimal } | null;
  situacao: "quitado" | "em_dia" | "em_atraso" | "sem_parcelas";
};

export function resumoFinanceiro(
  e: {
    parcelas: ReadonlyArray<{ valor: Dinheiro; vencimento: Date; recebido: Dinheiro }>;
    recebimentos: ReadonlyArray<{ data: Date; tipo: "baixa" | "estorno" | "estorno_operadora"; liquido: Dinheiro | null; estornada: boolean }>;
  },
  hoje: Date,
): ResumoFinanceiro {
  let devido = new Decimal(0);
  let pago = new Decimal(0);
  let falta = new Decimal(0);
  let vencido = new Decimal(0);
  let diasAtraso = 0;
  let parcelasVencidas = 0;
  let proximo: ResumoFinanceiro["proximoVencimento"] = null;

  for (const p of e.parcelas) {
    const s = situacaoParcela(p, hoje);
    devido = devido.plus(p.valor);
    pago = pago.plus(new Decimal(p.valor).minus(s.saldo));
    falta = falta.plus(s.saldo);
    if (s.estado === "vencida") {
      vencido = vencido.plus(s.saldo);
      parcelasVencidas++;
      diasAtraso = Math.max(diasAtraso, s.diasAtraso);
    } else if (s.estado !== "paga" && (!proximo || p.vencimento < proximo.data)) {
      proximo = { data: p.vencimento, valor: s.saldo };
    }
  }

  let liquido = new Decimal(0);
  let ultimoPagamento: Date | null = null;
  for (const r of e.recebimentos) {
    if (r.liquido !== null) liquido = r.tipo === "baixa" ? liquido.plus(r.liquido) : liquido.minus(r.liquido);
    // Último pagamento = baixa que continua valendo (não estornada).
    if (r.tipo === "baixa" && !r.estornada && (!ultimoPagamento || r.data > ultimoPagamento)) ultimoPagamento = r.data;
  }

  const faixa = faixaAtraso(diasAtraso);
  const situacao = e.parcelas.length === 0 ? "sem_parcelas" : parcelasVencidas > 0 ? "em_atraso" : falta.isZero() ? "quitado" : "em_dia";
  return { devido, pago, falta, vencido, diasAtraso, faixa, parcelasVencidas, liquido, ultimoPagamento, proximoVencimento: proximo, situacao };
}
