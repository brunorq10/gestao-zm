import "server-only";
// Conta técnica "sistema" (criada pelo seed): autora do que o sistema grava
// sozinho, como os lançamentos mensais das despesas fixas.
import { db } from "./auditoria";

export const EMAIL_SISTEMA = "sistema@sistema.local";

let cache: number | null = null;

export async function idDoSistema(): Promise<number> {
  if (cache !== null) return cache;
  const u = await db.usuario.findUnique({ where: { email: EMAIL_SISTEMA }, select: { id: true } });
  if (!u) throw new Error('Conta "sistema" ausente: rode pnpm db:seed.');
  cache = u.id;
  return u.id;
}
