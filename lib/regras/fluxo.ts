// Fluxo de caixa anual (só entradas — decisão de 29/09/2026). Função pura:
// recebe o que aconteceu e o que está previsto, e agrupa mês a mês.
import Decimal from "decimal.js";

type Dinheiro = Decimal | string;
const d = (v: Dinheiro | null | undefined) => new Decimal(v ?? 0);

export type EntradaFluxo = {
  ano: number;
  hoje: Date;
  /** RN-24: valor vendido, pela data de fechamento. */
  vendas: ReadonlyArray<{ fechamento: Date; valor: Dinheiro }>;
  /** Baixas e estornos, pela data do movimento. */
  recebimentos: ReadonlyArray<{ data: Date; tipo: "baixa" | "estorno" | "estorno_operadora"; valor: Dinheiro; encargos: Dinheiro; liquido: Dinheiro | null }>;
  /** Parcelas do ano, pelo vencimento, com o saldo ainda em aberto. */
  parcelas: ReadonlyArray<{ vencimento: Date; valor: Dinheiro; saldo: Dinheiro }>;
};

export type MesFluxo = {
  mes: number; // 1 a 12
  vendido: Decimal;
  /** Tudo o que foi recebido no mês (principal + encargos), menos estornos. */
  recebidoBruto: Decimal;
  /** RN-26/RN-63: o que entrou na conta (baixas já conferidas). */
  liquido: Decimal;
  /** Recebido cujo líquido ainda não foi conferido (entrada quitada na origem). */
  aConferir: Decimal;
  /** Bruto − líquido, só onde o líquido é conhecido. */
  taxas: Decimal;
  /** Soma das parcelas com vencimento no mês. */
  esperado: Decimal;
  /** Saldo das parcelas do mês que ainda vão vencer (hoje ou depois). */
  aReceber: Decimal;
  /** Saldo das parcelas do mês já vencidas e não pagas. */
  vencido: Decimal;
};

const zero = () => new Decimal(0);

export function fluxoAnual(e: EntradaFluxo): { meses: MesFluxo[]; total: Omit<MesFluxo, "mes"> } {
  const meses: MesFluxo[] = Array.from({ length: 12 }, (_, i) => ({
    mes: i + 1,
    vendido: zero(),
    recebidoBruto: zero(),
    liquido: zero(),
    aConferir: zero(),
    taxas: zero(),
    esperado: zero(),
    aReceber: zero(),
    vencido: zero(),
  }));
  const doAno = (data: Date) => (data.getUTCFullYear() === e.ano ? meses[data.getUTCMonth()]! : null);

  for (const v of e.vendas) {
    const m = doAno(v.fechamento);
    if (m) m.vendido = m.vendido.plus(d(v.valor));
  }
  for (const r of e.recebimentos) {
    const m = doAno(r.data);
    if (!m) continue;
    // Estorno (RN-72) e estorno da operadora (RN-71) saem do caixa no dia em que acontecem.
    const sinal = r.tipo === "baixa" ? 1 : -1;
    const bruto = d(r.valor).plus(d(r.encargos)).times(sinal);
    m.recebidoBruto = m.recebidoBruto.plus(bruto);
    if (r.liquido === null) {
      m.aConferir = m.aConferir.plus(bruto);
    } else {
      const liquido = d(r.liquido).times(sinal);
      m.liquido = m.liquido.plus(liquido);
      m.taxas = m.taxas.plus(bruto.minus(liquido));
    }
  }
  for (const p of e.parcelas) {
    const m = doAno(p.vencimento);
    if (!m) continue;
    m.esperado = m.esperado.plus(d(p.valor));
    if (p.vencimento >= e.hoje) m.aReceber = m.aReceber.plus(d(p.saldo));
    else m.vencido = m.vencido.plus(d(p.saldo));
  }

  const chaves = ["vendido", "recebidoBruto", "liquido", "aConferir", "taxas", "esperado", "aReceber", "vencido"] as const;
  const total = Object.fromEntries(chaves.map((k) => [k, meses.reduce((s, m) => s.plus(m[k]), zero())])) as Omit<MesFluxo, "mes">;
  return { meses, total };
}
