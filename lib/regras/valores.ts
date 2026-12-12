// Os três valores de uma venda (RN-24 a RN-26). Distintos por tipo: o
// TypeScript impede passar um no lugar do outro (CLAUDE.md). Nunca se
// deriva um do outro; o valor pago pela aluna é a soma das partes da
// condição de pagamento (decisão de 28/09/2026).
import Decimal from "decimal.js";

declare const marca: unique symbol;
type Marcado<T, M extends string> = T & { readonly [marca]: M };

/** RN-24: valor do contrato; base da rescisão (RN-76). */
export type ValorVendido = Marcado<Decimal, "ValorVendido">;
/** RN-25: total desembolsado pela aluna, com taxas da condição de pagamento. */
export type ValorPagoAluna = Marcado<Decimal, "ValorPagoAluna">;
/** RN-26: o que entrou na conta após taxas (vem dos lançamentos do Financeiro). */
export type ValorLiquido = Marcado<Decimal, "ValorLiquido">;

type Numerico = Decimal | string;

export const valorVendido = (v: Numerico) => new Decimal(v) as ValorVendido;
export const valorLiquido = (v: Numerico) => new Decimal(v) as ValorLiquido;

/** RN-25: soma das partes da condição de pagamento. */
export function somarValorPagoAluna(partes: ReadonlyArray<{ valor: Numerico }>): ValorPagoAluna {
  return partes.reduce<Decimal>((soma, p) => soma.plus(p.valor), new Decimal(0)) as ValorPagoAluna;
}

/**
 * Quanto a aluna paga a mais (positivo) ou a menos (negativo) que o valor
 * vendido — normalmente taxas/juros repassados (cláusula 8.1). Só para
 * exibição: nenhum dos dois valores é derivado do outro.
 */
export function diferencaPagoVendido(pago: ValorPagoAluna, vendido: ValorVendido): Decimal {
  return pago.minus(vendido);
}

// Os dois relógios do contrato (RN-27 a RN-29), também distintos por tipo.
/** RN-27: governa arrependimento, consumo e rescisão. */
export type DataPrimeiroPagamento = Marcado<Date, "DataPrimeiroPagamento">;
/** RN-28: governa vigência e o ciclo de fases. */
export type DataPrimeiroTreino = Marcado<Date, "DataPrimeiroTreino">;

export const dataPrimeiroPagamento = (d: Date) => d as DataPrimeiroPagamento;
export const dataPrimeiroTreino = (d: Date) => d as DataPrimeiroTreino;
