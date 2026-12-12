// Ordenação da listagem (valores aceitos na URL).
export const ORDENS = ["nome", "duracao_meses", "valor_padrao"] as const;
export type Ordem = (typeof ORDENS)[number];
export const DIRECOES = ["asc", "desc"] as const;
export type Direcao = (typeof DIRECOES)[number];

// Plano como chega ao navegador: sem Decimal nem Date (não serializáveis
// para componente cliente). Valor em texto com duas casas ("4800.00").
export type PlanoLinha = {
  id: number;
  nome: string;
  duracao_meses: number;
  valor_padrao: string;
  intervalo_troca_semanas: number;
  avaliacoes_posturais_incluidas: number;
  inclui_dieta: boolean;
  inclui_call_entrega: boolean;
  fotos_exigidas_onboarding: number;
  bonus: string | null;
  ativo: boolean;
  cancelado_em: string | null; // já formatado dd/MM/yyyy HH:mm
  cancelamento_justificativa: string | null;
};
