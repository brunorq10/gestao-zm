// Indicadores de vendas (BRD seção 13: faturamento, ticket médio por plano,
// margem por forma após taxas). Função pura; dinheiro em decimal.js.
import Decimal from "decimal.js";

type Dinheiro = Decimal | string;

export type VendaIndicador = {
  fechamento: Date;
  /** RN-24 */
  vendido: Dinheiro;
  /** Valor padrão do plano, congelado na venda (RN-05). */
  padrao: Dinheiro;
  plano: string;
  /** RN-33: venda que renova um contrato anterior. */
  renovacao: boolean;
  uf: string | null;
  /** Partes do pagamento (RN-25: o pago pela aluna é a soma). */
  partes: ReadonlyArray<{ forma: string; valor: Dinheiro; parcelas: number }>;
};

/** Baixas conferidas das vendas do período, para a taxa por forma (RN-63). */
export type RecebimentoIndicador = { forma: string; bruto: Dinheiro; liquido: Dinheiro; estorno: boolean };

export type Grupo = { nome: string; quantidade: number; valor: Decimal; ticket: Decimal; participacao: number };
export type GrupoForma = Grupo & { mediaParcelas: number; taxaMedia: number | null };

export type Indicadores = {
  quantidade: number;
  vendido: Decimal;
  ticket: Decimal;
  pagoAluna: Decimal;
  /** Pago pela aluna − vendido (taxas e juros da condição, RN-25). */
  acrescimo: Decimal;
  /** Soma de (padrão − vendido) nas vendas abaixo do padrão. */
  desconto: Decimal;
  vendasComDesconto: number;
  novas: number;
  renovacoes: number;
  porPlano: Grupo[];
  porForma: GrupoForma[];
  porUf: Grupo[];
  porMes: Array<{ mes: number; quantidade: number; valor: Decimal }>;
};

const ticket = (valor: Decimal, n: number) => (n === 0 ? new Decimal(0) : valor.dividedBy(n).toDecimalPlaces(2, Decimal.ROUND_HALF_UP));
const porcento = (parte: Decimal, total: Decimal) => (total.isZero() ? 0 : parte.dividedBy(total).times(100).toDecimalPlaces(1).toNumber());

function agrupar(itens: Array<{ chave: string; valor: Decimal }>, total: Decimal): Grupo[] {
  const mapa = new Map<string, { quantidade: number; valor: Decimal }>();
  for (const i of itens) {
    const g = mapa.get(i.chave) ?? { quantidade: 0, valor: new Decimal(0) };
    g.quantidade++;
    g.valor = g.valor.plus(i.valor);
    mapa.set(i.chave, g);
  }
  return [...mapa.entries()]
    .map(([nome, g]) => ({ nome, quantidade: g.quantidade, valor: g.valor, ticket: ticket(g.valor, g.quantidade), participacao: porcento(g.valor, total) }))
    .sort((a, b) => b.valor.comparedTo(a.valor) || a.nome.localeCompare(b.nome, "pt-BR"));
}

export function indicadoresVendas(vendas: ReadonlyArray<VendaIndicador>, recebimentos: ReadonlyArray<RecebimentoIndicador> = []): Indicadores {
  const vendido = vendas.reduce((s, v) => s.plus(v.vendido), new Decimal(0));
  const pagoAluna = vendas.reduce((s, v) => v.partes.reduce((t, p) => t.plus(p.valor), s), new Decimal(0));
  let desconto = new Decimal(0);
  let vendasComDesconto = 0;
  for (const v of vendas) {
    const diferenca = new Decimal(v.padrao).minus(v.vendido);
    if (diferenca.greaterThan(0)) {
      desconto = desconto.plus(diferenca);
      vendasComDesconto++;
    }
  }

  // Forma: cada parte conta como um uso da forma; valor = soma das partes.
  const partes = vendas.flatMap((v) => v.partes);
  const totalPartes = partes.reduce((s, p) => s.plus(p.valor), new Decimal(0));
  const porForma: GrupoForma[] = agrupar(
    partes.map((p) => ({ chave: p.forma, valor: new Decimal(p.valor) })),
    totalPartes,
  ).map((g) => {
    const daForma = partes.filter((p) => p.forma === g.nome);
    const rec = recebimentos.filter((r) => r.forma === g.nome);
    const bruto = rec.reduce((s, r) => (r.estorno ? s.minus(r.bruto) : s.plus(r.bruto)), new Decimal(0));
    const liquido = rec.reduce((s, r) => (r.estorno ? s.minus(r.liquido) : s.plus(r.liquido)), new Decimal(0));
    return {
      ...g,
      mediaParcelas: Math.round((daForma.reduce((s, p) => s + p.parcelas, 0) / daForma.length) * 10) / 10,
      // RN-63: quanto do recebido ficou com a operadora; null sem líquido conferido.
      taxaMedia: bruto.greaterThan(0) ? porcento(bruto.minus(liquido), bruto) : null,
    };
  });

  const porMes = Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, quantidade: 0, valor: new Decimal(0) }));
  for (const v of vendas) {
    const m = porMes[v.fechamento.getUTCMonth()]!;
    m.quantidade++;
    m.valor = m.valor.plus(v.vendido);
  }

  return {
    quantidade: vendas.length,
    vendido,
    ticket: ticket(vendido, vendas.length),
    pagoAluna,
    acrescimo: pagoAluna.minus(vendido),
    desconto,
    vendasComDesconto,
    novas: vendas.filter((v) => !v.renovacao).length,
    renovacoes: vendas.filter((v) => v.renovacao).length,
    porPlano: agrupar(vendas.map((v) => ({ chave: v.plano, valor: new Decimal(v.vendido) })), vendido),
    porForma,
    porUf: agrupar(vendas.map((v) => ({ chave: v.uf ?? "Exterior", valor: new Decimal(v.vendido) })), vendido),
    porMes,
  };
}

/** Variação percentual entre dois valores; null quando não há base. */
export function variacao(atual: Dinheiro | number, anterior: Dinheiro | number): number | null {
  const a = new Decimal(anterior);
  if (a.isZero()) return null;
  return new Decimal(atual).minus(a).dividedBy(a).times(100).toDecimalPlaces(1).toNumber();
}
