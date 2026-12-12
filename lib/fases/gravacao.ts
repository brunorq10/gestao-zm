import "server-only";

// Gravações de fases usadas por mais de um módulo (entrega do treino inicial
// no Onboarding e correções nas Fases). Sempre dentro de banco.transacao.
import type { DbAuditado } from "@/lib/db";
import { previsaoOriginal } from "@/lib/regras/fases";

type ContratoBase = { id: number; duracao_meses: number; intervalo_troca_semanas: number };

/**
 * RN-40, RN-45: a entrega do treino inicial abre a Fase 1 e grava a
 * previsão original de todas as fases da vigência (seção 18).
 */
export async function abrirPrimeiraFase(banco: DbAuditado, usuarioId: number, contrato: ContratoBase, primeiroTreino: Date) {
  // A call da entrega do treino inicial fica no onboarding (RN-41).
  await banco.faseTreino.create({ data: { contrato_id: contrato.id, numero: 1, data_inicio: primeiroTreino, criado_por: usuarioId } });
  await gravarPrevisaoOriginal(banco, usuarioId, contrato, primeiroTreino);
}

export async function gravarPrevisaoOriginal(banco: DbAuditado, usuarioId: number, contrato: ContratoBase, primeiroTreino: Date) {
  const fases = previsaoOriginal(primeiroTreino, contrato.duracao_meses, contrato.intervalo_troca_semanas);
  await banco.fasePrevisaoOriginal.createMany({
    data: fases.map((f) => ({ contrato_id: contrato.id, numero: f.numero, inicio_previsto: f.inicio, fim_previsto: f.fim, criado_por: usuarioId })),
  });
}

/** A previsão original não muda: quando a base dela estava errada, é cancelada (e regravada). */
export async function cancelarPrevisaoOriginal(banco: DbAuditado, contratoId: number, justificativa: string) {
  await banco.fasePrevisaoOriginal.updateMany({
    where: { contrato_id: contratoId, cancelado_em: null },
    data: { cancelado_em: new Date(), cancelamento_justificativa: justificativa },
  });
}
