// Ordenação da listagem (valores aceitos na URL). "ordem" = ordem de
// exibição cadastrada, usada nas telas de venda.
export const ORDENS = ["ordem", "nome"] as const;
export type Ordem = (typeof ORDENS)[number];
export const DIRECOES = ["asc", "desc"] as const;
export type Direcao = (typeof DIRECOES)[number];

export type FormaPagamentoLinha = {
  id: number;
  codigo: string;
  nome: string;
  quitacao_na_origem: boolean;
  ativo: boolean;
  cancelado_em: string | null; // já formatado dd/MM/yyyy HH:mm
  cancelamento_justificativa: string | null;
};

// Texto explicativo do atributo, igual em todas as telas (RN-60, RN-61, RN-62).
export const COMPORTAMENTO = {
  sim: { rotulo: "Entrada única", detalhe: "Recebido de uma vez, já quitado. Não gera parcela a receber." },
  nao: { rotulo: "Parcelas mensais", detalhe: "Gera uma parcela por mês, com vencimento e baixa própria." },
} as const;
