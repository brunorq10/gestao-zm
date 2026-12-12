// Vendas da seleção, mês a mês (auditoria de 04/12/2026): cartões, tabela
// "Por mês" e exportação usam esta mesma conta, para os totais baterem.
//
// - Vendido: pela data de fechamento (RN-24).
// - Recebido: tudo o que entrou destas vendas — principal + multa/juros, de
//   qualquer forma de pagamento (inclusive entrada à vista), menos estornos
//   (RN-71, RN-72) — pela data do movimento.
// - A receber: saldo em aberto das parcelas destas vendas (a vencer + vencido),
//   pelo vencimento.
// Vários anos (04/12/2026): uma linha por mês de cada ano escolhido. O que cai
// fora deles vai para "antes", "entre" (ano não escolhido no meio) ou
// "depois", e entra no total.
import Decimal from "decimal.js";

type Dinheiro = Decimal | string;
const d = (v: Dinheiro) => new Decimal(v);

export type MovimentoVenda = { data: Date; tipo: "baixa" | "estorno" | "estorno_operadora"; valor: Dinheiro; encargos: Dinheiro };

export type VendaPorMes = {
  fechamento: Date;
  vendido: Dinheiro;
  recebimentos: ReadonlyArray<MovimentoVenda>;
  /** Saldo em aberto de cada parcela (0 se paga). */
  parcelas: ReadonlyArray<{ vencimento: Date; saldo: Dinheiro }>;
};

export type LinhaMes = { quantidade: number; vendido: Decimal; recebido: Decimal; aReceber: Decimal };
export type LinhaMesAno = LinhaMes & { ano: number; mes: number };

const vazia = (): LinhaMes => ({ quantidade: 0, vendido: new Decimal(0), recebido: new Decimal(0), aReceber: new Decimal(0) });

/** Valor que o movimento soma ao recebido (estornos subtraem). */
export function valorRecebido(r: MovimentoVenda): Decimal {
  const bruto = d(r.valor).plus(d(r.encargos));
  return r.tipo === "baixa" ? bruto : bruto.negated();
}

/** Total recebido de uma venda (principal + encargos − estornos). */
export const recebidoDaVenda = (recebimentos: ReadonlyArray<MovimentoVenda>) => recebimentos.reduce((s, r) => s.plus(valorRecebido(r)), new Decimal(0));

export function vendasPorMes(anos: readonly number[], vendas: ReadonlyArray<VendaPorMes>) {
  const meses: LinhaMesAno[] = anos.flatMap((ano) => Array.from({ length: 12 }, (_, i) => ({ ...vazia(), ano, mes: i + 1 })));
  const antes = vazia();
  const entre = vazia();
  const depois = vazia();
  const primeiro = Math.min(...anos);
  const ultimo = Math.max(...anos);
  const linha = (data: Date): LinhaMes => {
    const a = data.getUTCFullYear();
    const k = anos.indexOf(a);
    if (k >= 0) return meses[k * 12 + data.getUTCMonth()]!;
    return a < primeiro ? antes : a > ultimo ? depois : entre;
  };

  for (const v of vendas) {
    const m = linha(v.fechamento);
    m.quantidade += 1;
    m.vendido = m.vendido.plus(d(v.vendido));
    for (const r of v.recebimentos) {
      const x = linha(r.data);
      x.recebido = x.recebido.plus(valorRecebido(r));
    }
    for (const p of v.parcelas) {
      if (d(p.saldo).lte(0)) continue;
      const x = linha(p.vencimento);
      x.aReceber = x.aReceber.plus(d(p.saldo));
    }
  }

  const total = [...meses, antes, entre, depois].reduce(
    (t, m) => ({ quantidade: t.quantidade + m.quantidade, vendido: t.vendido.plus(m.vendido), recebido: t.recebido.plus(m.recebido), aReceber: t.aReceber.plus(m.aReceber) }),
    vazia(),
  );
  return { meses, antes, entre, depois, total };
}
