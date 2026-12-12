// Colunas do quadro do funil (11/12/2026). Fora do componente de navegador
// para o servidor também poder usá-las.
import type { CorSituacao } from "@/components/estrutura/linha-do-tempo";

export const COLUNAS = ["novo", "call_agendada", "call_realizada", "follow_up"] as const;
export type Coluna = (typeof COLUNAS)[number];
export const ROTULO_COLUNA: Record<Coluna, string> = { novo: "Novo", call_agendada: "Call agendada", call_realizada: "Call realizada", follow_up: "Follow-up" };

export type CartaoLead = {
  id: number;
  nome: string;
  subtitulo: string;
  linha: string;
  detalhe: string;
  cor: CorSituacao;
  prazo: string | null;
  href: string;
  whatsapp: string;
  alunaVinculada: { id: number; nome: string } | null;
  motivoId: number | null;
};
