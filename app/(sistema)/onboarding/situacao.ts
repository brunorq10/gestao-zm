// Situação do onboarding pronta para exibir (servidor → tela). Mesma
// leitura na fila e na ficha do contrato.
import { formatarDiaCalendario } from "@/lib/formatacao";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { ITENS_ONBOARDING, situacaoOnboarding, type ItemOnboarding } from "@/lib/regras/onboarding";

export const ROTULO_ITEM: Record<ItemOnboarding, string> = {
  cadastro_mfit: "Cadastro no MFIT",
  anamnese: "Anamnese e avaliação física no MFIT",
  fotos: "Fotos enviadas",
  contrato_assinado: "Contrato assinado",
};

/** Nome curto, para a fila (cabe numa coluna). */
export const ROTULO_ITEM_CURTO: Record<ItemOnboarding, string> = {
  cadastro_mfit: "MFIT",
  anamnese: "Anamnese",
  fotos: "Fotos",
  contrato_assinado: "Contrato",
};

type Datas = {
  data_fechamento: Date;
  data_primeiro_treino: Date | null;
  onboarding: {
    cadastro_mfit_em: Date | null;
    anamnese_em: Date | null;
    fotos_em: Date | null;
    contrato_assinado_em: Date | null;
    data_call_entrega: Date | null;
  };
};

export type ItemVisao = { item: ItemOnboarding; rotulo: string; rotuloCurto: string; data: string | null; dataIso: string | null };

export type SituacaoVisao = {
  itens: ItemVisao[];
  pendentes: string[];
  itemTravando: string | null;
  diasParado: number;
  prazo: string | null;
  diasUteisRestantes: number | null;
  atrasoDiasUteis: number;
  pendenciaAtiva: boolean;
  concluido: boolean;
  entrega: string | null;
  call: string | null;
  /** Para ordenar a fila: 0 = mais urgente. */
  prioridade: number;
};

export function montarSituacao(c: Datas, hoje: Date): SituacaoVisao {
  const o = c.onboarding;
  const itens: Record<ItemOnboarding, Date | null> = {
    cadastro_mfit: o.cadastro_mfit_em,
    anamnese: o.anamnese_em,
    fotos: o.fotos_em,
    contrato_assinado: o.contrato_assinado_em,
  };
  const s = situacaoOnboarding({ fechamento: c.data_fechamento, itens, entrega: c.data_primeiro_treino }, hoje);
  // RN-42 e atraso vêm primeiro na fila; depois, quem está parado há mais tempo.
  const prioridade = s.pendenciaAtiva ? 0 : s.atrasoDiasUteis > 0 ? 1 : 2;
  return {
    itens: ITENS_ONBOARDING.map((item) => ({
      item,
      rotulo: ROTULO_ITEM[item],
      rotuloCurto: ROTULO_ITEM_CURTO[item],
      data: itens[item] ? formatarDiaCalendario(itens[item]!) : null,
      dataIso: itens[item] ? diaCalendarioParaTexto(itens[item]!) : null,
    })),
    pendentes: s.pendentes.map((i) => ROTULO_ITEM[i]),
    itemTravando: s.itemTravando ? ROTULO_ITEM[s.itemTravando] : null,
    diasParado: s.diasParado,
    prazo: s.prazoEntrega ? formatarDiaCalendario(s.prazoEntrega) : null,
    diasUteisRestantes: s.diasUteisRestantes,
    atrasoDiasUteis: s.atrasoDiasUteis,
    pendenciaAtiva: s.pendenciaAtiva,
    concluido: s.concluido,
    entrega: c.data_primeiro_treino ? formatarDiaCalendario(c.data_primeiro_treino) : null,
    call: o.data_call_entrega ? formatarDiaCalendario(o.data_call_entrega) : null,
    prioridade,
  };
}

const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;
const diasUteis = (n: number) => `${n} ${n === 1 ? "dia útil" : "dias úteis"}`;

/** Frase curta da situação e sua cor (BRD seção 14). */
export function resumoSituacao(s: SituacaoVisao): { texto: string; cor: "critico" | "atencao" | "neutro" | "positivo" } {
  if (s.concluido) {
    // Sem prazo (checklist incompleto na entrega) não há como falar em "no prazo".
    const sobrePrazo = !s.prazo
      ? " (checklist incompleto)"
      : s.atrasoDiasUteis > 0
        ? ` (${diasUteis(s.atrasoDiasUteis)} de atraso)`
        : " (no prazo)";
    return { texto: `Treino inicial entregue em ${s.entrega}${sobrePrazo}`, cor: "positivo" };
  }
  if (s.itemTravando) {
    return {
      texto: `Aguardando: ${s.itemTravando} — há ${dias(s.diasParado)}`,
      cor: s.pendenciaAtiva ? "critico" : "neutro",
    };
  }
  if (s.atrasoDiasUteis > 0) return { texto: `Entrega atrasada ${diasUteis(s.atrasoDiasUteis)} (prazo ${s.prazo})`, cor: "critico" };
  return {
    texto: `Pronto para entregar — prazo ${s.prazo}${s.diasUteisRestantes === 0 ? " (hoje)" : ` (faltam ${diasUteis(s.diasUteisRestantes ?? 0)})`}`,
    cor: s.pendenciaAtiva ? "critico" : "atencao",
  };
}
