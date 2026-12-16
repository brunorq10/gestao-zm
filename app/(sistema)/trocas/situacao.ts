// Situação das fases pronta para exibir (servidor → tela). Mesma leitura na
// ficha do contrato e na fila de trocas.
import { formatarDiaCalendario } from "@/lib/formatacao";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { desvioDaPrevisao, fasesDoPlano, fimDaVigencia, limiteDeFases, saldoAvaliacoes, situacaoFase, somarDias, type EstadoFase, type SituacaoFase } from "@/lib/regras/fases";
import type { ItemFase } from "./acoes";

export type CorFase = "neutro" | "atencao" | "critico" | "positivo";

/**
 * A fase atual é sempre "Ativa" (pedido de 16/12/2026): material e montagem
 * são do treino da PRÓXIMA fase e aparecem só no resumo. Os estados internos
 * (RN-48) continuam os mesmos.
 */
const ROTULO_ESTADO_FASE: Record<EstadoFase, string> = {
  em_andamento: "Ativa",
  semana_7: "Ativa",
  material_recebido: "Ativa",
  em_montagem: "Ativa",
  atrasada: "Ativa · troca atrasada",
  ultima: "Ativa · última fase",
  entregue: "Entregue",
};
/** BRD seção 14: a cor tem significado fixo. */
export const COR_ESTADO_FASE: Record<EstadoFase, CorFase> = {
  em_andamento: "neutro",
  semana_7: "atencao",
  material_recebido: "atencao",
  em_montagem: "atencao",
  atrasada: "critico",
  ultima: "atencao", // renovação próxima (seção 14)
  entregue: "positivo",
};

const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

/** Frase curta da situação da fase. */
export function resumoFase(s: SituacaoFase, entrega: Date | null, fimVigencia: Date): string {
  const troca = formatarDiaCalendario(s.fimPrevisto);
  switch (s.estado) {
    case "entregue":
      return `Entregue em ${formatarDiaCalendario(entrega!)} (${s.diasAtraso > 0 ? `${dias(s.diasAtraso)} de atraso` : "no prazo"})`;
    case "ultima":
      return s.vigenciaEncerrada
        ? `Vigência encerrada em ${formatarDiaCalendario(fimVigencia)} — renovar ou encerrar`
        : `Última fase — renovação (vigência até ${formatarDiaCalendario(fimVigencia)})`;
    case "atrasada":
      return s.diasAtraso === 0 ? `Atrasada — a troca venceu hoje (${troca})` : `Atrasada há ${dias(s.diasAtraso)} (troca era em ${troca})`;
    case "em_andamento":
      return `Dia ${s.dia} da fase · Semana 7 em ${formatarDiaCalendario(s.inicioSemana7)}`;
    case "semana_7":
      return `Semana 7 — troca em ${troca}`;
    case "material_recebido":
      return `Material da troca recebido — troca em ${troca}`;
    case "em_montagem":
      return `Próximo treino em montagem — troca em ${troca}`;
  }
}

type ItemVisao = { item: ItemFase; rotulo: string; data: string | null; dataIso: string | null };

export type FaseVisao = {
  id: number;
  numero: number;
  inicio: string;
  inicioIso: string;
  /** Maior data aceita num registro desta fase (dia anterior à entrega, ou hoje). */
  limiteIso: string;
  estado: EstadoFase;
  rotulo: string;
  cor: CorFase;
  resumo: string;
  aberta: boolean;
  ultima: boolean;
  /** O fim da vigência já passou (renovar ou encerrar). */
  vigenciaEncerrada: boolean;
  materialRecebido: boolean;
  dia: number;
  diasAtraso: number;
  semana7: string;
  semana7Iso: string;
  semana7Atingida: boolean;
  /** Próxima troca recalculada, para ordenar. */
  trocaIso: string;
  trocaPrevista: string;
  entrega: string | null;
  /** Seção 18: previsão original do início desta fase e da próxima troca. */
  originalInicio: string | null;
  originalProximaTroca: string | null;
  /** Prevista recalculada − original, em dias (positivo = atrás do previsto). */
  desvio: number | null;
  itens: ItemVisao[];
  call: string | null;
  observacoes: string | null;
  ajustes: Array<{ id: number; data: string; descricao: string }>;
  avaliacoes: Array<{ id: number; data: string; alemDoSaldo: boolean; justificativa: string | null }>;
};

export type FasesVisao = {
  vigenciaInicio: string;
  vigenciaFim: string;
  fasesPrevistas: number;
  /** RN-04: quantas fases o plano tem, se as trocas ocorrerem no prazo (duração ÷ intervalo). */
  fasesDoPlano: number;
  /** Máximo de fases do contrato (plano + prorrogações de um intervalo inteiro). */
  limiteFases: number;
  fasesRestantes: number;
  avaliacoes: { incluidas: number; onboarding: string | null; registradas: number; saldo: number };
  fases: FaseVisao[]; // mais recente primeiro
  previsao: Array<{ numero: number; original: string; real: string | null; desvio: number | null }>;
};

type Datas = {
  data_primeiro_treino: Date;
  /** RN-84: dias das pausas médicas já encerradas. */
  dias_pausados: number;
  /** Prorrogações manuais válidas (10/12/2026): só estendem o fim da vigência. */
  dias_prorrogados: number;
  /** Início da pausa médica em andamento: o relógio da fase fica parado nele. */
  pausaAberta?: Date | null;
  duracao_meses: number;
  intervalo_troca_semanas: number;
  inclui_dieta: boolean;
  avaliacoes_posturais_incluidas: number;
  onboarding: { fotos_em: Date | null; data_call_entrega: Date | null } | null;
  fases: Array<{
    id: number;
    numero: number;
    data_inicio: Date;
    fotos_em: Date | null;
    anamnese_em: Date | null;
    montagem_em: Date | null;
    dieta_enviada_em: Date | null;
    call_entrega_em: Date | null;
    observacoes: string | null;
    dias_pausados: number;
    ajustes: Array<{ id: number; data: Date; descricao: string }>;
    avaliacoes: Array<{ id: number; data: Date; alem_do_saldo: boolean; justificativa: string | null }>;
  }>;
  previsao_original: Array<{ numero: number; inicio_previsto: Date }>;
};

const ROTULO_ITEM: Record<ItemFase, string> = {
  fotos: "Fotos atualizadas",
  anamnese: "Anamnese da troca",
  montagem: "Montagem iniciada",
  dieta: "Dieta enviada",
};

/** Fases (só as não canceladas) e previsão original (só a vigente) de um contrato ativo. */
export function montarFases(c: Datas, hoje: Date): FasesVisao {
  const fimVigencia = fimDaVigencia(c.data_primeiro_treino, c.duracao_meses, c.dias_pausados + c.dias_prorrogados);
  // Pausa em andamento: o relógio para no início dela (RN-84).
  const agora = c.pausaAberta && c.pausaAberta < hoje ? c.pausaAberta : hoje;
  const limiteFases = limiteDeFases(c.duracao_meses, c.intervalo_troca_semanas, c.dias_prorrogados);
  const original = new Map(c.previsao_original.map((p) => [p.numero, p.inicio_previsto]));
  const porNumero = [...c.fases].sort((a, b) => a.numero - b.numero);

  const lista = porNumero.map((f, i): { visao: FaseVisao; situacao: SituacaoFase } => {
    const entrega = porNumero[i + 1]?.data_inicio ?? null;
    const s = situacaoFase(
      {
        numero: f.numero,
        limiteFases,
        inicio: f.data_inicio,
        intervaloSemanas: c.intervalo_troca_semanas,
        fimVigencia,
        fotos: f.fotos_em,
        anamnese: f.anamnese_em,
        montagem: f.montagem_em,
        entrega,
        diasPausados: f.dias_pausados,
      },
      agora,
    );
    const originalProxima = original.get(f.numero + 1) ?? null;
    // Troca efetiva (entregue) ou prevista recalculada (aberta), contra a original.
    const trocaReal = entrega ?? s.fimPrevisto;
    const itens: ItemFase[] = ["fotos", "anamnese", "montagem", ...(c.inclui_dieta ? (["dieta"] as const) : [])];
    const coluna = { fotos: f.fotos_em, anamnese: f.anamnese_em, montagem: f.montagem_em, dieta: f.dieta_enviada_em };
    const limite = entrega ? somarDias(entrega, -1) : hoje;
    const visao: FaseVisao = {
      id: f.id,
      numero: f.numero,
      inicio: formatarDiaCalendario(f.data_inicio),
      inicioIso: diaCalendarioParaTexto(f.data_inicio),
      limiteIso: diaCalendarioParaTexto(limite < hoje ? limite : hoje),
      estado: s.estado,
      rotulo: s.estado === "ultima" && s.vigenciaEncerrada ? "Vigência encerrada" : ROTULO_ESTADO_FASE[s.estado],
      cor: COR_ESTADO_FASE[s.estado],
      resumo: resumoFase(s, entrega, fimVigencia),
      aberta: entrega === null,
      ultima: s.ultima,
      vigenciaEncerrada: s.vigenciaEncerrada,
      materialRecebido: s.materialRecebido,
      dia: s.dia,
      diasAtraso: s.diasAtraso,
      trocaIso: diaCalendarioParaTexto(s.fimPrevisto),
      semana7: formatarDiaCalendario(s.inicioSemana7),
      semana7Iso: diaCalendarioParaTexto(s.inicioSemana7),
      semana7Atingida: hoje >= s.inicioSemana7,
      trocaPrevista: formatarDiaCalendario(s.fimPrevisto),
      entrega: entrega ? formatarDiaCalendario(entrega) : null,
      originalInicio: original.has(f.numero) ? formatarDiaCalendario(original.get(f.numero)!) : null,
      originalProximaTroca: originalProxima ? formatarDiaCalendario(originalProxima) : null,
      desvio: originalProxima && !s.ultima ? desvioDaPrevisao(trocaReal, originalProxima) : null,
      itens: itens.map((item) => ({
        item,
        rotulo: ROTULO_ITEM[item],
        data: coluna[item] ? formatarDiaCalendario(coluna[item]!) : null,
        dataIso: coluna[item] ? diaCalendarioParaTexto(coluna[item]!) : null,
      })),
      // Fase 1: a call da entrega do treino inicial está no onboarding (RN-41).
      call: f.numero === 1 ? (c.onboarding?.data_call_entrega ? formatarDiaCalendario(c.onboarding.data_call_entrega) : null) : f.call_entrega_em ? formatarDiaCalendario(f.call_entrega_em) : null,
      observacoes: f.observacoes,
      ajustes: f.ajustes.map((a) => ({ id: a.id, data: formatarDiaCalendario(a.data), descricao: a.descricao })),
      avaliacoes: f.avaliacoes.map((a) => ({ id: a.id, data: formatarDiaCalendario(a.data), alemDoSaldo: a.alem_do_saldo, justificativa: a.justificativa })),
    };
    return { visao, situacao: s };
  });

  const ultima = lista.at(-1);
  const registradas = lista.reduce((n, f) => n + f.visao.avaliacoes.length, 0);
  const onboardingPostural = c.avaliacoes_posturais_incluidas > 0 && c.onboarding?.fotos_em ? c.onboarding.fotos_em : null;
  const reais = new Map(porNumero.map((f) => [f.numero, f.data_inicio]));

  return {
    vigenciaInicio: formatarDiaCalendario(c.data_primeiro_treino),
    vigenciaFim: formatarDiaCalendario(fimVigencia),
    fasesPrevistas: (ultima?.visao.numero ?? 0) + (ultima?.situacao.fasesRestantes ?? 0),
    fasesDoPlano: fasesDoPlano(c.duracao_meses, c.intervalo_troca_semanas),
    limiteFases,
    fasesRestantes: ultima?.situacao.fasesRestantes ?? 0,
    avaliacoes: {
      incluidas: c.avaliacoes_posturais_incluidas,
      onboarding: onboardingPostural ? formatarDiaCalendario(onboardingPostural) : null,
      registradas,
      saldo: saldoAvaliacoes(c.avaliacoes_posturais_incluidas, onboardingPostural !== null, registradas),
    },
    fases: lista.map((f) => f.visao).reverse(),
    previsao: [...original.entries()]
      .sort(([a], [b]) => a - b)
      .map(([numero, inicio]) => {
        const real = reais.get(numero) ?? null;
        return { numero, original: formatarDiaCalendario(inicio), real: real ? formatarDiaCalendario(real) : null, desvio: real ? desvioDaPrevisao(real, inicio) : null };
      }),
  };
}
