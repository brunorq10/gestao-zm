// Painel de negócio (BRD seção 13): renovação, conversão, onboarding,
// movimento da carteira e motivos de saída. Funções puras: recebem os
// registros e o período ([início, fim), dias de calendário) e devolvem contagens.
import type { EstadoLeadGravado } from "./lead";
import { diasCorridosEntre } from "./dias-uteis";

export type Periodo = { inicio: Date; fim: Date };

export type ContratoNegocio = {
  id: number;
  alunaId: number;
  plano: string;
  fechamento: Date;
  primeiroTreino: Date | null;
  /** RN-33: renovação aponta o contrato anterior. */
  anteriorId: number | null;
  /** Saída registrada: encerramento (fim da vigência) ou rescisão, com o motivo (RN-34). */
  saida: { tipo: "encerrado" | "rescindido"; data: Date; motivo: string | null } | null;
  /** Tem renovação viva: o encerramento foi a passagem para o contrato novo. */
  renovado: boolean;
  /** Datas do checklist (RN-36); null em renovação, que não passa pelo onboarding. */
  onboarding: { mfit: Date | null; anamnese: Date | null; fotos: Date | null; assinado: Date | null } | null;
};

/** RN-85: marcação de abandono (a volta, se houver, em `fim`). */
export type AbandonoNegocio = { contratoId: number; alunaId: number; inicio: Date; fim: Date | null };

export type LeadNegocio = {
  origem: string;
  entrada: Date;
  callRealizada: Date | null;
  estado: EstadoLeadGravado;
  /** Objeções marcadas na call (11/12/2026). */
  objecoes?: ReadonlyArray<string>;
};

const noPeriodo = (d: Date, p: Periodo) => d >= p.inicio && d < p.fim;
const taxa = (sim: number, nao: number) => (sim + nao === 0 ? null : (sim / (sim + nao)) * 100);
const media = (l: number[]) => (l.length === 0 ? null : l.reduce((s, n) => s + n, 0) / l.length);

// ---------------------------------------------------------------------------
// Taxa de renovação (RN-33), pelo registro no período (decisão de 30/09/2026):
// entre as renovações e os encerramentos sem renovação registrados no
// período, quantos foram renovação. Rescisão não entra: é saída antes do fim.

export type LinhaRenovacao = { plano: string; renovados: number; naoRenovados: number; taxa: number | null };

export function taxaRenovacao(contratos: ReadonlyArray<ContratoNegocio>, p: Periodo): { geral: LinhaRenovacao; porPlano: LinhaRenovacao[] } {
  const porId = new Map(contratos.map((c) => [c.id, c]));
  const grupos = new Map<string, { renovados: number; naoRenovados: number }>();
  const somar = (plano: string, campo: "renovados" | "naoRenovados") => {
    const g = grupos.get(plano) ?? { renovados: 0, naoRenovados: 0 };
    g[campo]++;
    grupos.set(plano, g);
  };
  for (const c of contratos) {
    // A renovação conta no plano do contrato que foi renovado.
    if (c.anteriorId !== null && noPeriodo(c.fechamento, p)) somar(porId.get(c.anteriorId)?.plano ?? c.plano, "renovados");
    if (c.saida?.tipo === "encerrado" && !c.renovado && noPeriodo(c.saida.data, p)) somar(c.plano, "naoRenovados");
  }
  const porPlano = [...grupos.entries()]
    .map(([plano, g]) => ({ plano, ...g, taxa: taxa(g.renovados, g.naoRenovados) }))
    .sort((a, b) => b.renovados + b.naoRenovados - (a.renovados + a.naoRenovados) || a.plano.localeCompare(b.plano, "pt-BR"));
  const renovados = porPlano.reduce((s, g) => s + g.renovados, 0);
  const naoRenovados = porPlano.reduce((s, g) => s + g.naoRenovados, 0);
  return { geral: { plano: "Todos", renovados, naoRenovados, taxa: taxa(renovados, naoRenovados) }, porPlano };
}

// ---------------------------------------------------------------------------
// Conversão (RN-14 a RN-18). A taxa conta só os leads com desfecho (Ganho
// ou Perdido); os ainda no funil, inclusive no follow-up, aparecem à parte.

export type LinhaConversao = { nome: string; leads: number; fecharam: number; naoFecharam: number; emAberto: number; taxa: number | null };

function conversao(nome: string, leads: ReadonlyArray<LeadNegocio>): LinhaConversao {
  const fecharam = leads.filter((l) => l.estado === "fechou").length;
  const naoFecharam = leads.filter((l) => l.estado === "nao_fechou").length;
  return { nome, leads: leads.length, fecharam, naoFecharam, emAberto: leads.length - fecharam - naoFecharam, taxa: taxa(fecharam, naoFecharam) };
}

/** Leads cuja call foi realizada no período: quantos fecharam. */
export function conversaoDaCall(leads: ReadonlyArray<LeadNegocio>, p: Periodo): LinhaConversao {
  return conversao("Call realizada", leads.filter((l) => l.callRealizada !== null && noPeriodo(l.callRealizada, p)));
}

export type LinhaObjecao = { objecao: string; quantidade: number; participacao: number; fecharam: number };

/**
 * Objeções (11/12/2026): nas calls realizadas no período, quantas vezes cada
 * objeção apareceu, a parte das calls com ela e quantos desses leads fecharam.
 */
export function objecoesDaCall(leads: ReadonlyArray<LeadNegocio>, p: Periodo): { calls: number; linhas: LinhaObjecao[] } {
  const comCall = leads.filter((l) => l.callRealizada !== null && noPeriodo(l.callRealizada, p));
  const grupos = new Map<string, { quantidade: number; fecharam: number }>();
  for (const l of comCall) {
    for (const o of l.objecoes ?? []) {
      const g = grupos.get(o) ?? { quantidade: 0, fecharam: 0 };
      g.quantidade++;
      if (l.estado === "fechou") g.fecharam++;
      grupos.set(o, g);
    }
  }
  const linhas = [...grupos.entries()]
    .map(([objecao, g]) => ({ objecao, quantidade: g.quantidade, fecharam: g.fecharam, participacao: (g.quantidade / comCall.length) * 100 }))
    .sort((a, b) => b.quantidade - a.quantidade || a.objecao.localeCompare(b.objecao, "pt-BR"));
  return { calls: comCall.length, linhas };
}

/** RN-11: leads que entraram no período, por origem. */
export function conversaoPorOrigem(leads: ReadonlyArray<LeadNegocio>, p: Periodo): LinhaConversao[] {
  const grupos = new Map<string, LeadNegocio[]>();
  for (const l of leads) if (noPeriodo(l.entrada, p)) grupos.set(l.origem, [...(grupos.get(l.origem) ?? []), l]);
  return [...grupos.entries()].map(([origem, l]) => conversao(origem, l)).sort((a, b) => b.leads - a.leads || a.nome.localeCompare(b.nome, "pt-BR"));
}

// ---------------------------------------------------------------------------
// Tempo de onboarding (RN-38, RN-42): do fechamento ao 1º treino, nas vendas
// novas cujo treino inicial foi entregue no período. "Onde trava": média de
// dias do fechamento até cada item do checklist.

export type TempoOnboarding = {
  concluidos: number;
  mediaDias: number | null;
  maiorDias: number | null;
  itens: Array<{ item: "mfit" | "anamnese" | "fotos" | "assinado"; mediaDias: number | null }>;
};

export function tempoOnboarding(contratos: ReadonlyArray<ContratoNegocio>, p: Periodo): TempoOnboarding {
  const lista = contratos.filter((c) => c.anteriorId === null && c.primeiroTreino !== null && noPeriodo(c.primeiroTreino, p));
  const dias = lista.map((c) => diasCorridosEntre(c.fechamento, c.primeiroTreino!));
  const itens = (["mfit", "anamnese", "fotos", "assinado"] as const).map((item) => ({
    item,
    mediaDias: media(lista.flatMap((c) => (c.onboarding?.[item] ? [diasCorridosEntre(c.fechamento, c.onboarding[item]!)] : []))),
  }));
  return { concluidos: lista.length, mediaDias: media(dias), maiorDias: dias.length ? Math.max(...dias) : null, itens };
}

// ---------------------------------------------------------------------------
// Movimento da carteira por mês. Carteira = contrato em andamento no fim do
// mês (onboarding, ativo, pausado ou suspenso), por aluna. Perdidas (decisão
// de 30/09/2026): encerradas sem renovar, rescindidas e abandonos marcados.

export type Movimento = { novas: number; perdidas: number; encerradas: number; rescindidas: number; abandonos: number; carteira: number };

export function movimentoDoPeriodo(contratos: ReadonlyArray<ContratoNegocio>, abandonos: ReadonlyArray<AbandonoNegocio>, p: Periodo): Movimento {
  const alunas = (l: ReadonlyArray<{ alunaId: number }>) => new Set(l.map((x) => x.alunaId));
  const novas = alunas(contratos.filter((c) => c.anteriorId === null && noPeriodo(c.fechamento, p)));
  const encerradas = alunas(contratos.filter((c) => c.saida?.tipo === "encerrado" && !c.renovado && noPeriodo(c.saida.data, p)));
  const rescindidas = alunas(contratos.filter((c) => c.saida?.tipo === "rescindido" && noPeriodo(c.saida.data, p)));
  const abandonadas = alunas(abandonos.filter((a) => noPeriodo(a.inicio, p)));
  const perdidas = new Set([...encerradas, ...rescindidas, ...abandonadas]);

  // Na carteira no fim do período: já vendido, sem saída e sem abandono aberto.
  const emAbandono = new Set(abandonos.filter((a) => a.inicio < p.fim && (a.fim === null || a.fim >= p.fim)).map((a) => a.contratoId));
  const carteira = alunas(contratos.filter((c) => c.fechamento < p.fim && (c.saida === null || c.saida.data >= p.fim) && !emAbandono.has(c.id)));

  return { novas: novas.size, perdidas: perdidas.size, encerradas: encerradas.size, rescindidas: rescindidas.size, abandonos: abandonadas.size, carteira: carteira.size };
}

// ---------------------------------------------------------------------------
// Motivos de saída agrupados (RN-08, RN-34). O encerramento que virou
// renovação não é saída. Abandono marcado (RN-85) entra como grupo próprio.

export const ROTULO_ABANDONO_MARCADO = "Abandono (marcação)";

export function motivosDeSaida(contratos: ReadonlyArray<ContratoNegocio>, abandonos: ReadonlyArray<AbandonoNegocio>, p: Periodo) {
  const grupos = new Map<string, number>();
  for (const c of contratos) {
    if (!c.saida || c.renovado || !noPeriodo(c.saida.data, p)) continue;
    const nome = c.saida.motivo ?? "Sem motivo";
    grupos.set(nome, (grupos.get(nome) ?? 0) + 1);
  }
  const marcados = abandonos.filter((a) => noPeriodo(a.inicio, p)).length;
  if (marcados) grupos.set(ROTULO_ABANDONO_MARCADO, marcados);
  const total = [...grupos.values()].reduce((s, n) => s + n, 0);
  return [...grupos.entries()]
    .map(([motivo, quantidade]) => ({ motivo, quantidade, participacao: (quantidade / total) * 100 }))
    .sort((a, b) => b.quantidade - a.quantidade || a.motivo.localeCompare(b.motivo, "pt-BR"));
}
