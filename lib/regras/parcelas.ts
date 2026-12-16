// Parcelas e inadimplência (RN-59 a RN-70). Funções puras: dinheiro em
// decimal.js (nunca number), datas como dias de calendário.
import Decimal from "decimal.js";
import { diasCorridosEntre } from "./dias-uteis";
import { somarDias, somarMeses } from "./fases";

type Numerico = Decimal | string | number;

export type ParcelaGerada = { numero: number; total: number; vencimento: Date; valor: Decimal };

/**
 * RN-60: quitação na origem gera uma entrada única, pelo valor total (no
 * cartão parcelado a operadora repassa o integral). RN-61/RN-62: recebível
 * mensal gera uma parcela por mês, no mesmo dia do 1º vencimento (dia
 * inexistente cai no último dia do mês). Centavos que sobram da divisão vão
 * para a última parcela (decisão de 29/09/2026).
 */
export function gerarParcelas(parte: { valor: Numerico; quantidade: number; primeiroVencimento: Date; quitacaoNaOrigem: boolean }): ParcelaGerada[] {
  const total = new Decimal(parte.valor);
  if (parte.quitacaoNaOrigem || parte.quantidade <= 1) {
    return [{ numero: 1, total: 1, vencimento: parte.primeiroVencimento, valor: total }];
  }
  const n = parte.quantidade;
  const base = total.dividedBy(n).toDecimalPlaces(2, Decimal.ROUND_DOWN);
  return Array.from({ length: n }, (_, i) => ({
    numero: i + 1,
    total: n,
    vencimento: somarMeses(parte.primeiroVencimento, i),
    valor: i === n - 1 ? total.minus(base.times(n - 1)) : base,
  }));
}

/** Na venda, o valor digitado é o de cada parcela ou o total da parte (16/12/2026). */
export type ValorInformado = "parcela" | "total";

/** Total da parte a partir do valor da parcela: 12 × 280,00 = 3.360,00. */
export function totalDasParcelas(valorParcela: Numerico, quantidade: number): string {
  return new Decimal(valorParcela).times(quantidade).toFixed(2);
}

/**
 * Parte já gravada, para edição: mostra o valor da parcela quando o total
 * divide exato; senão o total, para não mudar centavos sem querer.
 */
export function valorParaEdicao(total: Numerico, quantidade: number): { valor: string; valor_informado: ValorInformado } {
  const parcela = new Decimal(total).dividedBy(quantidade);
  return quantidade > 1 && parcela.decimalPlaces() <= 2
    ? { valor: parcela.toFixed(2), valor_informado: "parcela" }
    : { valor: new Decimal(total).toFixed(2), valor_informado: "total" };
}

/** Dias antes do vencimento em que a parcela aparece como "vencendo" (seção 14; decisão de 29/09/2026). */
export const DIAS_VENCENDO = 7;

export type FaixaAtraso = "em_atraso" | "suspensao" | "judicial";
export type EstadoParcela = "paga" | "a_vencer" | "vencendo" | "vencida";

export type SituacaoParcela = {
  estado: EstadoParcela;
  saldo: Decimal;
  /** Houve pagamento, mas ainda há saldo (RN-66). */
  parcial: boolean;
  diasAtraso: number;
  faixa: FaixaAtraso | null;
};

/** RN-67 a RN-70: marcos das cláusulas 8.3, 8.4, 13.3 e 13.4. */
export function faixaAtraso(dias: number): FaixaAtraso | null {
  if (dias <= 0) return null;
  if (dias <= 10) return "em_atraso";
  if (dias <= 45) return "suspensao";
  return "judicial";
}

/** `recebido` = principal abatido pelas baixas menos os estornos (RN-66, RN-72). */
export function situacaoParcela(p: { valor: Numerico; vencimento: Date; recebido: Numerico }, hoje: Date): SituacaoParcela {
  const saldo = Decimal.max(0, new Decimal(p.valor).minus(p.recebido));
  const parcial = saldo.greaterThan(0) && new Decimal(p.recebido).greaterThan(0);
  if (saldo.isZero()) return { estado: "paga", saldo, parcial: false, diasAtraso: 0, faixa: null };
  const dias = diasCorridosEntre(p.vencimento, hoje);
  if (dias > 0) return { estado: "vencida", saldo, parcial, diasAtraso: dias, faixa: faixaAtraso(dias) };
  const estado = p.vencimento <= somarDias(hoje, DIAS_VENCENDO) ? "vencendo" : "a_vencer";
  return { estado, saldo, parcial, diasAtraso: 0, faixa: null };
}

/**
 * RN-67: multa de 2% + juros de 1% ao mês pro rata die, sobre o saldo em
 * aberto. O sistema só sugere; cobrar é decisão registrada na baixa.
 */
export function encargosSugeridos(saldo: Numerico, diasAtraso: number): { multa: Decimal; juros: Decimal; total: Decimal } {
  if (diasAtraso <= 0) return { multa: new Decimal(0), juros: new Decimal(0), total: new Decimal(0) };
  const base = new Decimal(saldo);
  const multa = base.times("0.02").toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const juros = base.times("0.01").times(diasAtraso).dividedBy(30).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return { multa, juros, total: multa.plus(juros) };
}
