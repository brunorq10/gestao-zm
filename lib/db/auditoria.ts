// Camada central de auditoria (RN-86, RN-88). Escrita uma vez, vale para o
// sistema inteiro — nenhuma tela grava auditoria por conta própria.
//
// Como usar:
//   const banco = dbComo(usuarioId);
//   await banco.plano.update({ where: { id }, data: { valor_padrao } });
//   await banco.transacao(async () => { ...várias escritas atômicas... });
//
// O que a extension garante:
//   - create/createMany: preenche criado_por.
//   - update/updateMany/upsert: lê o valor anterior, aplica, compara campo a
//     campo e grava em `auditoria` na MESMA transação; preenche alterado_em,
//     alterado_por e, ao cancelar, cancelado_por.
//   - delete/deleteMany: recusados (RN-86). Cancelar é um update.
//   - auditoria e registros_acesso: nenhuma escrita por aqui.
//
// Limites conhecidos (deliberados):
//   - Escrita aninhada (data: { relacao: { create/update/... } }) é recusada:
//     escaparia da auditoria. Use o id da chave estrangeira.
//   - SQL puro ($executeRaw) não passa por aqui. Não use para escrita.
//     As triggers do banco ainda impedem DELETE nessas tabelas.
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { Prisma } from "@/lib/generated/prisma/client";
import { prismaBase } from "./cliente";

type Cliente = Prisma.TransactionClient;
type Metodo = (args?: unknown) => Promise<unknown>;
type Registro = Record<string, unknown> & { id: number };
type Dados = Record<string, unknown>;

// Nome físico de cada tabela. Record sobre ModelName: um model novo sem
// entrada aqui não compila — ninguém esquece de auditar uma tabela nova.
const TABELAS: Record<Prisma.ModelName, string> = {
  Usuario: "usuarios",
  Plano: "planos",
  FormaPagamento: "formas_pagamento",
  MotivoSaida: "motivos_saida",
  MotivoNaoFechamento: "motivos_nao_fechamento",
  OrigemLead: "origens_lead",
  Aluna: "alunas",
  Contrato: "contratos",
  ContratoCondicaoPagamento: "contrato_condicoes_pagamento",
  Onboarding: "onboardings",
  FaseTreino: "fases_treino",
  FasePrevisaoOriginal: "fases_previsao_original",
  AjusteFase: "ajustes_fase",
  AvaliacaoPostural: "avaliacoes_posturais",
  Parcela: "parcelas",
  Recebimento: "recebimentos",
  SuspensaoContrato: "suspensoes",
  Abandono: "abandonos",
  Pausa: "pausas",
  Lead: "leads",
  InteracaoLead: "interacoes_lead",
  CategoriaDespesa: "categorias_despesa",
  DespesaFixa: "despesas_fixas",
  Despesa: "despesas",
  Prorrogacao: "prorrogacoes",
  Objecao: "objecoes",
  LeadObjecao: "leads_objecoes",
  DemandaConcluida: "demandas_concluidas",
  Auditoria: "auditoria",
  RegistroAcesso: "registros_acesso",
};

// Gravadas só por código interno (esta extension e o registro de login).
const SEM_ESCRITA_DIRETA: ReadonlySet<string> = new Set<Prisma.ModelName>([
  "Auditoria",
  "RegistroAcesso",
]);

const ESCRITAS: ReadonlySet<string> = new Set([
  "create",
  "createMany",
  "createManyAndReturn",
  "update",
  "updateMany",
  "updateManyAndReturn",
  "upsert",
  "delete",
  "deleteMany",
]);

// Metadados da própria alteração: já estão em autor/data_hora da auditoria.
const CAMPOS_NAO_AUDITADOS: ReadonlySet<string> = new Set(["alterado_em", "alterado_por"]);
// Registra que mudou, sem gravar o conteúdo.
const CAMPOS_OCULTOS: ReadonlySet<string> = new Set(["senha_hash"]);

const OPERACOES_DE_RELACAO = [
  "create",
  "createMany",
  "connect",
  "connectOrCreate",
  "disconnect",
  "update",
  "updateMany",
  "upsert",
  "delete",
  "deleteMany",
];

export class ErroOperacaoProibida extends Error {
  override name = "ErroOperacaoProibida";
}

// ---------------------------------------------------------------------------
// Transação: a extension abre uma por escrita auditada; `transacao()` permite
// agrupar várias. Dentro dela, toda operação (leitura inclusive) usa o mesmo
// cliente transacional. RepeatableRead garante que o "valor anterior" lido é
// o que de fato foi sobrescrito: escrita concorrente na mesma linha falha em
// vez de gerar auditoria errada.
//
// A transação também carrega a justificativa da operação, quando a regra
// exige uma (RN-58, RN-87): toda linha de auditoria gravada dentro dela a
// recebe.
// ---------------------------------------------------------------------------
// operacaoId: tudo o que é gravado numa mesma transação é uma única ação do
// usuário e aparece como um único evento no histórico (RN-89).
// instante: um único horário para tudo o que a ação grava (criado_em,
// alterado_em e data_hora da auditoria) — é o que permite reconhecer, no
// histórico, o que foi feito junto.
type Contexto = { tx: Cliente; operacaoId: string; instante: Date; justificativa?: string };

function instanteAtual(): Date {
  return transacaoAtual.getStore()?.instante ?? new Date();
}
const transacaoAtual = new AsyncLocalStorage<Contexto>();

export type OpcoesTransacao = {
  justificativa?: string;
  /** Limite da transação em ms (padrão do Prisma: 5000). Só para rotinas longas, como o seed. */
  tempoLimiteMs?: number;
};

function emTransacao<T>(fn: (tx: Cliente) => Promise<T>, opcoes: OpcoesTransacao = {}): Promise<T> {
  const atual = transacaoAtual.getStore();
  if (atual) {
    if (opcoes.justificativa === undefined) return fn(atual.tx);
    // Transação aninhada com justificativa própria: mesma transação, novo motivo.
    return transacaoAtual.run({ ...atual, justificativa: opcoes.justificativa }, () => fn(atual.tx));
  }
  return prismaBase.$transaction(
    (tx) => transacaoAtual.run({ tx, operacaoId: randomUUID(), instante: new Date(), justificativa: opcoes.justificativa }, () => fn(tx)),
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, ...(opcoes.tempoLimiteMs ? { timeout: opcoes.tempoLimiteMs, maxWait: opcoes.tempoLimiteMs } : {}) },
  );
}

function delegado(cliente: Cliente, model: string): Record<string, Metodo> {
  const chave = model.charAt(0).toLowerCase() + model.slice(1);
  return (cliente as unknown as Record<string, Record<string, Metodo>>)[chave]!;
}

// Fora de transação, segue o fluxo normal do Prisma; dentro, usa o cliente
// transacional para que a operação participe dela.
function executar(model: string, operacao: string, args: unknown, query: Metodo) {
  const tx = transacaoAtual.getStore()?.tx;
  return tx ? delegado(tx, model)[operacao]!(args) : query(args);
}

// ---------------------------------------------------------------------------
// Preenchimento de autoria
// ---------------------------------------------------------------------------
function recusarEscritaAninhada(model: string, dados: Dados) {
  for (const [campo, valor] of Object.entries(dados)) {
    if (
      valor !== null &&
      typeof valor === "object" &&
      !(valor instanceof Date) &&
      !Prisma.Decimal.isDecimal(valor) &&
      Object.keys(valor).some((k) => OPERACOES_DE_RELACAO.includes(k))
    ) {
      throw new ErroOperacaoProibida(
        `Escrita aninhada em ${model}.${campo} escaparia da auditoria. Grave pela chave estrangeira.`,
      );
    }
  }
}

function comAutoriaDeCriacao(model: string, dados: unknown, usuarioId: number): unknown {
  if (Array.isArray(dados)) return dados.map((d) => comAutoriaDeCriacao(model, d, usuarioId));
  const d = dados as Dados;
  recusarEscritaAninhada(model, d);
  return { ...d, criado_em: instanteAtual(), criado_por: usuarioId };
}

function comAutoriaDeAlteracao(model: string, dados: Dados, usuarioId: number): Dados {
  recusarEscritaAninhada(model, dados);
  const resultado: Dados = { ...dados, alterado_em: instanteAtual(), alterado_por: usuarioId };
  // Cancelar é um update: quem cancela é quem está gravando (RN-86).
  if (dados["cancelado_em"] != null) resultado["cancelado_por"] = usuarioId;
  return resultado;
}

// ---------------------------------------------------------------------------
// Diferença campo a campo
// ---------------------------------------------------------------------------
function serializar(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  if (valor instanceof Date) return valor.toISOString();
  if (Prisma.Decimal.isDecimal(valor)) return valor.toFixed();
  if (typeof valor === "object") return JSON.stringify(valor);
  return String(valor);
}

async function gravarAuditoria(
  tx: Cliente,
  model: string,
  pares: Array<[Registro, Registro]>,
  usuarioId: number,
) {
  const contexto = transacaoAtual.getStore();
  const operacao_id = contexto?.operacaoId ?? randomUUID();
  const justificativa = contexto?.justificativa?.trim() || null;
  const linhas: Prisma.AuditoriaCreateManyInput[] = [];
  for (const [antes, depois] of pares) {
    for (const campo of Object.keys(depois)) {
      if (CAMPOS_NAO_AUDITADOS.has(campo)) continue;
      const anterior = serializar(antes[campo]);
      const novo = serializar(depois[campo]);
      if (anterior === novo) continue;
      const oculto = CAMPOS_OCULTOS.has(campo);
      linhas.push({
        operacao_id,
        tabela: TABELAS[model as Prisma.ModelName],
        registro_id: depois.id,
        campo,
        valor_anterior: oculto && anterior !== null ? "[oculto]" : anterior,
        valor_novo: oculto && novo !== null ? "[oculto]" : novo,
        autor: usuarioId,
        data_hora: instanteAtual(),
        justificativa,
      });
    }
  }
  if (linhas.length > 0) await tx.auditoria.createMany({ data: linhas });
}

// ---------------------------------------------------------------------------
// Operações auditadas
// ---------------------------------------------------------------------------
type ArgsAtualizacao = {
  where: Dados;
  data: Dados;
  select?: unknown;
  include?: unknown;
  omit?: unknown;
};

async function atualizar(model: string, args: ArgsAtualizacao, usuarioId: number) {
  return emTransacao(async (tx) => {
    const d = delegado(tx, model);
    const antes = (await d.findUniqueOrThrow!({ where: args.where })) as Registro;
    const porId = { id: antes.id };
    await d.update!({ where: porId, data: comAutoriaDeAlteracao(model, args.data, usuarioId) });
    const depois = (await d.findUniqueOrThrow!({ where: porId })) as Registro;
    await gravarAuditoria(tx, model, [[antes, depois]], usuarioId);
    // Devolve no formato que o chamador pediu (select/include/omit).
    return d.findUniqueOrThrow!({
      where: porId,
      select: args.select,
      include: args.include,
      omit: args.omit,
    });
  });
}

async function atualizarVarios(
  model: string,
  args: { where?: Dados; data: Dados; limit?: number },
  usuarioId: number,
) {
  return emTransacao(async (tx) => {
    const d = delegado(tx, model);
    const antes = (await d.findMany!({ where: args.where, take: args.limit })) as Registro[];
    if (antes.length === 0) return { count: 0 };
    const ids = { id: { in: antes.map((r) => r.id) } };
    const resultado = await d.updateMany!({
      where: ids,
      data: comAutoriaDeAlteracao(model, args.data, usuarioId),
    });
    const depois = (await d.findMany!({ where: ids })) as Registro[];
    const depoisPorId = new Map(depois.map((r) => [r.id, r]));
    await gravarAuditoria(
      tx,
      model,
      antes.map((a) => [a, depoisPorId.get(a.id)!]),
      usuarioId,
    );
    return resultado;
  });
}

async function atualizarOuCriar(
  model: string,
  args: ArgsAtualizacao & { create: Dados; update: Dados },
  usuarioId: number,
) {
  return emTransacao(async (tx) => {
    const d = delegado(tx, model);
    const existente = await d.findUnique!({ where: args.where });
    if (existente) {
      return atualizar(model, { ...args, data: args.update }, usuarioId);
    }
    return d.create!({
      data: comAutoriaDeCriacao(model, args.create, usuarioId),
      select: args.select,
      include: args.include,
      omit: args.omit,
    });
  });
}

// ---------------------------------------------------------------------------
// Clientes expostos
// ---------------------------------------------------------------------------

/** Cliente de escrita. Toda escrita do sistema passa por aqui, com autor. */
export function dbComo(usuarioId: number) {
  return prismaBase.$extends({
    name: "auditoria",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!ESCRITAS.has(operation)) return executar(model, operation, args, query);

          if (SEM_ESCRITA_DIRETA.has(model)) {
            throw new ErroOperacaoProibida(`A tabela ${TABELAS[model]} não aceita escrita direta.`);
          }

          const a = args as Dados;
          switch (operation) {
            case "create":
            case "createMany":
            case "createManyAndReturn":
              return executar(
                model,
                operation,
                { ...a, data: comAutoriaDeCriacao(model, a["data"], usuarioId) },
                query,
              );
            case "update":
              return atualizar(model, a as ArgsAtualizacao, usuarioId);
            case "updateMany":
              return atualizarVarios(model, a as Parameters<typeof atualizarVarios>[1], usuarioId);
            case "upsert":
              return atualizarOuCriar(
                model,
                a as Parameters<typeof atualizarOuCriar>[1],
                usuarioId,
              );
            case "delete":
            case "deleteMany":
              throw new ErroOperacaoProibida(
                `RN-86: registros não são excluídos (${TABELAS[model]}). Cancele com justificativa.`,
              );
            default:
              // updateManyAndReturn: sem uso previsto; recusado até ser necessário.
              throw new ErroOperacaoProibida(`Operação ${operation} não suportada pela auditoria.`);
          }
        },
      },
    },
    client: {
      /** Agrupa várias operações numa transação única e auditada. */
      transacao<T>(fn: () => Promise<T>, opcoes?: OpcoesTransacao): Promise<T> {
        return emTransacao(() => fn(), opcoes);
      },
    },
  });
}

/** Cliente somente leitura. Qualquer escrita por ele é recusada. */
export const db = prismaBase.$extends({
  name: "somente-leitura",
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        if (ESCRITAS.has(operation)) {
          throw new ErroOperacaoProibida(
            `Escrita em ${TABELAS[model]} sem autor. Use dbComo(usuarioId) (RN-88).`,
          );
        }
        return executar(model, operation, args, query);
      },
    },
  },
});

export type DbAuditado = ReturnType<typeof dbComo>;
