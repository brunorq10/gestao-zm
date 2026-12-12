export const ORDENS = ["nome", "email"] as const;
export type Ordem = (typeof ORDENS)[number];
export const DIRECOES = ["asc", "desc"] as const;
export type Direcao = (typeof DIRECOES)[number];

export type UsuarioLinha = {
  id: number;
  nome: string;
  email: string;
  ativo: boolean;
  troca_senha_obrigatoria: boolean;
  ultimo_acesso: string | null; // já formatado dd/MM/yyyy HH:mm
  cancelado_em: string | null;
  cancelamento_justificativa: string | null;
  /** É a conta de quem está vendo a tela. */
  eu: boolean;
};

export type AcessoLinha = {
  id: string;
  quando: string;
  sucesso: boolean;
  motivo: string | null;
  ip: string | null;
};

export const MOTIVO_FALHA: Record<string, string> = {
  senha_incorreta: "Senha incorreta",
  usuario_inexistente: "Usuário inexistente",
  usuario_inativo: "Usuário inativo",
};
