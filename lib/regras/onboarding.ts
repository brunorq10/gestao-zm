// Onboarding (RN-36 a RN-44). Função pura: recebe as datas e "hoje" e
// devolve a situação. Todas as datas são dias de calendário.
import { diasCorridosEntre, diasUteisEntre, somarDiasUteis } from "./dias-uteis";

/** RN-36: os quatro itens, nesta ordem. */
export const ITENS_ONBOARDING = ["cadastro_mfit", "anamnese", "fotos", "contrato_assinado"] as const;
export type ItemOnboarding = (typeof ITENS_ONBOARDING)[number];

/** RN-37, RN-43: prazo de entrega em dias úteis, contado dos quatro itens concluídos. */
export const PRAZO_ENTREGA_DIAS_UTEIS = 7;
/** RN-42: onboarding sem conclusão após este número de dias do fechamento vira pendência. */
export const DIAS_PARA_PENDENCIA = 15;

export type DadosOnboarding = {
  fechamento: Date;
  itens: Record<ItemOnboarding, Date | null>;
  /** Entrega do treino inicial (= data do 1º treino do contrato). */
  entrega: Date | null;
};

export type SituacaoOnboarding = {
  pendentes: ItemOnboarding[];
  /** RN-38: primeiro item pendente, na ordem do checklist. */
  itemTravando: ItemOnboarding | null;
  /** RN-38: dias corridos desde o último avanço (ou desde o fechamento). */
  diasParado: number;
  /** RN-37: último item concluído + 7 dias úteis; null enquanto faltar item. */
  prazoEntrega: Date | null;
  /** Dias úteis que faltam até o prazo (0 no dia do prazo); null sem prazo ou após o prazo. */
  diasUteisRestantes: number | null;
  /** RN-44: dias úteis de atraso (da entrega, se houve; senão, de hoje); 0 se no prazo. */
  atrasoDiasUteis: number;
  /**
   * RN-42: onboarding parado — falta item do checklist e passaram mais de 15
   * dias do fechamento. Com os 4 itens concluídos o prazo de 7 dias úteis está
   * correndo (RN-37): não é parado; o atraso, se houver, é o da entrega.
   * (Decisão de 04/12/2026.)
   */
  pendenciaAtiva: boolean;
  concluido: boolean;
};

/** Prazo de entrega a partir das datas dos itens; null se faltar algum. */
export function prazoDeEntrega(itens: Record<ItemOnboarding, Date | null>): Date | null {
  const datas = ITENS_ONBOARDING.map((i) => itens[i]);
  if (datas.some((d) => d === null)) return null;
  const ultimo = new Date(Math.max(...datas.map((d) => d!.getTime())));
  return somarDiasUteis(ultimo, PRAZO_ENTREGA_DIAS_UTEIS);
}

export function situacaoOnboarding(dados: DadosOnboarding, hoje: Date): SituacaoOnboarding {
  const pendentes = ITENS_ONBOARDING.filter((i) => dados.itens[i] === null);
  const concluidas = ITENS_ONBOARDING.map((i) => dados.itens[i]).filter((d): d is Date => d !== null);
  const ultimoAvanco = concluidas.length ? new Date(Math.max(...concluidas.map((d) => d.getTime()))) : dados.fechamento;
  const referencia = dados.entrega ?? hoje;

  const prazoEntrega = prazoDeEntrega(dados.itens);
  const atrasoDiasUteis = prazoEntrega ? diasUteisEntre(prazoEntrega, referencia) : 0;
  const diasUteisRestantes =
    prazoEntrega && !dados.entrega && atrasoDiasUteis === 0 ? diasUteisEntre(hoje, prazoEntrega) : null;

  return {
    pendentes,
    itemTravando: pendentes[0] ?? null,
    diasParado: Math.max(0, diasCorridosEntre(ultimoAvanco, hoje)),
    prazoEntrega,
    diasUteisRestantes,
    atrasoDiasUteis,
    pendenciaAtiva: dados.entrega === null && pendentes.length > 0 && diasCorridosEntre(dados.fechamento, hoje) > DIAS_PARA_PENDENCIA,
    concluido: dados.entrega !== null,
  };
}
