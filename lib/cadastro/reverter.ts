// Reverter cancelamento de registro (decisão de 28/09/2026, em todos os
// cadastros). Limpa as colunas de cancelamento; a auditoria guarda o
// cancelamento anterior (data, autor, justificativa) e a justificativa da
// reversão — nada se perde (RN-86, RN-87, RN-88).
import "server-only";
import type { DbAuditado } from "@/lib/db";
import { esquemaJustificativa } from "./esquemas";
import type { ResultadoAcao } from "./situacao";

type Passos = {
  banco: DbAuditado;
  justificativa: string;
  /** Lê o registro (dentro da transação). */
  buscar: () => Promise<{ cancelado_em: Date | null } | null>;
  /** Limpa as colunas de cancelamento. */
  limpar: () => Promise<unknown>;
  /** Conflito que impede voltar a valer (ex.: nome repetido); mensagem ou null. */
  conflito?: () => Promise<string | null>;
  naoEncontrado: string;
};

export const DADOS_REVERSAO = {
  cancelado_em: null,
  cancelado_por: null,
  cancelamento_justificativa: null,
} as const;

export async function reverterCancelamento(p: Passos): Promise<ResultadoAcao> {
  const texto = esquemaJustificativa.safeParse(p.justificativa);
  if (!texto.success) return { ok: false, erro: texto.error.issues[0]?.message ?? "Justificativa inválida." };

  return p.banco.transacao(
    async (): Promise<ResultadoAcao> => {
      const atual = await p.buscar();
      if (!atual) return { ok: false, erro: p.naoEncontrado };
      if (!atual.cancelado_em) return { ok: false, erro: "Este registro não está cancelado." };
      const conflito = await p.conflito?.();
      if (conflito) return { ok: false, erro: conflito };
      await p.limpar();
      return { ok: true };
    },
    { justificativa: texto.data },
  );
}
