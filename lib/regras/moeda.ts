// Leitura e escrita de valores em reais nos campos de formulário.
// Dinheiro nunca passa por `number` (CLAUDE.md): o texto digitado vira
// Decimal direto, e o banco guarda Decimal(10,2).
import Decimal from "decimal.js";

/** Maior valor que cabe em Decimal(10,2). */
export const VALOR_MAXIMO = new Decimal("99999999.99");

/**
 * Lê um valor digitado no padrão brasileiro e devolve texto normalizado
 * com duas casas ("4800.00"), ou null se não for um valor válido.
 *
 * Aceita: "4800", "4.800", "4.800,00", "4800,5", "R$ 4.800,00".
 * Recusa: negativo, mais de duas casas decimais, separador de milhar
 * fora de posição, texto que não é número, valor acima de VALOR_MAXIMO.
 */
export function lerValorMonetario(texto: string): string | null {
  const limpo = texto.replace(/^\s*R\$\s*/i, "").trim();
  if (limpo === "") return null;

  // Parte inteira: dígitos puros, ou grupos de milhar com ponto.
  const padrao = /^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/;
  const partes = padrao.exec(limpo);
  if (!partes) return null;

  const inteiro = partes[1]!.replaceAll(".", "");
  const centavos = partes[2] ?? "0";
  const valor = new Decimal(`${inteiro}.${centavos}`);
  if (valor.greaterThan(VALOR_MAXIMO)) return null;
  return valor.toFixed(2);
}

/** Valor do banco ("4800" ou "4800.5") no formato de edição: "4.800,00". */
export function valorParaCampo(valor: string): string {
  const [inteiro, centavos] = new Decimal(valor).toFixed(2).split(".") as [string, string];
  return `${inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${centavos}`;
}
