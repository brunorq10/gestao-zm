// Situação de um registro de cadastro: ativo, inativo (saiu de uso, RN-06,
// RN-12) ou cancelado (lançado por engano, RN-86). Vale para todo cadastro
// que tem as colunas `ativo` e `cancelado_em`.

export const SITUACOES = ["ativos", "inativos", "cancelados", "todos"] as const;
export type Situacao = (typeof SITUACOES)[number];

export const ROTULO_SITUACAO: Record<Situacao, string> = {
  ativos: "Ativos",
  inativos: "Inativos",
  cancelados: "Cancelados",
  todos: "Todos",
};

/** Filtro `where` compatível com qualquer model de cadastro. */
export function filtroSituacao(situacao: Situacao) {
  switch (situacao) {
    case "ativos":
      return { cancelado_em: null, ativo: true };
    case "inativos":
      return { cancelado_em: null, ativo: false };
    case "cancelados":
      return { cancelado_em: { not: null } };
    case "todos":
      return {};
  }
}

/** Resultado padrão das Server Actions de cadastro. */
export type ResultadoAcao<Campo extends string = string> =
  | { ok: true }
  | { ok: false; erro: string; campos?: Partial<Record<Campo, string>> };
