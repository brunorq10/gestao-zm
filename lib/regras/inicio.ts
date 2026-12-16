// Textos e posições da tela Início (16/12/2026). Funções puras sobre dias de
// calendário em texto (yyyy-MM-dd).
import { lerDiaCalendario } from "./dia-calendario";

/** Alcance da linha do tempo das trocas: 6 semanas. */
export const DIAS_LINHA_DO_TEMPO = 42;
/** Até aqui o prazo é "perto" (âmbar). */
export const DIAS_PERTO = 14;

const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const ler = (iso: string) => lerDiaCalendario(iso)!;
const nDias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

/** Dias de `hoje` até `data`; negativo se já passou. */
export function diasAte(dataIso: string, hojeIso: string): number {
  return Math.round((ler(dataIso).getTime() - ler(hojeIso).getTime()) / 86_400_000);
}

/** "seg", "ter"... */
export function semanaCurta(iso: string): string {
  return SEMANA[ler(iso).getUTCDay()]!.slice(0, 3);
}

/** "sexta-feira, 18/12" */
export function diaComSemana(iso: string): string {
  return `${SEMANA[ler(iso).getUTCDay()]}, ${iso.slice(8)}/${iso.slice(5, 7)}`;
}

/** "Quarta-feira, 16 de dezembro" */
export function dataPorExtenso(iso: string): string {
  const d = ler(iso);
  const texto = `${SEMANA[d.getUTCDay()]}, ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
  return texto[0]!.toUpperCase() + texto.slice(1);
}

/** Prazo sempre por extenso: a cor nunca informa sozinha. */
export function textoDoPrazo(dataIso: string, hojeIso: string): string {
  const d = diasAte(dataIso, hojeIso);
  if (d < 0) return `${nDias(-d)} de atraso`;
  return d === 0 ? "Vence hoje" : nDias(d);
}

export type Urgencia = "atrasado" | "perto" | "folga";
export function urgencia(dataIso: string, hojeIso: string): Urgencia {
  const d = diasAte(dataIso, hojeIso);
  return d < 0 ? "atrasado" : d <= DIAS_PERTO ? "perto" : "folga";
}

/** Posição na linha do tempo, de 0 a 100; além de 6 semanas fica no fim. */
export function posicaoNaLinha(dataIso: string, hojeIso: string): number {
  return (Math.min(DIAS_LINHA_DO_TEMPO, Math.max(0, diasAte(dataIso, hojeIso))) / DIAS_LINHA_DO_TEMPO) * 100;
}

export function tituloDoInicio(nome: string, pendentes: number): string {
  if (pendentes === 0) return `Olá, ${nome}. Tudo feito por hoje.`;
  if (pendentes === 1) return `Olá, ${nome}. Falta 1 demanda hoje.`;
  return `Olá, ${nome}. ${pendentes} demandas para hoje.`;
}
