// Verificação de acesso no servidor (RN-94). Todo Server Action e toda
// página protegida começam por aqui — nunca confiar só na interface.
import { redirect } from "next/navigation";
import { db, dbComo } from "@/lib/db";
import { auth } from "./index";
import { PAGINA_ENTRADA, PAGINA_TROCA_SENHA } from "./config";
import { pode, type Permissao } from "./permissoes";

export class ErroSemPermissao extends Error {
  override name = "ErroSemPermissao";
}

/**
 * Usuário logado, relido do banco a cada chamada: inativação e mudança de
 * perfil valem na hora, não quando o token expirar (RN-12, RN-91).
 * Devolve null se não houver sessão ou se o usuário não puder mais entrar.
 */
export async function usuarioAtual() {
  const sessao = await auth();
  const id = Number(sessao?.user?.id);
  if (!Number.isInteger(id)) return null;

  const usuario = await db.usuario.findUnique({
    where: { id },
    select: { id: true, nome: true, email: true, perfil: true, ativo: true, cancelado_em: true, troca_senha_obrigatoria: true, sessoes_validas_desde: true },
  });
  if (!usuario || !usuario.ativo || usuario.cancelado_em || usuario.perfil === "sistema") {
    return null;
  }
  // Sessão emitida antes do corte (inativação, cancelamento, troca de senha): não vale mais.
  const { sessoes_validas_desde: corte, ...dados } = usuario;
  if (corte && (sessao?.user?.emitidoEm ?? 0) < corte.getTime()) return null;
  return dados;
}

export type UsuarioAtual = NonNullable<Awaited<ReturnType<typeof usuarioAtual>>>;

/**
 * Usuário logado e com senha definitiva. Com senha temporária pendente de
 * troca, toda página e ação protegida leva à tela de troca — no servidor,
 * não só na interface (RN-94).
 */
export async function exigirUsuario(): Promise<UsuarioAtual> {
  const usuario = await usuarioAtual();
  if (!usuario) redirect(PAGINA_ENTRADA);
  if (usuario.troca_senha_obrigatoria) redirect(PAGINA_TROCA_SENHA);
  return usuario;
}

/** Única verificação que aceita senha temporária: a da própria tela de troca. */
export async function exigirUsuarioParaTrocarSenha(): Promise<UsuarioAtual> {
  const usuario = await usuarioAtual();
  if (!usuario) redirect(PAGINA_ENTRADA);
  return usuario;
}

export async function exigirPermissao(permissao: Permissao) {
  const usuario = await exigirUsuario();
  if (!pode(usuario.perfil, permissao)) {
    throw new ErroSemPermissao(`Perfil ${usuario.perfil} não pode: ${permissao}.`);
  }
  return usuario;
}

/** Cliente de escrita auditado em nome do usuário logado (RN-88). */
export async function dbDaSessao(permissao?: Permissao) {
  const usuario = permissao ? await exigirPermissao(permissao) : await exigirUsuario();
  return { usuario, banco: dbComo(usuario.id) };
}
