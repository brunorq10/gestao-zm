// Exportação em CSV para abrir no Excel em português (pedido de 30/11/2026).
// Funções puras. Padrão do Excel pt-BR: separador ";", UTF-8 com BOM (sem
// ele os acentos saem trocados), linhas com CRLF, dinheiro com vírgula
// decimal e sem "R$" nem separador de milhar — assim a coluna soma.
import Decimal from "decimal.js";

export const SEPARADOR = ";";
export const BOM = "﻿";
const FIM_DE_LINHA = "\r\n";

export type CelulaCsv = string | number | null | undefined;

/** Uma célula: entre aspas quando tem separador, aspas, quebra de linha ou espaço nas pontas. */
export function escapar(valor: CelulaCsv): string {
  if (valor === null || valor === undefined) return "";
  const texto = String(valor);
  if (/[";\r\n]/.test(texto) || texto !== texto.trim()) return `"${texto.replaceAll('"', '""')}"`;
  return texto;
}

export function linhaCsv(celulas: ReadonlyArray<CelulaCsv>): string {
  return celulas.map(escapar).join(SEPARADOR);
}

/** Documento completo: BOM, cabeçalho e linhas, cada uma terminada em CRLF. */
export function documentoCsv(cabecalho: ReadonlyArray<string>, linhas: ReadonlyArray<ReadonlyArray<CelulaCsv>>): string {
  return BOM + [cabecalho, ...linhas].map((l) => linhaCsv(l) + FIM_DE_LINHA).join("");
}

/** Dinheiro no formato que o Excel pt-BR lê como número: "1234,56". Nunca passa por `number`. */
export function dinheiroCsv(valor: Decimal | string | { toFixed(casas: number): string }): string {
  const d = typeof valor === "string" ? new Decimal(valor) : new Decimal(valor.toFixed(2));
  return d.toFixed(2, Decimal.ROUND_HALF_UP).replace(".", ",");
}
