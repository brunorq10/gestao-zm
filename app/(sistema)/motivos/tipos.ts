// Três listas fechadas com a mesma estrutura, numa tela com abas:
// motivos de saída (RN-08), de não fechamento (RN-10), origens de lead (RN-11)
// categorias de despesa (Saídas, 04/12/2026) e objeções da call (11/12/2026).
export const TIPOS = ["saida", "nao_fechamento", "origem", "objecao", "categoria_despesa"] as const;
export type TipoMotivo = (typeof TIPOS)[number];

export const CONFIG_TIPO = {
  saida: {
    aba: "Motivos de saída",
    descricao: "Por que o aluno sai. Registrado no encerramento de todo contrato.",
    tabela: "motivos_saida",
    justificativa: true,
  },
  nao_fechamento: {
    aba: "Motivos de não fechamento",
    descricao: "Por que o lead não fechou. Obrigatório ao marcar um lead como \"Não fechou\".",
    tabela: "motivos_nao_fechamento",
    justificativa: true,
  },
  origem: {
    aba: "Origens de lead",
    descricao: "De onde o lead veio. Obrigatória no cadastro do lead; base da conversão por origem.",
    tabela: "origens_lead",
    // RN-11 não pede justificativa para origem.
    justificativa: false,
  },
  objecao: {
    aba: "Objeções",
    descricao: "O que travou a decisão do lead na call. Marcadas no registro da call; base do indicador de objeções.",
    tabela: "objecoes",
    justificativa: false,
  },
  categoria_despesa: {
    aba: "Categorias de despesa",
    descricao: "Como as saídas do Financeiro são agrupadas. Obrigatória em todo lançamento de saída.",
    tabela: "categorias_despesa",
    justificativa: false,
  },
} as const satisfies Record<TipoMotivo, { aba: string; descricao: string; tabela: string; justificativa: boolean }>;

export const ORDENS = ["ordem", "nome"] as const;
export type Ordem = (typeof ORDENS)[number];
export const DIRECOES = ["asc", "desc"] as const;
export type Direcao = (typeof DIRECOES)[number];

export type MotivoLinha = {
  id: number;
  codigo: string;
  nome: string;
  exige_justificativa: boolean;
  ativo: boolean;
  cancelado_em: string | null; // já formatado dd/MM/yyyy HH:mm
  cancelamento_justificativa: string | null;
};
