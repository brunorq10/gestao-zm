// Fases de treino (RN-45 a RN-58, seção 18). Funções puras: recebem as
// datas e "hoje" e devolvem a situação. Todas as datas são dias de
// calendário (meia-noite UTC).
import { diasCorridosEntre } from "./dias-uteis";

const DIA_MS = 86_400_000;

/** Semana 7 = as duas últimas semanas da fase: dia 42 numa fase de 8 semanas (RN-50). */
export const DIAS_ANTES_DO_FIM_PARA_SEMANA_7 = 14;

export function somarDias(data: Date, dias: number): Date {
  return new Date(data.getTime() + dias * DIA_MS);
}

/** Soma meses de calendário; dia inexistente cai no último dia do mês (31/01 + 1 mês = 28/02). */
export function somarMeses(data: Date, meses: number): Date {
  const ano = data.getUTCFullYear();
  const mes = data.getUTCMonth() + meses;
  const ultimoDia = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ano, mes, Math.min(data.getUTCDate(), ultimoDia)));
}

/** RN-28: a vigência conta do 1º treino; termina neste dia (1º treino + duração do plano). */
export function fimDaVigencia(primeiroTreino: Date, duracaoMeses: number, diasPausados = 0): Date {
  // RN-84: a pausa médica empurra o fim da vigência pelos dias pausados.
  return somarDias(somarMeses(primeiroTreino, duracaoMeses), diasPausados);
}

export type PrevisaoFase = { numero: number; inicio: Date; fim: Date };

/**
 * Seção 18 e RN-04: previsão original de todas as fases, calculada uma vez
 * na entrega do 1º treino. Uma fase nova a cada intervalo enquanto a
 * vigência estiver aberta; a última termina com a vigência (pode ser curta).
 */
export function previsaoOriginal(primeiroTreino: Date, duracaoMeses: number, intervaloSemanas: number): PrevisaoFase[] {
  const fim = fimDaVigencia(primeiroTreino, duracaoMeses);
  const duracao = intervaloSemanas * 7;
  const fases: PrevisaoFase[] = [];
  for (let inicio = primeiroTreino, numero = 1; inicio < fim; inicio = somarDias(inicio, duracao), numero++) {
    const fimFase = somarDias(inicio, duracao);
    fases.push({ numero, inicio, fim: fimFase < fim ? fimFase : fim });
  }
  return fases;
}

export type EstadoFase = "em_andamento" | "semana_7" | "material_recebido" | "em_montagem" | "atrasada" | "ultima" | "entregue";

export type DadosFase = {
  inicio: Date;
  intervaloSemanas: number;
  fimVigencia: Date;
  fotos: Date | null;
  anamnese: Date | null;
  montagem: Date | null;
  /** Início da fase seguinte (= entrega desta, RN-49); null se a fase está aberta. */
  entrega: Date | null;
  /** RN-84: dias de pausa médica já encerrada durante esta fase; empurram a próxima troca. */
  diasPausados?: number;
};

export type SituacaoFase = {
  estado: EstadoFase;
  /** Dia da fase (0 = dia da entrega que a abriu). */
  dia: number;
  inicioSemana7: Date;
  /** Prevista recalculada para a próxima troca: início + intervalo (RN-47, RN-49). */
  fimPrevisto: Date;
  /** RN-51: dias desde o fim previsto sem entrega (0 = venceu hoje). Na fase entregue, atraso da entrega. */
  diasAtraso: number;
  materialRecebido: boolean;
  /** RN-04, RN-32: a próxima troca cairia no fim da vigência ou depois — não há próxima fase. */
  ultima: boolean;
  vigenciaEncerrada: boolean;
  /** RN-04: fases que ainda serão abertas depois desta, se as trocas ocorrerem no prazo. */
  fasesRestantes: number;
};

export function situacaoFase(f: DadosFase, hoje: Date): SituacaoFase {
  const duracao = f.intervaloSemanas * 7;
  const pausa = f.diasPausados ?? 0;
  const fimPrevisto = somarDias(f.inicio, duracao + pausa);
  const inicioSemana7 = somarDias(fimPrevisto, -DIAS_ANTES_DO_FIM_PARA_SEMANA_7);
  const ultima = fimPrevisto >= f.fimVigencia;
  const materialRecebido = f.fotos !== null && f.anamnese !== null;
  const referencia = f.entrega ?? hoje;
  const diasAtraso = Math.max(0, diasCorridosEntre(fimPrevisto, referencia));

  // Correção de 10/12/2026: troca atrasada só acontece de hoje em diante — a
  // contagem parte de hoje, não da data em que deveria ter acontecido.
  const proximaTroca = !f.entrega && hoje > fimPrevisto ? hoje : fimPrevisto;
  let fasesRestantes = 0;
  for (let i = proximaTroca; i < f.fimVigencia; i = somarDias(i, duracao)) fasesRestantes++;

  let estado: EstadoFase;
  if (f.entrega) estado = "entregue";
  else if (ultima) estado = "ultima"; // RN-32: alerta de renovação, sem alerta de troca
  else if (hoje >= fimPrevisto) estado = "atrasada"; // RN-51
  else if (f.montagem) estado = "em_montagem";
  else if (materialRecebido) estado = "material_recebido"; // RN-53
  else if (hoje >= inicioSemana7) estado = "semana_7"; // RN-50
  else estado = "em_andamento";

  return {
    estado,
    dia: Math.max(0, diasCorridosEntre(f.inicio, hoje) - pausa),
    inicioSemana7,
    fimPrevisto,
    diasAtraso: estado === "atrasada" || estado === "entregue" ? diasAtraso : 0,
    materialRecebido,
    ultima,
    vigenciaEncerrada: hoje >= f.fimVigencia,
    fasesRestantes: f.entrega ? 0 : fasesRestantes,
  };
}

/**
 * Seção 18: distância, em dias, entre a prevista recalculada e a previsão
 * original da mesma troca. Positivo = a aluna está atrás do previsto.
 */
export function desvioDaPrevisao(recalculada: Date, original: Date): number {
  return diasCorridosEntre(original, recalculada);
}

/**
 * RN-52: saldo de avaliações posturais. A análise postural do onboarding
 * conta como a 1ª (decisão de 29/09/2026).
 */
export function saldoAvaliacoes(incluidas: number, feitaNoOnboarding: boolean, registradas: number): number {
  return incluidas - (feitaNoOnboarding && incluidas > 0 ? 1 : 0) - registradas;
}

/**
 * Calendário da tela inicial: as trocas que ainda vão acontecer até o fim da
 * vigência, se cada uma for feita no prazo (RN-04, RN-47). A primeira é a
 * próxima troca da fase aberta; se ela já passou, as seguintes contam de
 * hoje, como se a entrega fosse feita hoje (RN-49). Troca que cairia no fim
 * da vigência ou depois não existe (RN-32).
 */
export function trocasProjetadas(proximaTroca: Date, intervaloSemanas: number, fimVigencia: Date, hoje: Date): Date[] {
  if (proximaTroca >= fimVigencia) return [];
  const duracao = intervaloSemanas * 7;
  const trocas = [proximaTroca];
  for (let i = somarDias(proximaTroca > hoje ? proximaTroca : hoje, duracao); i < fimVigencia; i = somarDias(i, duracao)) trocas.push(i);
  return trocas;
}
