// Dias úteis (RN-43, cláusula 4ª §4º): sem sábados, domingos, feriados
// nacionais e as datas móveis sem expediente.
//
// Feriados nacionais de lei federal (Lei 662/1949, 6.802/1980, 10.607/2002,
// 14.759/2023). Decisão de 30/11/2026 (revê a P-04 de 28/09): Carnaval
// (segunda e terça), Sexta-feira Santa e Corpus Christi também NÃO são dias
// úteis — não são feriados nacionais por lei (ponto facultativo ou feriado
// religioso), mas a consultoria não conta esses dias no prazo.
//
// Datas são dias de calendário: Date à meia-noite UTC (ver dia-calendario.ts).

const FIXOS = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "12-25"];
const CONSCIENCIA_NEGRA = "11-20"; // feriado nacional desde 2024 (Lei 14.759/2023)

const DIA_MS = 24 * 60 * 60 * 1000;

function mesDia(data: Date): string {
  return `${String(data.getUTCMonth() + 1).padStart(2, "0")}-${String(data.getUTCDate()).padStart(2, "0")}`;
}

export function ehFeriadoNacional(data: Date): boolean {
  const md = mesDia(data);
  if (FIXOS.includes(md)) return true;
  return md === CONSCIENCIA_NEGRA && data.getUTCFullYear() >= 2024;
}

/** Domingo de Páscoa do ano (algoritmo de Meeus/Jones/Butcher, calendário gregoriano). */
export function pascoa(ano: number): Date {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}

/** Carnaval (segunda e terça), Sexta-feira Santa e Corpus Christi: datas móveis sem expediente. */
export function ehDataMovelSemExpediente(data: Date): boolean {
  const p = pascoa(data.getUTCFullYear()).getTime();
  const distancia = Math.round((data.getTime() - p) / DIA_MS);
  return distancia === -48 || distancia === -47 || distancia === -2 || distancia === 60;
}

export function ehDiaUtil(data: Date): boolean {
  const semana = data.getUTCDay();
  return semana !== 0 && semana !== 6 && !ehFeriadoNacional(data) && !ehDataMovelSemExpediente(data);
}

function mais(data: Date, dias: number): Date {
  return new Date(data.getTime() + dias * DIA_MS);
}

/**
 * Soma `quantidade` dias úteis a partir de `inicio`, sem contar o próprio
 * dia de início. Ex.: sexta + 1 dia útil = segunda.
 */
export function somarDiasUteis(inicio: Date, quantidade: number): Date {
  let data = inicio;
  let restantes = quantidade;
  while (restantes > 0) {
    data = mais(data, 1);
    if (ehDiaUtil(data)) restantes--;
  }
  return data;
}

/**
 * Dias úteis depois de `de` até `ate` (inclusive `ate`). Zero se `ate` não
 * for posterior a `de`. Ex.: de sexta até segunda = 1.
 */
export function diasUteisEntre(de: Date, ate: Date): number {
  let total = 0;
  for (let data = mais(de, 1); data <= ate; data = mais(data, 1)) {
    if (ehDiaUtil(data)) total++;
  }
  return total;
}

/** Dias corridos de `de` até `ate` (negativo se `ate` vier antes). */
export function diasCorridosEntre(de: Date, ate: Date): number {
  return Math.round((ate.getTime() - de.getTime()) / DIA_MS);
}
