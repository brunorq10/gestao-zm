import "server-only";

// Demandas da tela inicial: uma leitura só, usada pelas duas abas
// (Pendências e Calendário). Mesmas contas das telas de cada módulo; nada
// aqui grava. Cada demanda tem uma data prevista; as que "vencem" continuam a
// fazer depois da data enquanto não forem resolvidas.
import { pode, type Permissao } from "@/lib/auth/permissoes";
import type { UsuarioAtual } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarDataHora, formatarDiaCalendario, formatarMoeda } from "@/lib/formatacao";
import { diaCalendarioParaTexto, lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { diaComSemana } from "@/lib/regras/inicio";
import { antecedenciaSemana7, fimDaVigencia, previsaoOriginal, somarDias, trocasProjetadas } from "@/lib/regras/fases";
import { DIAS_VENCENDO } from "@/lib/regras/parcelas";
import { alertasDeSaidas } from "@/lib/regras/despesas";
import { situacaoVigencia } from "@/lib/regras/vigencia";
import Decimal from "decimal.js";
import { montarLead } from "../comercial/situacao";
import { garantirLancamentosFixos } from "../financeiro/saidas/gerar";
import { INCLUSAO_PARCELA, montarParcela } from "../financeiro/situacao";
import { montarSituacao, resumoSituacao } from "../onboarding/situacao";
import { montarFases } from "../trocas/situacao";

export type Cor = "critico" | "atencao" | "neutro";
export type TemaId = "trocas" | "contratos" | "onboarding" | "financeiro" | "saidas" | "comercial";
export type Item = { chave: string | number; nome: string; detalhe: string; href: string };
export type Quadro = { id: string; titulo: string; /** Só informação (ex.: data final), nunca explicação do quadro. */ pergunta?: string; cor: Cor; itens: Item[]; href: string; vazio: string; valor?: string; /** Número principal no lugar da quantidade de itens (ex.: total em reais). */ numero?: string };
export type Evento = {
  chave: string;
  tema: TemaId;
  data: string; // yyyy-MM-dd
  tipo: string; // "Troca prevista", "Parcela", ...
  nome: string;
  detalhe: string;
  href: string;
  /** Continua a fazer depois da data enquanto não for resolvida (ex.: parcela vencida). */
  vence: boolean;
  /** Já aconteceu (troca entregue, parcela paga): aparece no calendário, não é a fazer. */
  feito?: boolean;
  /** Só informa (ex.: contrato suspenso, troca bloqueada): nunca é "a fazer". */
  informativo?: boolean;
  /** Como a demanda aparece em "Fazer hoje" e "Próximos dias". Sem ela, fica só no Calendário. */
  acao?: { titulo: string; botao: string; futuro: string; complemento?: string; href?: string };
};
/** Uma coluna da faixa de resumo do Início. */
export type ResumoArea = { id: "trocas" | "financeiro" | "onboarding" | "comercial"; titulo: string; href: string; numero: number; descricao: string; detalhe: string; cor: Cor; /** O detalhe fala de atraso; o número, do total. */ detalheCritico?: boolean };
export type LinhaTroca = { chave: number; nome: string; situacao: string; dataIso: string; href: string };
/** Um filtro do bloco Trocas de treino do Início. */
export type FiltroTroca = { id: string; rotulo: string; coluna: string; href: string; vazio: string; linhas: LinhaTroca[] };
export type Demandas = { temas: Tema[]; eventos: Evento[]; resumo: ResumoArea[]; filtrosTroca: FiltroTroca[] };
export type Tema = { id: TemaId; titulo: string; href: string; quadros: Quadro[] };

export const ROTULO_TEMA: Record<TemaId, string> = {
  trocas: "Trocas de treino",
  contratos: "Contratos",
  onboarding: "Onboarding",
  financeiro: "Financeiro",
  saidas: "Saídas a pagar",
  comercial: "Comercial",
};
export const ORDEM_TEMAS: TemaId[] = ["trocas", "contratos", "onboarding", "financeiro", "saidas", "comercial"];

/** Preparo do próximo treino, enquanto a troca não chega (RN-48). */
const MATERIAL: Partial<Record<string, string>> = { material_recebido: "Material recebido", em_montagem: "Próximo treino em montagem" };

const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;
const iso = (d: Date) => diaCalendarioParaTexto(d);
/** Dia (calendário de São Paulo) de um instante, para a call agendada. */
const diaEmSaoPaulo = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

/** "A fazer hoje": cai hoje, ou já passou e continua em aberto. */
export function aFazerHoje(e: Evento, hojeIso: string) {
  return !e.feito && !e.informativo && (e.data === hojeIso || (e.vence && e.data < hojeIso));
}

export async function carregarDemandas(usuario: UsuarioAtual, hoje: Date): Promise<Demandas> {
  const ve = (p: Permissao) => pode(usuario.perfil, p);
  const hojeIso = iso(hoje);
  const inicioMes = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1));
  const inicioProximoMes = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() + 1, 1));
  const em30Iso = iso(somarDias(hoje, 29));

  const [contratosFases, contratosOnboarding, parcelas, leads, vendasDoMes, recebimentosDoMes] = await Promise.all([
    ve("gerir_fases")
      ? db.contrato.findMany({
          where: { cancelado_em: null, estado: { in: ["ativo", "suspenso_inadimplencia", "pausado"] }, data_primeiro_treino: { not: null }, aluna: { cancelado_em: null } },
          select: {
            id: true,
            estado: true,
            data_primeiro_treino: true,
            duracao_meses: true,
            intervalo_troca_semanas: true,
            inclui_dieta: true,
            avaliacoes_posturais_incluidas: true,
            dias_pausados: true,
            dias_prorrogados: true,
            aluna: { select: { nome: true } },
            onboarding: { select: { fotos_em: true, data_call_entrega: true } },
            fases: { where: { cancelado_em: null } },
            pausas: { where: { retorno: null, cancelado_em: null }, select: { inicio: true, previsao_retorno: true } },
          },
        })
      : [],
    ve("gerir_onboarding")
      ? db.contrato.findMany({
          where: { cancelado_em: null, aluna: { cancelado_em: null }, OR: [{ estado: "em_onboarding" }, { estado: "suspenso_inadimplencia", data_primeiro_treino: null }] },
          select: { id: true, data_fechamento: true, data_primeiro_treino: true, duracao_meses: true, intervalo_troca_semanas: true, aluna: { select: { nome: true } }, onboarding: true },
        })
      : [],
    ve("gerir_financeiro")
      ? db.parcela.findMany({ where: { cancelado_em: null, contrato: { cancelado_em: null, aluna: { cancelado_em: null } } }, include: INCLUSAO_PARCELA })
      : [],
    ve("gerir_comercial")
      ? db.lead.findMany({
          where: { cancelado_em: null, estado: { in: ["novo", "call_agendada", "call_realizada", "follow_up"] } },
          include: { origem: { select: { nome: true } }, motivo_nao_fechamento: { select: { nome: true } }, interacoes: { where: { cancelado_em: null }, select: { data: true } } },
        })
      : [],
    ve("gerir_comercial")
      ? db.contrato.findMany({
          where: { cancelado_em: null, data_fechamento: { gte: inicioMes, lt: inicioProximoMes } },
          orderBy: [{ data_fechamento: "desc" }, { id: "desc" }],
          select: { id: true, data_fechamento: true, valor_vendido: true, plano_nome: true, aluna: { select: { nome: true } } },
        })
      : [],
    ve("gerir_comercial") && ve("gerir_financeiro")
      ? db.recebimento.findMany({
          where: { cancelado_em: null, data: { gte: inicioMes, lt: inicioProximoMes }, parcela: { cancelado_em: null, contrato: { cancelado_em: null } } },
          orderBy: [{ data: "desc" }, { id: "desc" }],
          select: {
            id: true,
            tipo: true,
            data: true,
            valor: true,
            valor_encargos: true,
            forma_pagamento: { select: { nome: true } },
            parcela: { select: { contrato_id: true, contrato: { select: { aluna: { select: { nome: true } } } } } },
          },
        })
      : [],
  ]);

  const temas: Tema[] = [];
  const eventos: Evento[] = [];
  const resumo: ResumoArea[] = [];
  let filtrosTroca: FiltroTroca[] = [];

  // ---- Trocas de treino e contratos (RN-32, RN-50, RN-51, RN-84) ----
  if (ve("gerir_fases")) {
    const fases = contratosFases.flatMap((c) => {
      if (c.fases.length === 0) return [];
      const pausa = c.pausas[0] ?? null;
      const v = montarFases(
        { ...c, data_primeiro_treino: c.data_primeiro_treino!, pausaAberta: pausa?.inicio ?? null, fases: c.fases.map((f) => ({ ...f, ajustes: [], avaliacoes: [] })), previsao_original: [] },
        hoje,
      );
      const vig = situacaoVigencia(c.data_primeiro_treino!, c.duracao_meses, pausa ? pausa.inicio : hoje, c.dias_pausados + c.dias_prorrogados);
      return [{ c, atual: v.fases[0]!, pausa, vig, visao: v }];
    });
    const trocas = (id: number) => `/trocas/${id}?voltar=/`;

    for (const x of fases) {
      // Trocas já feitas (a entrega abre a fase seguinte, RN-49).
      for (const f of x.c.fases) {
        eventos.push({
          chave: `feita-${f.id}`,
          tema: "trocas",
          data: iso(f.data_inicio),
          tipo: f.numero === 1 ? "Treino inicial entregue" : "Troca realizada",
          nome: x.c.aluna.nome,
          detalhe: `Fase ${f.numero} entregue`,
          href: trocas(x.c.id),
          vence: false,
          feito: true,
        });
      }
      // Próxima troca e as seguintes, até o fim da vigência. Pausa médica para
      // o relógio: as datas só existem depois do retorno (RN-84).
      if (x.c.estado !== "pausado") {
        const ativo = x.c.estado === "ativo"; // suspenso: troca bloqueada, não é a fazer
        const lista = trocasProjetadas(lerDiaCalendario(x.atual.trocaIso)!, x.c.intervalo_troca_semanas, x.vig.fim, hoje, x.visao.limiteFases - x.atual.numero);
        lista.forEach((dia, i) => {
          const numero = x.atual.numero + 1 + i;
          const ultima = i === lista.length - 1;
          const bloqueio = ativo ? "" : " · contrato suspenso, troca bloqueada";
          eventos.push({
            chave: `troca-${x.c.id}-${numero}`,
            tema: "trocas",
            data: iso(dia),
            tipo: "Troca prevista",
            nome: x.c.aluna.nome,
            detalhe:
              i === 0
                ? `Entrega da Fase ${numero}${x.atual.estado === "atrasada" ? ` · ${x.atual.resumo}` : ""}${bloqueio}`
                : `Entrega da Fase ${numero}, se as trocas anteriores forem no prazo${ultima ? " · última fase: renovação" : ""}${bloqueio}`,
            href: trocas(x.c.id),
            vence: ativo && i === 0,
            informativo: !ativo,
            ...(i === 0 && { acao: { titulo: `Entregar a Fase ${numero}`, botao: "Abrir troca", futuro: "Troca de treino" } }),
          });
          // A Semana 7 da fase que termina nesta troca (RN-50).
          const s7 = i === 0 ? x.atual.semana7Iso : iso(somarDias(dia, -antecedenciaSemana7(x.c.intervalo_troca_semanas)));
          eventos.push({
            chave: `s7-${x.c.id}-${numero - 1}`,
            tema: "trocas",
            data: s7,
            tipo: "Início da Semana 7",
            nome: x.c.aluna.nome,
            detalhe: `Fase ${numero - 1}: pedir fotos e anamnese${bloqueio}`,
            href: trocas(x.c.id),
            vence: false,
            informativo: !ativo,
            ...(i === 0 && { acao: { titulo: "Pedir fotos e anamnese", botao: "Abrir troca", futuro: "Pedir fotos e anamnese" } }),
          });
        });
      }
      if (x.c.estado !== "pausado") {
        eventos.push({
          chave: `vig-${x.c.id}`,
          tema: "contratos",
          data: iso(x.vig.fim),
          tipo: "Fim da vigência",
          nome: x.c.aluna.nome,
          detalhe: "Renovar ou encerrar o contrato",
          href: `/contratos/${x.c.id}?voltar=/`,
          vence: true,
          acao: { titulo: "Renovar ou encerrar o contrato", botao: "Abrir contrato", futuro: "Fim da vigência" },
        });
      }
      if (x.pausa) {
        eventos.push({
          chave: `pausa-${x.c.id}`,
          tema: "contratos",
          data: iso(x.pausa.previsao_retorno),
          tipo: "Retorno da pausa",
          nome: x.c.aluna.nome,
          detalhe: "Registrar o retorno da pausa médica",
          href: trocas(x.c.id),
          vence: true,
          acao: { titulo: "Registrar o retorno da pausa", botao: "Abrir pausa", futuro: "Retorno da pausa" },
        });
      }
    }

    const atrasadas = fases.filter((x) => x.atual.estado === "atrasada").sort((a, b) => b.atual.diasAtraso - a.atual.diasAtraso);
    const semana7 = fases.filter((x) => ["semana_7", "material_recebido", "em_montagem"].includes(x.atual.estado)).sort((a, b) => a.atual.trocaIso.localeCompare(b.atual.trocaIso));
    const renovar = fases.filter((x) => x.atual.estado === "ultima" && x.vig.janela !== "encerrada").sort((a, b) => a.vig.diasRestantes - b.vig.diasRestantes);
    const emRisco = fases.filter((x) => x.visao.fasesPrevistas < x.visao.fasesDoPlano && x.vig.janela !== "encerrada").sort((a, b) => a.vig.fim.getTime() - b.vig.fim.getTime());
    const linha = (x: (typeof fases)[number], situacao: string, dataIso = x.atual.trocaIso): LinhaTroca => ({ chave: x.c.id, nome: x.c.aluna.nome, situacao, dataIso, href: trocas(x.c.id) });
    filtrosTroca = [
      { id: "atrasadas", rotulo: "Atrasadas", coluna: "Prevista para", href: "/trocas?filtro=atrasadas", vazio: "Nenhuma troca atrasada.", linhas: atrasadas.map((x) => linha(x, `Fase ${x.atual.numero}`)) },
      { id: "proximas", rotulo: "Próximas de vencer", coluna: "Troca em", href: "/trocas?filtro=semana_7", vazio: "Nenhuma troca perto de vencer.", linhas: semana7.map((x) => linha(x, `Fase ${x.atual.numero} · ${MATERIAL[x.atual.estado] ?? "Semana 7"}`)) },
      { id: "risco", rotulo: "Não vão completar as fases", coluna: "Vigência até", href: "/trocas/visao-geral", vazio: "Todos completam as fases do plano.", linhas: emRisco.map((x) => linha(x, `Fará ${x.visao.fasesPrevistas} de ${x.visao.fasesDoPlano} fases`, iso(x.vig.fim))) },
      { id: "ultima", rotulo: "Última fase do plano", coluna: "Vigência até", href: "/trocas?filtro=ultima", vazio: "Ninguém na última fase.", linhas: renovar.map((x) => linha(x, `Fase ${x.atual.numero} · renovação`, iso(x.vig.fim))) },
    ];
    resumo.push({
      id: "trocas",
      titulo: ROTULO_TEMA.trocas,
      href: "/trocas",
      numero: atrasadas.length || semana7.length,
      descricao: atrasadas.length ? (atrasadas.length === 1 ? "atrasada" : "atrasadas") : semana7.length === 1 ? "próxima de vencer" : "próximas de vencer",
      detalhe: `${atrasadas.length ? `${semana7.length} ${semana7.length === 1 ? "próxima" : "próximas"} de vencer` : "Nenhuma atrasada"}, ${renovar.length} na última fase`,
      cor: atrasadas.length ? "critico" : semana7.length ? "atencao" : "neutro",
    });

    const encerrar = fases.filter((x) => x.vig.janela === "encerrada" && x.c.estado !== "pausado");
    const proximos60 = fases.filter((x) => x.vig.janela !== "encerrada" && x.vig.diasRestantes <= 60).sort((a, b) => a.vig.diasRestantes - b.vig.diasRestantes);
    temas.push({
      id: "contratos",
      titulo: ROTULO_TEMA.contratos,
      href: "/trocas/visao-geral",
      quadros: [
        {
          id: "vigencia-encerrada",
          titulo: "Vencidos",
          cor: "critico",
          itens: encerrar.map((x) => ({ chave: x.c.id, nome: x.c.aluna.nome, detalhe: `Vigência encerrada em ${formatarDiaCalendario(x.vig.fim)}`, href: `/contratos/${x.c.id}?voltar=/` })),
          href: "/trocas?filtro=encerrada",
          vazio: "Nenhum contrato com a vigência vencida.",
        },
        {
          id: "renovacao",
          titulo: "Renovação (última fase)",
          cor: "atencao",
          itens: renovar.map((x) => ({ chave: x.c.id, nome: x.c.aluna.nome, detalhe: `Faltam ${dias(x.vig.diasRestantes)} de vigência`, href: trocas(x.c.id) })),
          href: "/trocas?filtro=ultima",
          vazio: "Ninguém na última fase.",
        },
        {
          id: "proximos-vencimento",
          titulo: "Próximos do vencimento",
          cor: "neutro",
          itens: proximos60.map((x) => ({ chave: x.c.id, nome: x.c.aluna.nome, detalhe: `Vence em ${formatarDiaCalendario(x.vig.fim)} · faltam ${dias(x.vig.diasRestantes)}`, href: `/contratos/${x.c.id}?voltar=/` })),
          href: "/trocas/visao-geral",
          vazio: "Nenhum contrato vence nos próximos 60 dias.",
        },
      ],
    });
  }

  // ---- Onboarding (RN-37, RN-42, RN-44) ----
  if (ve("gerir_onboarding")) {
    const lista = contratosOnboarding
      .filter((c) => c.onboarding)
      .map((c) => {
        const s = montarSituacao({ ...c, onboarding: c.onboarding! }, hoje);
        return { c, s, r: resumoSituacao(s) };
      });
    const ficha = (id: number) => `/contratos/${id}?voltar=/`;
    for (const x of lista) {
      const prazo = x.c.onboarding!.prazo_entrega;
      // Trocas estimadas: a vigência só começa no 1º treino (RN-28); até lá,
      // supõe-se a entrega no prazo (ou hoje, se o prazo já passou).
      if (prazo && ve("gerir_fases") && !x.c.data_primeiro_treino) {
        const inicio = prazo > hoje ? prazo : hoje;
        const fimVig = fimDaVigencia(inicio, x.c.duracao_meses);
        for (const f of previsaoOriginal(inicio, x.c.duracao_meses, x.c.intervalo_troca_semanas).slice(1)) {
          eventos.push({
            chave: `est-${x.c.id}-${f.numero}`,
            tema: "trocas",
            data: iso(f.inicio),
            tipo: "Troca prevista",
            nome: x.c.aluna.nome,
            detalhe: `Entrega da Fase ${f.numero} — estimada: o treino inicial ainda não foi entregue${f.fim >= fimVig ? " · última fase: renovação" : ""}`,
            href: ficha(x.c.id),
            vence: false,
          });
          eventos.push({
            chave: `est-s7-${x.c.id}-${f.numero - 1}`,
            tema: "trocas",
            data: iso(somarDias(f.inicio, -antecedenciaSemana7(x.c.intervalo_troca_semanas))),
            tipo: "Início da Semana 7",
            nome: x.c.aluna.nome,
            detalhe: `Fase ${f.numero - 1} — estimada: o treino inicial ainda não foi entregue`,
            href: ficha(x.c.id),
            vence: false,
          });
        }
        eventos.push({
          chave: `est-vig-${x.c.id}`,
          tema: "contratos",
          data: iso(fimVig),
          tipo: "Fim da vigência",
          nome: x.c.aluna.nome,
          detalhe: "Estimado: a vigência conta do 1º treino, ainda não entregue",
          href: ficha(x.c.id),
          vence: false,
        });
      }
      if (prazo) {
        eventos.push({
          chave: `prazo-${x.c.id}`,
          tema: "onboarding",
          data: iso(prazo),
          tipo: "Prazo do treino inicial",
          nome: x.c.aluna.nome,
          detalhe: "Entregar o treino inicial: 7 dias úteis",
          href: ficha(x.c.id),
          vence: true,
          acao: { titulo: "Montar o primeiro treino", botao: "Montar treino", futuro: "Entregar o primeiro treino" },
        });
      } else {
        eventos.push({
          chave: `pend-${x.c.id}`,
          tema: "onboarding",
          data: iso(somarDias(x.c.data_fechamento, 15)),
          tipo: "Onboarding 15 dias",
          nome: x.c.aluna.nome,
          detalhe: `${x.r.texto}`,
          href: ficha(x.c.id),
          vence: true,
          acao: { titulo: "Completar o onboarding", botao: "Abrir onboarding", futuro: "Completar o onboarding" },
        });
      }
    }
    const travados = lista.filter((x) => x.s.pendenciaAtiva || x.s.atrasoDiasUteis > 0).length;
    const prazos = lista.flatMap((x) => (x.c.onboarding!.prazo_entrega && x.c.onboarding!.prazo_entrega >= hoje ? [x.c.onboarding!.prazo_entrega] : [])).sort((a, b) => a.getTime() - b.getTime());
    resumo.push({
      id: "onboarding",
      titulo: ROTULO_TEMA.onboarding,
      href: "/onboarding",
      numero: lista.length,
      descricao: "em andamento",
      detalhe: travados ? `${travados} ${travados === 1 ? "parado ou com prazo vencido" : "parados ou com prazo vencido"}` : prazos[0] ? `Próximo prazo: ${formatarDiaCalendario(prazos[0])}` : lista.length ? "Aguardando os dados do aluno" : "Nenhum aluno esperando treino",
      cor: "neutro",
      detalheCritico: travados > 0,
    });
    // A categoria Onboarding saiu das Pendências (pedido de 30/11/2026); os
    // prazos continuam no Calendário.
  }

  // ---- Financeiro (RN-63, RN-67 a RN-70) ----
  if (ve("gerir_financeiro")) {
    const vistas = parcelas.map((p) => montarParcela(p, hoje));
    const soma = (l: typeof vistas) => formatarMoeda(l.reduce((s, p) => s.plus(p.saldoValor), new Decimal(0)));
    const ficha = (id: number) => `/contratos/${id}?voltar=/`;
    for (const p of vistas) {
      if (p.estado === "paga") {
        eventos.push({
          chave: `parcela-${p.id}`,
          tema: "financeiro",
          data: p.vencimentoIso,
          tipo: "Parcela paga",
          nome: p.aluna,
          detalhe: `${p.valor} · ${p.rotulo} · ${p.situacao}`,
          href: ficha(p.contratoId),
          vence: false,
          feito: true,
        });
        continue;
      }
      eventos.push({
        chave: `parcela-${p.id}`,
        tema: "financeiro",
        data: p.vencimentoIso,
        tipo: p.estado === "vencida" ? "Parcela vencida" : "Vencimento",
        nome: p.aluna,
        detalhe: `${p.saldo} · ${p.rotulo}`,
        href: ficha(p.contratoId),
        vence: true,
        acao: {
          titulo: "Cobrar mensalidade",
          botao: "Abrir cobrança",
          futuro: "Mensalidade vence",
          complemento: p.saldo,
          // A lista de parcelas do aluno, onde se registra a baixa.
          href: p.alunaId ? `/financeiro?aluna=${p.alunaId}` : undefined,
        },
      });
    }
    const vencidas = vistas.filter((p) => p.estado === "vencida").sort((a, b) => b.diasAtraso - a.diasAtraso);
    const aVencer = vistas.filter((p) => p.estado !== "paga" && p.estado !== "vencida").sort((a, b) => a.vencimentoIso.localeCompare(b.vencimentoIso));
    // Auditoria de 04/12/2026: mesma janela e mesmo número da aba Parcelas
    // ("vencendo": de hoje até hoje + DIAS_VENCENDO), com as datas escritas.
    const semana = aVencer.filter((p) => p.estado === "vencendo");
    const em30 = aVencer.filter((p) => p.vencimentoIso >= hojeIso && p.vencimentoIso <= em30Iso);
    resumo.push({
      id: "financeiro",
      titulo: ROTULO_TEMA.financeiro,
      href: vencidas.length ? "/financeiro?filtro=vencidas" : "/financeiro",
      numero: vencidas.length,
      descricao: "em atraso",
      detalhe: vencidas.length ? `${soma(vencidas)} ${vencidas.length === 1 ? "vencido" : "vencidos"}` : `${soma(semana)} vencem até ${formatarDiaCalendario(somarDias(hoje, DIAS_VENCENDO))}`,
      cor: vencidas.length ? "critico" : "neutro",
    });
    temas.push({
      id: "financeiro",
      titulo: ROTULO_TEMA.financeiro,
      href: "/financeiro",
      quadros: [
        {
          id: "vence-semana",
          titulo: "Vence nos próximos 7 dias",
          pergunta: `De hoje até ${formatarDiaCalendario(somarDias(hoje, DIAS_VENCENDO))}`,
          cor: "atencao",
          valor: soma(semana),
          itens: semana.map((p) => ({ chave: p.id, nome: p.aluna, detalhe: `${p.saldo} · vence ${p.vencimento}`, href: ficha(p.contratoId) })),
          href: "/financeiro?filtro=vencendo",
          vazio: "Nada vence nos próximos 7 dias.",
        },
        {
          id: "vence-30",
          titulo: "Vence nos próximos 30 dias",
          pergunta: `De hoje até ${formatarDiaCalendario(somarDias(hoje, 29))}`,
          cor: "neutro",
          valor: soma(em30),
          itens: em30.map((p) => ({ chave: p.id, nome: p.aluna, detalhe: `${p.saldo} · vence ${p.vencimento}`, href: ficha(p.contratoId) })),
          href: "/financeiro",
          vazio: "Nada vence nos próximos 30 dias.",
        },
      ],
    });
  }

  // ---- Saídas a pagar (pedido de 04/12/2026): só as manuais não pagas ----
  if (ve("gerir_financeiro")) {
    await garantirLancamentosFixos(hoje);
    const abertas = await db.despesa.findMany({
      where: { cancelado_em: null, pagamento_automatico: false, pago_em: null, vencimento: { lte: somarDias(hoje, 13) } },
      orderBy: [{ vencimento: "asc" }, { id: "asc" }],
      select: { id: true, descricao: true, valor: true, vencimento: true, pagamento_automatico: true, pago_em: true },
    });
    const lista = abertas.map((x) => ({ ...x, pagamentoAutomatico: x.pagamento_automatico, pagoEm: x.pago_em }));
    const alerta = alertasDeSaidas(lista, hoje);
    const saidas = (mes: Date) => `/financeiro/saidas?ano=${mes.getUTCFullYear()}&mes=${mes.getUTCMonth() + 1}`;
    const item = (x: (typeof lista)[number]) => {
      const atraso = Math.round((hoje.getTime() - x.vencimento.getTime()) / 86_400_000);
      return {
        chave: x.id,
        nome: x.descricao,
        detalhe: `${formatarMoeda(x.valor)} · ${atraso > 0 ? `vencida há ${dias(atraso)}` : atraso === 0 ? "vence hoje" : `vence ${formatarDiaCalendario(x.vencimento)}`}`,
        href: saidas(x.vencimento),
      };
    };
    const total = (l: typeof lista) => formatarMoeda(l.reduce((t, x) => t.plus(x.valor.toFixed(2)), new Decimal(0)));
    for (const x of lista) {
      eventos.push({ chave: `saida-${x.id}`, tema: "saidas", data: iso(x.vencimento), tipo: "Saída a pagar", nome: x.descricao, detalhe: formatarMoeda(x.valor), href: saidas(x.vencimento), vence: true, acao: { titulo: "Pagar conta", botao: "Abrir saída", futuro: "Conta a pagar", complemento: formatarMoeda(x.valor) } });
    }
    temas.push({
      id: "saidas",
      titulo: ROTULO_TEMA.saidas,
      href: "/financeiro/saidas",
      quadros: [
        { id: "saidas-hoje", titulo: "Vence hoje", cor: "critico", valor: total(alerta.hoje), itens: alerta.hoje.map(item), href: "/financeiro/saidas", vazio: "Nada a pagar hoje." },
        { id: "saidas-semana", titulo: "Vence esta semana", cor: "atencao", valor: total(alerta.estaSemana), itens: alerta.estaSemana.map(item), href: "/financeiro/saidas", vazio: "Nada a pagar até domingo." },
        { id: "saidas-proxima", titulo: "Vence na próxima semana", cor: "neutro", valor: total(alerta.proximaSemana), itens: alerta.proximaSemana.map(item), href: "/financeiro/saidas", vazio: "Nada a pagar na próxima semana." },
      ],
    });
  }

  // ---- Comercial (RN-14, RN-17) ----
  if (ve("gerir_comercial")) {
    const vistos = leads.map((l) => ({ l, v: montarLead(l, hoje) }));
    const lead = (id: number) => `/comercial/${id}?voltar=/`;
    for (const x of vistos) {
      if (x.l.estado === "call_agendada" && x.l.call_agendada_para) {
        eventos.push({
          chave: `call-${x.l.id}`,
          tema: "comercial",
          data: diaEmSaoPaulo(x.l.call_agendada_para),
          tipo: "Call",
          nome: x.l.nome,
          detalhe: `Call às ${formatarDataHora(x.l.call_agendada_para).slice(11)} · ${x.v.origem}`,
          href: lead(x.l.id),
          vence: true,
          acao: { titulo: "Fazer a call", botao: "Abrir lead", futuro: "Call", complemento: `às ${formatarDataHora(x.l.call_agendada_para).slice(11)}` },
        });
      }
      // Follow-up (11/12/2026): o próximo contato entra na agenda e fica até ser feito.
      if (x.v.etapa === "follow_up" && x.v.proximoIso) {
        eventos.push({ chave: `followup-${x.l.id}`, tema: "comercial", data: x.v.proximoIso, tipo: "Follow-up", nome: x.l.nome, detalhe: `Contato de follow-up · ${x.v.origem}`, href: lead(x.l.id), vence: true, acao: { titulo: "Retornar contato", botao: "Abrir contato", futuro: "Retornar contato" } });
      }
    }
    const contatos = eventos.filter((e) => e.tema === "comercial").sort((a, b) => a.data.localeCompare(b.data));
    const contatosAtrasados = contatos.filter((e) => e.data < hojeIso).length;
    resumo.push({
      id: "comercial",
      titulo: ROTULO_TEMA.comercial,
      href: "/comercial",
      numero: contatos.length,
      descricao: contatos.length === 1 ? "contato marcado" : "contatos marcados",
      detalhe: contatosAtrasados ? `${contatosAtrasados} ${contatosAtrasados === 1 ? "atrasado" : "atrasados"}` : contatos[0] ? (contatos[0].data === hojeIso ? "Próximo: hoje" : `Próximo: ${diaComSemana(contatos[0].data)}`) : "Nenhum retorno na agenda",
      cor: "neutro",
      detalheCritico: contatosAtrasados > 0,
    });
    const venda = (id: number) => `/contratos/${id}?voltar=/`;
    const faturado = vendasDoMes.reduce((t, c) => t.plus(c.valor_vendido.toFixed(2)), new Decimal(0));
    // Recebido do mês pela data do pagamento: principal + encargos, menos
    // estornos — a mesma regra do Fluxo de caixa (lib/regras/fluxo).
    const recebido = recebimentosDoMes.reduce((t, r) => {
      const bruto = new Decimal(r.valor.toFixed(2)).plus(r.valor_encargos.toFixed(2));
      return r.tipo === "baixa" ? t.plus(bruto) : t.minus(bruto);
    }, new Decimal(0));
    const baixas = recebimentosDoMes.filter((r) => r.tipo === "baixa");
    const ano = hoje.getUTCFullYear();
    const mesNumero = hoje.getUTCMonth() + 1;
    const itensVenda = vendasDoMes.map((c) => ({
      chave: c.id,
      nome: c.aluna.nome,
      detalhe: `${c.plano_nome} · ${formatarDiaCalendario(c.data_fechamento)} · ${formatarMoeda(c.valor_vendido)}`,
      href: venda(c.id),
    }));
    const quadrosComercial: Quadro[] = [
      {
        id: "vendas-mes",
        titulo: "Total de vendas este mês",
        cor: "neutro",
        itens: itensVenda,
        href: `/financeiro/vendas?mes=${mesNumero}`,
        vazio: "Nenhuma venda este mês.",
      },
      {
        id: "faturado-mes",
        titulo: "Total faturado este mês",
        cor: "neutro",
        numero: formatarMoeda(faturado),
        valor: `${vendasDoMes.length} ${vendasDoMes.length === 1 ? "venda" : "vendas"}`,
        itens: itensVenda,
        href: `/financeiro/vendas?mes=${mesNumero}`,
        vazio: "Nada faturado este mês.",
      },
    ];
    if (ve("gerir_financeiro")) {
      quadrosComercial.push({
        id: "recebido-mes",
        titulo: "Total recebido este mês",
        cor: "neutro",
        numero: formatarMoeda(recebido),
        valor: `${baixas.length} ${baixas.length === 1 ? "pagamento" : "pagamentos"}`,
        itens: baixas.map((r) => ({
          chave: r.id,
          nome: r.parcela.contrato.aluna.nome,
          detalhe: `${formatarMoeda(new Decimal(r.valor.toFixed(2)).plus(r.valor_encargos.toFixed(2)))} · ${formatarDiaCalendario(r.data)} · ${r.forma_pagamento.nome}`,
          href: venda(r.parcela.contrato_id),
        })),
        href: `/financeiro/fluxo/${ano}/${mesNumero}`,
        vazio: "Nada recebido este mês.",
      });
    }
    temas.push({ id: "comercial", titulo: ROTULO_TEMA.comercial, href: "/comercial", quadros: quadrosComercial });
  }

  eventos.sort((a, b) => a.data.localeCompare(b.data) || ORDEM_TEMAS.indexOf(a.tema) - ORDEM_TEMAS.indexOf(b.tema) || a.nome.localeCompare(b.nome, "pt-BR"));
  return { temas, eventos, resumo, filtrosTroca };
}
