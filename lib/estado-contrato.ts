// Nomes e cores dos estados do contrato (RN-30), iguais em todas as telas
// e no histórico. "cancelado_rescisao" aparece como "Rescindido" (decisão de
// 28/09/2026), para não confundir com cancelar o registro (RN-35).
import type { EstadoContrato } from "@/lib/generated/prisma/enums";

export const ROTULO_ESTADO: Record<EstadoContrato, string> = {
  em_onboarding: "Em onboarding",
  ativo: "Ativo",
  pausado: "Pausado",
  suspenso_inadimplencia: "Suspenso",
  encerrado: "Encerrado",
  cancelado_rescisao: "Rescindido",
  abandonado: "Abandonado",
};

// Cor com significado fixo (BRD seção 14): positivo = contrato ativo;
// crítico = suspenso; inativo = fora de operação; neutro = em andamento.
export const COR_ESTADO: Record<EstadoContrato, "neutro" | "positivo" | "critico" | "inativo"> = {
  em_onboarding: "neutro",
  ativo: "positivo",
  pausado: "inativo",
  suspenso_inadimplencia: "critico",
  encerrado: "inativo",
  cancelado_rescisao: "inativo",
  abandonado: "inativo",
};
