"use server";

// Histórico de um registro (RN-88, RN-89): criação + todas as alterações,
// lidas da tabela `auditoria`, já formatadas para exibição.
import Decimal from "decimal.js";
import { exigirUsuario } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarDataHora, formatarDiaCalendario, formatarMoeda } from "@/lib/formatacao";
import { ROTULO_ESTADO } from "@/lib/estado-contrato";
import { ROTULO_ETAPA } from "@/app/(sistema)/comercial/situacao";
import { nomePais } from "@/lib/paises";
import { formatarCpf } from "@/lib/regras/cpf";
import { formatarWhatsapp } from "@/lib/regras/whatsapp";
import {
  CAMPOS_OCULTOS_NO_HISTORICO,
  CAMPOS_POR_TABELA,
  ehTabelaComHistorico,
  type DefinicaoCampo,
  type TabelaComHistorico,
} from "./campos";

export type AlteracaoHistorico = { campo: string; antes: string; depois: string };

export type EventoHistorico = {
  chave: string;
  tipo: "criacao" | "alteracao" | "cancelamento" | "reversao";
  quando: string;
  autor: string;
  alteracoes: AlteracaoHistorico[];
  /** Motivo informado na operação (RN-58, RN-87), quando houver. */
  justificativa: string | null;
};

export type ResultadoHistorico = { eventos: EventoHistorico[] } | { erro: string };

// Autoria da criação, lida do próprio registro.
const CRIACAO: Record<
  keyof typeof CAMPOS_POR_TABELA,
  (id: number) => Promise<{ criado_em: Date; criador: { nome: string } | null } | null>
> = {
  planos: (id) => db.plano.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  formas_pagamento: (id) =>
    db.formaPagamento.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  motivos_saida: (id) =>
    db.motivoSaida.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  motivos_nao_fechamento: (id) =>
    db.motivoNaoFechamento.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  origens_lead: (id) => db.origemLead.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  objecoes: (id) => db.objecao.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  leads_objecoes: (id) => db.leadObjecao.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  categorias_despesa: (id) => db.categoriaDespesa.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  despesas_fixas: (id) => db.despesaFixa.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  prorrogacoes: (id) => db.prorrogacao.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  despesas: (id) => db.despesa.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  // A conta "sistema" é a única sem autor (bootstrap).
  usuarios: (id) => db.usuario.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  alunas: (id) => db.aluna.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  contratos: (id) => db.contrato.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  contrato_condicoes_pagamento: (id) =>
    db.contratoCondicaoPagamento.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  onboardings: (id) => db.onboarding.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  fases_treino: (id) => db.faseTreino.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  ajustes_fase: (id) => db.ajusteFase.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  parcelas: (id) => db.parcela.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  recebimentos: (id) => db.recebimento.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  leads: (id) => db.lead.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  interacoes_lead: (id) => db.interacaoLead.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  pausas: (id) => db.pausa.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  suspensoes: (id) => db.suspensaoContrato.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  abandonos: (id) => db.abandono.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
  avaliacoes_posturais: (id) =>
    db.avaliacaoPostural.findUnique({ where: { id }, select: { criado_em: true, criador: { select: { nome: true } } } }),
};

function formatar(valor: string | null, def: DefinicaoCampo | undefined): string {
  if (valor === null) return "—";
  switch (def?.tipo) {
    case "moeda":
      return formatarMoeda(new Decimal(valor));
    case "booleano":
      return valor === "true" ? "Sim" : "Não";
    case "data_hora":
      return formatarDataHora(new Date(valor));
    case "oculto":
      // Só se registra que mudou; o conteúdo nunca é gravado (RN-88).
      return "••••••";
    case "dia":
      return formatarDiaCalendario(new Date(valor));
    case "etapa_lead":
      return ROTULO_ETAPA[valor as keyof typeof ROTULO_ETAPA] ?? valor;
    case "estado_contrato":
      return ROTULO_ESTADO[valor as keyof typeof ROTULO_ESTADO] ?? valor;
    case "cpf":
      return formatarCpf(valor);
    case "pais":
      return nomePais(valor);
    case "whatsapp":
      return formatarWhatsapp(valor);
    default:
      return valor;
  }
}

// Registros-filho que fazem parte do histórico do pai (RN-89: um único
// histórico por registro). Ex.: as partes do pagamento de um contrato.
type Filho = { id: number; rotulo: string; criado_em: Date; autor: string; resumo: string };
type ConfigFilho = { tabela: TabelaComHistorico; buscar: (id: number) => Promise<Filho[]> };
const FILHOS: Partial<Record<TabelaComHistorico, ConfigFilho[]>> = {
  // RN-17: contatos anotados fazem parte do histórico do lead.
  leads: [
    {
      tabela: "interacoes_lead",
      buscar: async (id) => {
        const contatos = await db.interacaoLead.findMany({
          where: { lead_id: id },
          orderBy: { id: "asc" },
          select: { id: true, data: true, descricao: true, criado_em: true, criador: { select: { nome: true } } },
        });
        return contatos.map((c) => ({
          id: c.id,
          rotulo: "Contato",
          criado_em: c.criado_em,
          autor: c.criador.nome,
          resumo: `${formatarDiaCalendario(c.data)} · ${c.descricao}`,
        }));
      },
    },
  ],
  contratos: [
  {
    tabela: "contrato_condicoes_pagamento",
    buscar: async (id) => {
      const partes = await db.contratoCondicaoPagamento.findMany({
        where: { contrato_id: id },
        orderBy: [{ ordem: "asc" }, { id: "asc" }],
        select: {
          id: true,
          ordem: true,
          criado_em: true,
          valor: true,
          quantidade_parcelas: true,
          criador: { select: { nome: true } },
          forma_pagamento: { select: { nome: true } },
        },
      });
      return partes.map((p) => ({
        id: p.id,
        // Pela forma, não pela posição: a posição muda quando uma parte é retirada.
        rotulo: `Pagamento (${p.forma_pagamento.nome})`,
        criado_em: p.criado_em,
        autor: p.criador.nome,
        resumo: `${p.forma_pagamento.nome} · ${formatarMoeda(p.valor)} · ${p.quantidade_parcelas}× `.trim(),
      }));
    },
  },
  {
    // RN-36: o checklist nasce com o contrato; suas mudanças entram no histórico dele.
    tabela: "onboardings",
    buscar: async (id) => {
      const o = await db.onboarding.findUnique({
        where: { contrato_id: id },
        select: { id: true, criado_em: true, criador: { select: { nome: true } } },
      });
      return o ? [{ id: o.id, rotulo: "Onboarding", criado_em: o.criado_em, autor: o.criador.nome, resumo: "Checklist aberto" }] : [];
    },
  },
  {
    // RN-45, RN-49: cada fase nasce de uma entrega.
    tabela: "fases_treino",
    buscar: async (id) => {
      const fases = await db.faseTreino.findMany({
        where: { contrato_id: id },
        orderBy: { id: "asc" },
        select: { id: true, numero: true, data_inicio: true, criado_em: true, criador: { select: { nome: true } } },
      });
      return fases.map((f) => ({
        id: f.id,
        rotulo: `Fase ${f.numero}`,
        criado_em: f.criado_em,
        autor: f.criador.nome,
        resumo: `Aberta em ${formatarDiaCalendario(f.data_inicio)}`,
      }));
    },
  },
  {
    // RN-56
    tabela: "ajustes_fase",
    buscar: async (id) => {
      const ajustes = await db.ajusteFase.findMany({
        where: { fase: { contrato_id: id } },
        orderBy: { id: "asc" },
        select: { id: true, data: true, descricao: true, criado_em: true, criador: { select: { nome: true } }, fase: { select: { numero: true } } },
      });
      return ajustes.map((a) => ({
        id: a.id,
        rotulo: `Ajuste na Fase ${a.fase.numero}`,
        criado_em: a.criado_em,
        autor: a.criador.nome,
        resumo: `${formatarDiaCalendario(a.data)} · ${a.descricao}`,
      }));
    },
  },
  {
    // RN-59 a RN-62: parcelas geradas das partes (na venda ou na alteração).
    tabela: "parcelas",
    buscar: async (id) => {
      const parcelas = await db.parcela.findMany({
        where: { contrato_id: id },
        orderBy: { id: "asc" },
        select: {
          id: true,
          tipo: true,
          numero: true,
          total: true,
          valor: true,
          vencimento: true,
          criado_em: true,
          criador: { select: { nome: true } },
          condicao_pagamento: { select: { forma_pagamento: { select: { nome: true } } } },
        },
      });
      return parcelas.map((p) => ({
        id: p.id,
        rotulo: `Parcela ${p.condicao_pagamento.forma_pagamento.nome} ${p.tipo === "cobranca_estorno" ? "(cobrança de estorno)" : `${p.numero}/${p.total}`}`,
        criado_em: p.criado_em,
        autor: p.criador.nome,
        resumo: `${formatarMoeda(p.valor)} · vence em ${formatarDiaCalendario(p.vencimento)}`,
      }));
    },
  },
  {
    // RN-64 a RN-72: baixas e estornos.
    tabela: "recebimentos",
    buscar: async (id) => {
      const recebimentos = await db.recebimento.findMany({
        where: { parcela: { contrato_id: id } },
        orderBy: { id: "asc" },
        select: {
          id: true,
          tipo: true,
          data: true,
          valor: true,
          automatico: true,
          justificativa: true,
          criado_em: true,
          criador: { select: { nome: true } },
          forma_pagamento: { select: { nome: true } },
          parcela: { select: { numero: true, total: true } },
        },
      });
      const nome = { baixa: "Baixa", estorno: "Estorno", estorno_operadora: "Estorno da operadora" } as const;
      return recebimentos.map((r) => ({
        id: r.id,
        rotulo: `${nome[r.tipo]} ${r.forma_pagamento.nome} ${r.parcela.numero}/${r.parcela.total}`,
        criado_em: r.criado_em,
        autor: r.automatico ? "Sistema" : r.criador.nome,
        resumo: `${formatarMoeda(r.valor)} em ${formatarDiaCalendario(r.data)}${r.automatico ? " (quitação na origem)" : ""}${r.justificativa ? ` · motivo: ${r.justificativa}` : ""}`,
      }));
    },
  },
  {
    // RN-83, RN-84: pausa médica e retorno.
    tabela: "pausas",
    buscar: async (id) => {
      const pausas = await db.pausa.findMany({
        where: { contrato_id: id },
        orderBy: { id: "asc" },
        select: { id: true, inicio: true, motivo: true, criado_em: true, criador: { select: { nome: true } } },
      });
      return pausas.map((p) => ({
        id: p.id,
        rotulo: "Pausa médica",
        criado_em: p.criado_em,
        autor: p.criador.nome,
        resumo: `desde ${formatarDiaCalendario(p.inicio)} · motivo: ${p.motivo}`,
      }));
    },
  },
  {
    // RN-68 a RN-70: suspensão por inadimplência e reativação.
    tabela: "suspensoes",
    buscar: async (id) => {
      const suspensoes = await db.suspensaoContrato.findMany({
        where: { contrato_id: id },
        orderBy: { id: "asc" },
        select: { id: true, inicio: true, justificativa: true, criado_em: true, criador: { select: { nome: true } } },
      });
      return suspensoes.map((s) => ({
        id: s.id,
        rotulo: "Suspensão por inadimplência",
        criado_em: s.criado_em,
        autor: s.criador.nome,
        resumo: `desde ${formatarDiaCalendario(s.inicio)} · motivo: ${s.justificativa}`,
      }));
    },
  },
  {
    // RN-85: abandono (marcação manual) e volta.
    tabela: "abandonos",
    buscar: async (id) => {
      const abandonos = await db.abandono.findMany({
        where: { contrato_id: id },
        orderBy: { id: "asc" },
        select: { id: true, inicio: true, justificativa: true, criado_em: true, criador: { select: { nome: true } } },
      });
      return abandonos.map((a) => ({
        id: a.id,
        rotulo: "Abandono",
        criado_em: a.criado_em,
        autor: a.criador.nome,
        resumo: `constatado em ${formatarDiaCalendario(a.inicio)} · motivo: ${a.justificativa}`,
      }));
    },
  },
  {
    // RN-52
    tabela: "avaliacoes_posturais",
    buscar: async (id) => {
      const avaliacoes = await db.avaliacaoPostural.findMany({
        where: { contrato_id: id },
        orderBy: { id: "asc" },
        select: { id: true, data: true, alem_do_saldo: true, criado_em: true, criador: { select: { nome: true } }, fase: { select: { numero: true } } },
      });
      return avaliacoes.map((a) => ({
        id: a.id,
        rotulo: `Avaliação postural na Fase ${a.fase.numero}`,
        criado_em: a.criado_em,
        autor: a.criador.nome,
        resumo: `${formatarDiaCalendario(a.data)}${a.alem_do_saldo ? " (além do saldo)" : ""}`,
      }));
    },
  },
  ],
};

type EventoInterno = EventoHistorico & { instante: number };

export async function buscarHistorico(tabela: string, registroId: number): Promise<ResultadoHistorico> {
  await exigirUsuario();
  if (!ehTabelaComHistorico(tabela) || !Number.isInteger(registroId)) {
    return { erro: "Registro inválido." };
  }

  const configsFilho = FILHOS[tabela] ?? [];
  const [criacao, filhosPorConfig, formas] = await Promise.all([
    CRIACAO[tabela](registroId),
    Promise.all(configsFilho.map((c) => c.buscar(registroId))),
    configsFilho.length ? db.formaPagamento.findMany({ select: { id: true, nome: true } }) : Promise.resolve([]),
  ]);
  if (!criacao) return { erro: "Registro não encontrado." };
  // Chave "tabela:id": ids de tabelas diferentes podem coincidir.
  const filhos = configsFilho.flatMap((c, i) => filhosPorConfig[i]!.map((f) => ({ ...f, tabela: c.tabela })));
  const filhoPorChave = new Map(filhos.map((f) => [`${f.tabela}:${f.id}`, f]));
  const nomeForma = new Map(formas.map((f) => [String(f.id), f.nome]));

  const linhas = await db.auditoria.findMany({
    where: {
      OR: [
        { tabela, registro_id: registroId },
        ...configsFilho.map((c, i) => ({ tabela: c.tabela, registro_id: { in: filhosPorConfig[i]!.map((f) => f.id) } })),
      ],
    },
    orderBy: [{ data_hora: "asc" }, { id: "asc" }],
    select: {
      operacao_id: true,
      tabela: true,
      registro_id: true,
      campo: true,
      valor_anterior: true,
      valor_novo: true,
      data_hora: true,
      justificativa: true,
      autor_usuario: { select: { nome: true } },
    },
  });

  const campos: Record<string, DefinicaoCampo> = CAMPOS_POR_TABELA[tabela];
  // RN-08: o motivo de saída aparece pelo nome, não pelo código interno.
  const motivos = tabela === "contratos" ? await db.motivoSaida.findMany({ select: { id: true, nome: true } }) : [];
  const nomeMotivo = new Map(motivos.map((m) => [String(m.id), m.nome]));
  const nomesLead =
    tabela === "leads"
      ? {
          origem_id: new Map((await db.origemLead.findMany({ select: { id: true, nome: true } })).map((o) => [String(o.id), o.nome])),
          motivo_nao_fechamento_id: new Map((await db.motivoNaoFechamento.findMany({ select: { id: true, nome: true } })).map((o) => [String(o.id), o.nome])),
          call_plano_id: new Map((await db.plano.findMany({ select: { id: true, nome: true } })).map((o) => [String(o.id), o.nome])),
          call_temperatura: new Map([["quente", "Quente"], ["morno", "Morno"], ["frio", "Frio"]]),
        }
      : null;

  const porOperacao = new Map<string, EventoInterno>();
  const linhasFilhoCancelamento: Array<{ evento: EventoInterno; rotulo: string; cancelou: boolean }> = [];

  for (const l of linhas) {
    let evento = porOperacao.get(l.operacao_id);
    if (!evento) {
      evento = {
        chave: l.operacao_id,
        tipo: "alteracao",
        quando: formatarDataHora(l.data_hora),
        instante: l.data_hora.getTime(),
        autor: l.autor_usuario.nome,
        alteracoes: [],
        justificativa: l.justificativa,
      };
      porOperacao.set(l.operacao_id, evento);
    }
    const ehFilho = l.tabela !== tabela;
    if (!ehFilho) {
      if (l.campo === "cancelado_em") evento.tipo = l.valor_novo !== null ? "cancelamento" : "reversao";
      if (CAMPOS_OCULTOS_NO_HISTORICO.has(l.campo)) continue;
      const def = campos[l.campo];
      const nomeLead = nomesLead?.[l.campo as keyof typeof nomesLead];
      const valor = (v: string | null) =>
        v !== null && l.campo === "motivo_saida_id" ? (nomeMotivo.get(v) ?? v) : v !== null && nomeLead ? (nomeLead.get(v) ?? v) : formatar(v, def);
      evento.alteracoes.push({ campo: def?.rotulo ?? l.campo, antes: valor(l.valor_anterior), depois: valor(l.valor_novo) });
      continue;
    }
    // Linha de um registro-filho: rótulo prefixado ("Pagamento 2 · Valor").
    const filho = filhoPorChave.get(`${l.tabela}:${l.registro_id}`);
    const camposFilho: Record<string, DefinicaoCampo> = ehTabelaComHistorico(l.tabela) ? CAMPOS_POR_TABELA[l.tabela] : {};
    const prefixo = filho?.rotulo ?? `Item ${l.registro_id}`;
    if (l.campo === "cancelado_em") {
      linhasFilhoCancelamento.push({ evento, rotulo: prefixo, cancelou: l.valor_novo !== null });
      continue;
    }
    // Posição e justificativa própria são ruído aqui (o motivo já está no evento).
    if (CAMPOS_OCULTOS_NO_HISTORICO.has(l.campo) || l.campo === "cancelamento_justificativa" || l.campo === "ordem") continue;
    const def = camposFilho[l.campo];
    const formatarFilho = (v: string | null) => (l.campo === "forma_pagamento_id" && v !== null ? (nomeForma.get(v) ?? v) : formatar(v, def));
    evento.alteracoes.push({ campo: `${prefixo} · ${def?.rotulo ?? l.campo}`, antes: formatarFilho(l.valor_anterior), depois: formatarFilho(l.valor_novo) });
  }

  // Filho retirado/restaurado numa alteração comum aparece como tal; no
  // cancelamento/reversão do pai, já está implícito.
  for (const { evento, rotulo, cancelou } of linhasFilhoCancelamento) {
    if (evento.tipo === "alteracao") evento.alteracoes.push({ campo: rotulo, antes: cancelou ? "Incluído" : "Retirado", depois: cancelou ? "Retirado" : "Incluído" });
  }

  // Filhos incluídos depois da criação do pai (a criação não gera auditoria):
  // entram no evento da mesma transação, se houver, ou num evento próprio.
  const instanteCriacao = criacao.criado_em.getTime();
  for (const f of filhos) {
    const instante = f.criado_em.getTime();
    if (instante === instanteCriacao) continue; // veio com a venda
    const alteracao = { campo: f.rotulo, antes: "—", depois: f.resumo };
    const mesmoInstante = [...porOperacao.values()].find((e) => e.instante === instante);
    if (mesmoInstante) {
      mesmoInstante.alteracoes.push(alteracao);
    } else {
      // Chave com a tabela: ids de tabelas-filho diferentes coincidem.
      porOperacao.set(`filho-${f.tabela}-${f.id}`, {
        chave: `filho-${f.tabela}-${f.id}`,
        tipo: "alteracao",
        quando: formatarDataHora(f.criado_em),
        instante,
        autor: f.autor,
        alteracoes: [alteracao],
        justificativa: null,
      });
    }
  }

  const eventos: EventoInterno[] = [
    {
      chave: "criacao",
      tipo: "criacao",
      quando: formatarDataHora(criacao.criado_em),
      instante: instanteCriacao,
      autor: criacao.criador?.nome ?? "Sistema",
      alteracoes: [],
      justificativa: null,
    },
    ...porOperacao.values(),
  ];
  // Mais recente primeiro.
  eventos.sort((a, b) => b.instante - a.instante);
  return {
    eventos: eventos.map(({ chave, tipo, quando, autor, alteracoes, justificativa }) => ({ chave, tipo, quando, autor, alteracoes, justificativa })),
  };
}
