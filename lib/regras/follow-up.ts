// Follow-up do lead (decisão do usuário, 11/12/2026). Funções puras.
//
// Cadência automática contada a partir da entrada no follow-up: contatos em
// 3, 7, 15 e 30 dias e, depois, um a cada 30 dias, até o lead fechar ou ser
// marcado como Perdido. A data sugerida pode ser mudada a cada contato.
// Datas são dias de calendário (meia-noite UTC), como em dia-calendario.ts.
import { diasCorridosEntre } from "./dias-uteis";

export const CADENCIA_INICIAL = [3, 7, 15, 30] as const;
export const INTERVALO_DEPOIS = 30;

const DIA_MS = 86_400_000;
export const somarDias = (data: Date, dias: number) => new Date(data.getTime() + dias * DIA_MS);

/** Dias após o início do follow-up em que cai o contato de índice `n` (0 = primeiro). */
export function diasDoContato(n: number): number {
  if (!Number.isInteger(n) || n < 0) throw new Error("Índice de contato inválido.");
  const ultimo = CADENCIA_INICIAL[CADENCIA_INICIAL.length - 1]!;
  return n < CADENCIA_INICIAL.length ? CADENCIA_INICIAL[n]! : ultimo + INTERVALO_DEPOIS * (n - CADENCIA_INICIAL.length + 1);
}

/**
 * Próximo contato sugerido: o marco seguinte aos contatos já feitos no
 * follow-up. Se esse marco já passou da data do último contato (contato
 * atrasado), pula para o primeiro marco depois dele.
 */
export function proximoFollowUp(inicio: Date, contatosFeitos: number, ultimoContato: Date | null): Date {
  let n = Math.max(0, contatosFeitos);
  let data = somarDias(inicio, diasDoContato(n));
  while (ultimoContato && data <= ultimoContato) data = somarDias(inicio, diasDoContato(++n));
  return data;
}

export type PrazoFollowUp = { prazo: "atrasado" | "hoje" | "em_dia"; dias: number };

/** Atrasado (vermelho), vence hoje (âmbar) ou em dia; `dias` é a distância até hoje. */
export function prazoFollowUp(proximo: Date, hoje: Date): PrazoFollowUp {
  const dias = diasCorridosEntre(hoje, proximo);
  if (dias < 0) return { prazo: "atrasado", dias: -dias };
  if (dias === 0) return { prazo: "hoje", dias: 0 };
  return { prazo: "em_dia", dias };
}
