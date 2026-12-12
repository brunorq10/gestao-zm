"use server";

import { atualizarSessao } from "@/lib/auth";
import { exigirUsuarioParaTrocarSenha } from "@/lib/auth/sessao";
import { conferirSenha, gerarHashSenha } from "@/lib/auth/senha";
import type { ResultadoAcao } from "@/lib/cadastro/situacao";
import { db, dbComo } from "@/lib/db";
import { esquemaTrocaSenha, type CampoTrocaSenha, type EntradaTrocaSenha } from "./esquema";

export async function trocarSenha(entrada: EntradaTrocaSenha): Promise<ResultadoAcao<CampoTrocaSenha>> {
  const usuario = await exigirUsuarioParaTrocarSenha();

  const validacao = esquemaTrocaSenha.safeParse(entrada);
  if (!validacao.success) {
    const campos: Partial<Record<CampoTrocaSenha, string>> = {};
    for (const p of validacao.error.issues) campos[p.path[0] as CampoTrocaSenha] ??= p.message;
    return { ok: false, erro: "Revise os campos destacados.", campos };
  }
  const { senha_atual, nova_senha } = validacao.data;

  const { senha_hash } = await db.usuario.findUniqueOrThrow({ where: { id: usuario.id }, select: { senha_hash: true } });
  if (!senha_hash) return { ok: false, erro: "Conta sem senha definida." };

  const obrigatoria = usuario.troca_senha_obrigatoria;
  if (!obrigatoria && !(await conferirSenha(senha_atual, senha_hash))) {
    return { ok: false, erro: "Revise os campos destacados.", campos: { senha_atual: "Senha atual incorreta." } };
  }
  if (await conferirSenha(nova_senha, senha_hash)) {
    const mensagem = obrigatoria ? "Escolha uma senha diferente da temporária." : "A nova senha precisa ser diferente da atual.";
    return { ok: false, erro: "Revise os campos destacados.", campos: { nova_senha: mensagem } };
  }

  // Auditado como qualquer alteração; o conteúdo da senha aparece como [oculto] (RN-88).
  // Troca da própria senha: as outras sessões dessa pessoa deixam de valer;
  // a sessão atual é reemitida logo em seguida e continua aberta.
  await dbComo(usuario.id).usuario.update({
    where: { id: usuario.id },
    data: { senha_hash: await gerarHashSenha(nova_senha), troca_senha_obrigatoria: false, sessoes_validas_desde: new Date() },
  });
  await atualizarSessao({});
  return { ok: true };
}
