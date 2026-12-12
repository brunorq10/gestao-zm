// Padrões de exibição (BRD seção 17): fuso America/Sao_Paulo,
// data dd/MM/yyyy, moeda R$ 1.234,56. O banco guarda instantes em UTC
// (timestamptz); a conversão para o fuso acontece só na exibição.
import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type Decimal from "decimal.js";

export const FUSO = "America/Sao_Paulo";

export function formatarData(data: Date): string {
  return format(new TZDate(data, FUSO), "dd/MM/yyyy", { locale: ptBR });
}

/**
 * Data de calendário (coluna @db.Date: fechamento, primeiro treino...).
 * O Prisma devolve meia-noite UTC; convertida para São Paulo (−3h) ela
 * cairia no dia anterior. Por isso é formatada em UTC, sem fuso.
 */
export function formatarDiaCalendario(data: Date): string {
  const d = String(data.getUTCDate()).padStart(2, "0");
  const m = String(data.getUTCMonth() + 1).padStart(2, "0");
  return `${d}/${m}/${data.getUTCFullYear()}`;
}

/** O dia de hoje em São Paulo, como dia de calendário (meia-noite UTC). */
export function hojeEmSaoPaulo(): Date {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return new Date(`${partes}T00:00:00Z`);
}

export function formatarDataHora(data: Date): string {
  return format(new TZDate(data, FUSO), "dd/MM/yyyy HH:mm", { locale: ptBR });
}

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

// Recebe Decimal, nunca number (CLAUDE.md: dinheiro nunca é number).
// A string passada ao Intl é formatada sem conversão para ponto flutuante.
export function formatarMoeda(valor: Decimal | { toFixed(casas: number): string }): string {
  return moeda.format(valor.toFixed(2) as `${number}`);
}
