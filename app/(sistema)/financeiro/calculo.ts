// Somas dos recebimentos de uma parcela (RN-63, RN-66, RN-71, RN-72).
// Só recebimentos não cancelados entram aqui.
import Decimal from "decimal.js";

type Rec = { tipo: "baixa" | "estorno" | "estorno_operadora"; valor: { toFixed(c: number): string } };
type RecLiquido = Rec & { valor_liquido: { toFixed(c: number): string } | null };

/**
 * Principal abatido da parcela: baixas menos estornos de correção (RN-72).
 * O estorno da operadora (RN-71) não reabre a parcela: a dívida passa para
 * a cobrança de estorno.
 */
export function recebidoDaParcela(recebimentos: ReadonlyArray<Rec>): Decimal {
  return recebimentos.reduce((soma, r) => {
    if (r.tipo === "baixa") return soma.plus(r.valor.toFixed(2));
    if (r.tipo === "estorno") return soma.minus(r.valor.toFixed(2));
    return soma;
  }, new Decimal(0));
}

/** RN-26: líquido que ficou na conta — baixas menos qualquer estorno. Baixa a conferir não soma. */
export function liquidoRecebido(recebimentos: ReadonlyArray<RecLiquido>): Decimal {
  return recebimentos.reduce((soma, r) => {
    if (!r.valor_liquido) return soma;
    const v = new Decimal(r.valor_liquido.toFixed(2));
    return r.tipo === "baixa" ? soma.plus(v) : soma.minus(v);
  }, new Decimal(0));
}
