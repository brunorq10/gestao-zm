// Situação do lead (RN-15, RN-17; funil de 11/12/2026). Função pura.
import { diasCorridosEntre } from "./dias-uteis";
import { prazoFollowUp, somarDias, type PrazoFollowUp } from "./follow-up";

export type EstadoLeadGravado = "novo" | "call_agendada" | "call_realizada" | "follow_up" | "fechou" | "nao_fechou";
/** O que a tela mostra. "nao_fechou" aparece como "Perdido". */
export type EstadoLeadExibido = EstadoLeadGravado;

/** RN-17: dias sem contato anotado para o lead aberto ir ao follow-up. */
export const DIAS_SEM_RETORNO = 30;

export const ETAPAS_ABERTAS = ["novo", "call_agendada", "call_realizada"] as const;

type Entrada = {
  estado: EstadoLeadGravado;
  dataEntrada: Date;
  ultimoContato: Date | null;
  followupProximo?: Date | null;
};

/**
 * RN-17, revisto em 11/12/2026: o lead em Novo ou Call sem contato anotado
 * por mais de 30 dias (desde o último contato ou a entrada) passa ao
 * follow-up sozinho — calculado, sem rotina automática; o primeiro contato
 * registrado grava a etapa. Agendar ou realizar a call não conta como contato.
 *
 * No follow-up, `proximo` é o próximo contato: o gravado, ou, no follow-up
 * automático, o dia em que o lead passou dos 30 dias.
 */
export function situacaoLead(l: Entrada, hoje: Date) {
  const referencia = l.ultimoContato && l.ultimoContato > l.dataEntrada ? l.ultimoContato : l.dataEntrada;
  const diasSemContato = Math.max(0, diasCorridosEntre(referencia, hoje));
  const naEtapaAberta = (ETAPAS_ABERTAS as readonly string[]).includes(l.estado);
  const automatico = naEtapaAberta && diasSemContato > DIAS_SEM_RETORNO;
  const estado: EstadoLeadExibido = automatico ? "follow_up" : l.estado;
  const proximo = automatico ? somarDias(referencia, DIAS_SEM_RETORNO + 1) : l.estado === "follow_up" ? (l.followupProximo ?? null) : null;
  const prazo: PrazoFollowUp | null = proximo ? prazoFollowUp(proximo, hoje) : null;
  return {
    estado,
    diasSemContato,
    /** Ainda no funil (sem Fechou nem Perdido). */
    aberto: naEtapaAberta || l.estado === "follow_up",
    /** Follow-up calculado por falta de contato, ainda não gravado. */
    followupAutomatico: automatico,
    proximo,
    prazo,
  };
}
