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
export type Quadro = { id: string; titulo: string; pergunta: string; cor: Cor; itens: Item[]; href: string; vazio: string; valor?: string; /** Número principal no lugar da quantidade de itens (ex.: total em reais). */ numero?: string };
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
};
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

const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;
const iso = (d: Date) => diaCalendarioParaTexto(d);
/** Dia (calendário de São Paulo) de um instante, para a call agendada. */
const diaEmSaoPaulo = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

/** "A fazer hoje": cai hoje, ou já passou e continua em aberto. */
export function aFazerHoje(e: Evento, hojeIso: string) {
  return !e.feito && (e.data === hojeIso || (e.vence && e.data < hojeIso));
}

export async function carregarDemandas(usuario: UsuarioAtual, hoje: Date): Promise<{ temas: Tema[]; eventos: Evento[] }> {
  const ve = (p: Permissao) => pode(usuario.perfil, p);
  const hojeIso = iso(hoje);
  const inicioMes = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1));
  const inicioProximoMes = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() + 1, 1));
  const em30Iso = iso(somarDias(hoje, 29));
  const nomeMes = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(hoje);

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
        });
      }
    }

    const atrasadas = fases.filter((x) => x.atual.estado === "atrasada").sort((a, b) => b.atual.diasAtraso - a.atual.diasAtraso);
    const semana7 = fases.filter((x) => ["semana_7", "material_recebido", "em_montagem"].includes(x.atual.estado)).sort((a, b) => a.atual.trocaIso.localeCompare(b.atual.trocaIso));
    const renovar = fases.filter((x) => x.atual.estado === "ultima" && x.vig.janela !== "encerrada").sort((a, b) => a.vig.diasRestantes - b.vig.diasRestantes);
    temas.push({
      id: "trocas",
      titulo: ROTULO_TEMA.trocas,
      href: "/trocas",
      quadros: [
        {
          id: "trocas-atrasadas",
          titulo: "Atrasadas",
          pergunta: "Passou da semana 8 sem entrega",
          cor: "critico",
          itens: atrasadas.map((x) => ({ chave: x.c.id, nome: x.c.aluna.nome, detalhe: x.atual.resumo, href: trocas(x.c.id) })),
          href: "/trocas?filtro=atrasadas",
          vazio: "Nenhuma troca atrasada.",
        },
        {
          id: "semana-7",
          titulo: "Próximas de vencer",
          pergunta: "Chegaram na semana 7",
          cor: "atencao",
          itens: semana7.map((x) => ({ chave: x.c.id, nome: x.c.aluna.nome, detalhe: x.atual.resumo, href: trocas(x.c.id) })),
          href: "/trocas?filtro=semana_7",
          vazio: "Ninguém na semana 7.",
        },
        {
          id: "fases-em-risco",
          titulo: "Não vão completar as fases",
          pergunta: "Atraso nas trocas: o plano não cabe até o fim",
          cor: "atencao",
          itens: fases
            .filter((x) => x.visao.fasesPrevistas < x.visao.fasesDoPlano && x.vig.janela !== "encerrada")
            .map((x) => ({ chave: x.c.id, nome: x.c.aluna.nome, detalhe: `Fará ${x.visao.fasesPrevistas} de ${x.visao.fasesDoPlano} fases · vigência até ${x.visao.vigenciaFim}`, href: trocas(x.c.id) })),
          href: "/trocas/visao-geral",
          vazio: "Todos completam as fases do plano.",
        },
        {
          id: "ultima-fase",
          titulo: "Última fase do plano",
          pergunta: "Não há próxima troca: hora da renovação",
          cor: "atencao",
          itens: renovar.map((x) => ({ chave: x.c.id, nome: x.c.aluna.nome, detalhe: `Fase ${x.atual.numero} · vigência até ${formatarDiaCalendario(x.vig.fim)}`, href: trocas(x.c.id) })),
          href: "/trocas?filtro=ultima",
          vazio: "Ninguém na última fase.",
        },
      ],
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
          pergunta: "Vigência encerrada: renovar ou encerrar",
          cor: "critico",
          itens: encerrar.map((x) => ({ chave: x.c.id, nome: x.c.aluna.nome, detalhe: `Vigência encerrada em ${formatarDiaCalendario(x.vig.fim)}`, href: `/contratos/${x.c.id}?voltar=/` })),
          href: "/trocas?filtro=encerrada",
          vazio: "Nenhum contrato com a vigência vencida.",
        },
        {
          id: "renovacao",
          titulo: "Renovação (última fase)",
          pergunta: "Momento do contato de renovação",
          cor: "atencao",
          itens: renovar.map((x) => ({ chave: x.c.id, nome: x.c.aluna.nome, detalhe: `Faltam ${dias(x.vig.diasRestantes)} de vigência`, href: trocas(x.c.id) })),
          href: "/trocas?filtro=ultima",
          vazio: "Ninguém na última fase.",
        },
        {
          id: "proximos-vencimento",
          titulo: "Próximos do vencimento",
          pergunta: "Vigência termina em até 60 dias",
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
        });
      }
    }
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
      });
    }
    const vencidas = vistas.filter((p) => p.estado === "vencida").sort((a, b) => b.diasAtraso - a.diasAtraso);
    const aVencer = vistas.filter((p) => p.estado !== "paga" && p.estado !== "vencida").sort((a, b) => a.vencimentoIso.localeCompare(b.vencimentoIso));
    // Auditoria de 04/12/2026: mesma janela e mesmo número da aba Parcelas
    // ("vencendo": de hoje até hoje + DIAS_VENCENDO), com as datas escritas.
    const semana = aVencer.filter((p) => p.estado === "vencendo");
    const em30 = aVencer.filter((p) => p.vencimentoIso >= hojeIso && p.vencimentoIso <= em30Iso);
    temas.push({
      id: "financeiro",
      titulo: ROTULO_TEMA.financeiro,
      href: "/financeiro",
      quadros: [
        {
          id: "vencidas",
          titulo: "Parcelas vencidas",
          pergunta: "Quanto está parado, por aluno e faixa de dias",
          cor: "critico",
          valor: soma(vencidas),
          itens: vencidas.map((p) => ({ chave: p.id, nome: p.aluna, detalhe: `${p.saldo} · vencida há ${dias(p.diasAtraso)}`, href: ficha(p.contratoId) })),
          href: "/financeiro?filtro=vencidas",
          vazio: "Nenhuma parcela vencida.",
        },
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
      eventos.push({ chave: `saida-${x.id}`, tema: "saidas", data: iso(x.vencimento), tipo: "Saída a pagar", nome: x.descricao, detalhe: formatarMoeda(x.valor), href: saidas(x.vencimento), vence: true });
    }
    temas.push({
      id: "saidas",
      titulo: ROTULO_TEMA.saidas,
      href: "/financeiro/saidas",
      quadros: [
        { id: "saidas-hoje", titulo: "Vence hoje", pergunta: "Inclui as já vencidas", cor: "critico", valor: total(alerta.hoje), itens: alerta.hoje.map(item), href: "/financeiro/saidas", vazio: "Nada a pagar hoje." },
        { id: "saidas-semana", titulo: "Vence esta semana", pergunta: "De amanhã até domingo", cor: "atencao", valor: total(alerta.estaSemana), itens: alerta.estaSemana.map(item), href: "/financeiro/saidas", vazio: "Nada a pagar até domingo." },
        { id: "saidas-proxima", titulo: "Vence na próxima semana", pergunta: "De segunda a domingo", cor: "neutro", valor: total(alerta.proximaSemana), itens: alerta.proximaSemana.map(item), href: "/financeiro/saidas", vazio: "Nada a pagar na próxima semana." },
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
        });
      }
      // Follow-up (11/12/2026): o próximo contato entra na agenda e fica até ser feito.
      if (x.v.etapa === "follow_up" && x.v.proximoIso) {
        eventos.push({ chave: `followup-${x.l.id}`, tema: "comercial", data: x.v.proximoIso, tipo: "Follow-up", nome: x.l.nome, detalhe: `Contato de follow-up · ${x.v.origem}`, href: lead(x.l.id), vence: true });
      }
    }
    const followups = vistos
      .filter((x) => x.v.etapa === "follow_up" && (x.v.prazo?.prazo === "atrasado" || x.v.prazo?.prazo === "hoje"))
      .sort((a, b) => (a.v.proximoIso ?? "").localeCompare(b.v.proximoIso ?? "") || a.l.nome.localeCompare(b.l.nome, "pt-BR"));
    const atrasados = followups.filter((x) => x.v.prazo?.prazo === "atrasado").length;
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
        id: "follow-ups",
        titulo: "Follow-ups",
        pergunta: "Contatos atrasados e de hoje",
        cor: atrasados ? "critico" : followups.length ? "atencao" : "neutro",
        valor: atrasados ? `${atrasados} ${atrasados === 1 ? "atrasado" : "atrasados"}` : undefined,
        itens: followups.map((x) => ({
          chave: x.l.id,
          nome: x.l.nome,
          detalhe: x.v.prazo?.prazo === "hoje" ? `Hoje · ${x.v.origem}` : `Atrasado ${x.v.prazo!.dias} ${x.v.prazo!.dias === 1 ? "dia" : "dias"} · ${x.v.origem}`,
          href: lead(x.l.id),
        })),
        href: "/comercial?etapa=follow_up",
        vazio: "Nenhum follow-up atrasado ou para hoje.",
      },
      {
        id: "vendas-mes",
        titulo: "Total de vendas este mês",
        pergunta: `Contratos fechados em ${nomeMes}`,
        cor: "neutro",
        itens: itensVenda,
        href: `/financeiro/vendas?mes=${mesNumero}`,
        vazio: "Nenhuma venda este mês.",
      },
      {
        id: "faturado-mes",
        titulo: "Total faturado este mês",
        pergunta: "Valor vendido nas vendas do mês",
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
        pergunta: "Pela data do pagamento, de qualquer venda",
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
  return { temas, eventos };
}
