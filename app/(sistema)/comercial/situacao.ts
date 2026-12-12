// Lead pronto para exibir (servidor → tela). Mesma leitura no quadro, nas listas e na ficha.
import { formatarDataHora, formatarDiaCalendario } from "@/lib/formatacao";
import { situacaoLead, type EstadoLeadExibido, type EstadoLeadGravado } from "@/lib/regras/lead";
import { formatarWhatsapp } from "@/lib/regras/whatsapp";

export type CorLead = "neutro" | "atencao" | "positivo" | "inativo" | "critico";
export type Temperatura = "quente" | "morno" | "frio";

export const ROTULO_ETAPA: Record<EstadoLeadExibido, string> = {
  novo: "Novo",
  call_agendada: "Call agendada",
  call_realizada: "Call realizada",
  follow_up: "Follow-up",
  fechou: "Ganho",
  nao_fechou: "Perdido",
};
// BRD seção 14: cor com significado fixo. No follow-up, a cor vem do prazo.
const COR_ETAPA: Record<EstadoLeadExibido, CorLead> = {
  novo: "neutro",
  call_agendada: "atencao",
  call_realizada: "atencao", // falta o resultado
  follow_up: "neutro",
  fechou: "positivo",
  nao_fechou: "inativo",
};
export const ROTULO_TEMPERATURA: Record<Temperatura, string> = { quente: "Quente", morno: "Morno", frio: "Frio" };

const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

type Dados = {
  id: number;
  nome: string;
  whatsapp: string;
  estado: EstadoLeadGravado;
  data_entrada: Date;
  call_agendada_para: Date | null;
  call_realizada_em: Date | null;
  call_temperatura: Temperatura | null;
  followup_proximo: Date | null;
  desfecho_em: Date | null;
  contrato_id: number | null;
  origem: { nome: string };
  motivo_nao_fechamento: { nome: string } | null;
  interacoes: Array<{ data: Date }>;
};

export function montarLead(l: Dados, hoje: Date) {
  const ultimoContato = l.interacoes.reduce<Date | null>((m, i) => (!m || i.data > m ? i.data : m), null);
  const s = situacaoLead({ estado: l.estado, dataEntrada: l.data_entrada, ultimoContato, followupProximo: l.followup_proximo }, hoje);
  let detalhe: string;
  let cor = COR_ETAPA[s.estado];
  switch (s.estado) {
    case "call_agendada":
      detalhe = `Call em ${formatarDataHora(l.call_agendada_para!)}`;
      break;
    case "call_realizada":
      detalhe = `Call em ${formatarDiaCalendario(l.call_realizada_em!)} · falta o resultado`;
      break;
    case "follow_up": {
      const p = s.prazo!;
      cor = p.prazo === "atrasado" ? "critico" : p.prazo === "hoje" ? "atencao" : "neutro";
      const quando = p.prazo === "atrasado" ? `atrasado há ${dias(p.dias)}` : p.prazo === "hoje" ? "vence hoje" : `em ${formatarDiaCalendario(s.proximo!)}`;
      detalhe = s.followupAutomatico ? `Sem contato há ${dias(s.diasSemContato)} · contato ${quando}` : `Próximo contato ${quando}`;
      break;
    }
    case "fechou":
      detalhe = `Ganho em ${formatarDiaCalendario(l.desfecho_em!)}`;
      break;
    case "nao_fechou":
      detalhe = `${l.motivo_nao_fechamento?.nome ?? "Perdido"} · em ${formatarDiaCalendario(l.desfecho_em!)}`;
      break;
    default:
      detalhe = ultimoContato ? `Último contato há ${dias(s.diasSemContato)}` : `Entrou em ${formatarDiaCalendario(l.data_entrada)}`;
  }
  return {
    id: l.id,
    nome: l.nome,
    whatsapp: formatarWhatsapp(l.whatsapp),
    origem: l.origem.nome,
    etapa: s.estado,
    rotulo: ROTULO_ETAPA[s.estado],
    cor,
    detalhe,
    aberto: s.aberto,
    diasSemContato: s.diasSemContato,
    followupAutomatico: s.followupAutomatico,
    prazo: s.prazo,
    proximo: s.proximo ? formatarDiaCalendario(s.proximo) : null,
    proximoIso: s.proximo?.toISOString().slice(0, 10) ?? null,
    temperatura: l.call_temperatura,
    motivo: l.motivo_nao_fechamento?.nome ?? null,
    entrada: formatarDiaCalendario(l.data_entrada),
    ultimoContato: ultimoContato ? formatarDiaCalendario(ultimoContato) : null,
    call: l.call_realizada_em
      ? { texto: formatarDiaCalendario(l.call_realizada_em), realizada: true }
      : l.call_agendada_para
        ? { texto: formatarDataHora(l.call_agendada_para), realizada: false }
        : null,
    desfecho: l.desfecho_em ? formatarDiaCalendario(l.desfecho_em) : null,
    desfechoIso: l.desfecho_em?.toISOString().slice(0, 10) ?? null,
    entradaIso: l.data_entrada.toISOString().slice(0, 10),
    callIso: l.call_agendada_para?.toISOString() ?? null,
    callRealizadaIso: l.call_realizada_em?.toISOString().slice(0, 10) ?? null,
    contratoId: l.contrato_id,
  };
}

export type LeadVisao = ReturnType<typeof montarLead>;
