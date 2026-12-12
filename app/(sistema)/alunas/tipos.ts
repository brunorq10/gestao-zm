import type { EstadoContrato } from "@/lib/generated/prisma/enums";

export const ORDENS = ["nome", "criado_em"] as const;
export type Ordem = (typeof ORDENS)[number];
export const DIRECOES = ["asc", "desc"] as const;
export type Direcao = (typeof DIRECOES)[number];

/** Linha da listagem: sem e-mail nem WhatsApp, CPF mascarado (RN-95). */
export type AlunaLinha = {
  id: number;
  nome: string;
  cpf_mascarado: string;
  pais: string;
  estado: string;
  cidade: string;
  contrato_atual: { plano: string; estado: EstadoContrato } | null;
  /** Datas do contrato atual, só para alunos ativos (pedido de 10/12/2026); dd/MM/yyyy. */
  datas: { contrato: string; primeiroTreino: string | null; encerramento: string | null } | null;
  cancelada: boolean;
};

// Nomes e cores dos estados ficam em lib (usados também no histórico).
export { COR_ESTADO, ROTULO_ESTADO } from "@/lib/estado-contrato";

/**
 * Status do aluno (decisão de 30/11/2026): o estado do contrato atual (o mais
 * recente não cancelado); sem contrato; ou "Cancelado" quando o próprio
 * cadastro foi cancelado por engano (RN-86: aparece na lista, não some).
 */
/** Sexo do aluno (04/12/2026); nulo nos cadastros anteriores. */
export const ROTULO_SEXO = { masculino: "Masculino", feminino: "Feminino" } as const;
export const rotuloSexo = (s: keyof typeof ROTULO_SEXO | null) => (s ? ROTULO_SEXO[s] : "Não informado");

export const STATUS_FILTRO = [
  "todos",
  "em_onboarding",
  "ativo",
  "pausado",
  "suspenso_inadimplencia",
  "abandonado",
  "encerrado",
  "cancelado_rescisao",
  "sem_contrato",
  "cancelado",
] as const;
export type StatusAluno = Exclude<(typeof STATUS_FILTRO)[number], "todos">;

export const ROTULO_STATUS: Record<StatusAluno, string> = {
  em_onboarding: "Em onboarding",
  ativo: "Ativo",
  pausado: "Pausado",
  suspenso_inadimplencia: "Suspenso",
  abandonado: "Abandonado",
  encerrado: "Encerrado",
  cancelado_rescisao: "Rescindido",
  sem_contrato: "Sem contrato",
  cancelado: "Cancelado",
};

export function statusDoAluno(cadastroCancelado: boolean, estadoContrato: EstadoContrato | null): StatusAluno {
  if (cadastroCancelado) return "cancelado";
  return estadoContrato ?? "sem_contrato";
}
