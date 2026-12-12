// Período de um ou mais anos (pedido de 04/12/2026): nas telas do Financeiro
// (Vendas, Saídas, Fluxo de caixa) dá para escolher vários anos, que se somam.
// Na URL: ?anos=2025,2026 (o antigo ?ano=2026 continua valendo). O mês só
// vale com um ano escolhido.

type Busca = Record<string, string | string[] | undefined>;
const primeiro = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Anos pedidos, dentro de [min, max], sem repetição e em ordem; `padrao` se nada válido. */
export function lerAnos(sp: Busca, min: number, max: number, padrao: number): number[] {
  const texto = primeiro(sp["anos"]) ?? primeiro(sp["ano"]) ?? "";
  const anos = [...new Set(texto.split(",").map((t) => Number(t.trim())))].filter((a) => Number.isInteger(a) && a >= min && a <= max).sort((a, b) => a - b);
  return anos.length ? anos : [padrao];
}

/** Mês pedido (1–12), só quando há um ano; com vários anos, null ("ano todo"). */
export function lerMes(sp: Busca, anos: number[], padrao: number | null = null): number | null {
  if (anos.length !== 1) return null;
  const texto = primeiro(sp["mes"]);
  if (texto === undefined) return padrao;
  const m = Number(texto);
  return Number.isInteger(m) && m >= 1 && m <= 12 ? m : null;
}

/** Valor do parâmetro `anos` para a URL; undefined quando é só o ano padrão. */
export const anosNaUrl = (anos: number[], padrao: number) => (anos.length === 1 && anos[0] === padrao ? undefined : anos.join(","));

/** "2026", "2025–2026" (seguidos) ou "2024, 2026". */
export function rotuloAnos(anos: number[]): string {
  if (anos.length === 1) return String(anos[0]);
  const seguidos = anos.every((a, i) => i === 0 || a === anos[i - 1]! + 1);
  return seguidos ? `${anos[0]}–${anos[anos.length - 1]}` : anos.join(", ");
}

/** Liga ou desliga um ano na seleção (nunca fica vazia). */
export function alternarAno(anos: number[], ano: number): number[] {
  if (anos.includes(ano)) return anos.length === 1 ? anos : anos.filter((a) => a !== ano);
  return [...anos, ano].sort((a, b) => a - b);
}

/** Intervalos de datas dos anos (para o `where` do banco: OR de um por ano). */
export const intervalosDosAnos = (anos: number[]) => anos.map((a) => ({ gte: new Date(Date.UTC(a, 0, 1)), lt: new Date(Date.UTC(a + 1, 0, 1)) }));

/** O dia pertence a algum dos anos? */
export const noPeriodo = (data: Date, anos: number[]) => anos.includes(data.getUTCFullYear());
