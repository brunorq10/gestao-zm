"use server";

// Cadastro de usuários (RN-12). Permissão conferida no servidor (RN-94);
// gravação pelo cliente auditado (RN-88), com a senha registrada como
// [oculto] no histórico.
import { revalidatePath } from "next/cache";
import { dbDaSessao } from "@/lib/auth/sessao";
import { gerarHashSenha, gerarSenhaTemporaria } from "@/lib/auth/senha";
import { esquemaJustificativa } from "@/lib/cadastro/esquemas";
import { DADOS_REVERSAO, reverterCancelamento } from "@/lib/cadastro/reverter";
import type { ResultadoAcao as ResultadoAcaoBase } from "@/lib/cadastro/situacao";
import type { DbAuditado } from "@/lib/db";
import { formatarDataHora } from "@/lib/formatacao";
import { esquemaUsuario, type CampoUsuario, type EntradaUsuario } from "./esquema";
import { MOTIVO_FALHA, type AcessoLinha } from "./tipos";

type ResultadoAcao = ResultadoAcaoBase<CampoUsuario>;
/** Senha temporária em texto: devolvida uma única vez, nunca gravada assim. */
type ResultadoComSenha = { ok: true; senha: string } | Extract<ResultadoAcao, { ok: false }>;

const CAMINHO = "/usuarios";
const NAO_ENCONTRADO = { ok: false, erro: "Usuário não encontrado." } as const;
const JA_CANCELADO = { ok: false, erro: "Este usuário foi cancelado e não pode mais ser alterado." } as const;
const PROPRIA_CONTA = { ok: false, erro: "Você não pode inativar nem cancelar a própria conta." } as const;
const ULTIMO_ADMIN = {
  ok: false,
  erro: "Este é o último administrador ativo. Cadastre ou reative outro antes, ou ninguém mais conseguirá entrar.",
} as const;

// A conta técnica "sistema" nunca é gerida por esta tela.
async function buscarGerenciavel(banco: DbAuditado, id: number) {
  const u = await banco.usuario.findUnique({
    where: { id },
    select: { perfil: true, ativo: true, cancelado_em: true },
  });
  return u && u.perfil !== "sistema" ? u : null;
}

async function ehUltimoAdministradorAtivo(banco: DbAuditado, id: number) {
  const outros = await banco.usuario.count({
    where: { perfil: "administrador", ativo: true, cancelado_em: null, NOT: { id } },
  });
  return outros === 0;
}

function errosDeCampo(issues: { path: PropertyKey[]; message: string }[]) {
  const campos: Partial<Record<CampoUsuario, string>> = {};
  for (const p of issues) campos[p.path[0] as CampoUsuario] ??= p.message;
  return { ok: false as const, erro: "Revise os campos destacados.", campos };
}

async function emailEmUso(banco: DbAuditado, email: string, exceto?: number) {
  // O e-mail é único na tabela inteira, inclusive entre cancelados (é o login).
  const outro = await banco.usuario.findUnique({ where: { email }, select: { id: true, cancelado_em: true } });
  if (!outro || outro.id === exceto) return null;
  return outro.cancelado_em ? "Este e-mail pertence a um usuário cancelado." : "Já existe um usuário com este e-mail.";
}

export async function criarUsuario(entrada: EntradaUsuario): Promise<ResultadoComSenha> {
  const { usuario, banco } = await dbDaSessao("configurar_cadastros");
  const v = esquemaUsuario.safeParse(entrada);
  if (!v.success) return errosDeCampo(v.error.issues);

  const senha = gerarSenhaTemporaria();
  const senha_hash = await gerarHashSenha(senha);

  const resultado = await banco.transacao(async (): Promise<ResultadoComSenha> => {
    const conflito = await emailEmUso(banco, v.data.email);
    if (conflito) return { ok: false, erro: "Revise os campos destacados.", campos: { email: conflito } };
    await banco.usuario.create({
      data: {
        ...v.data,
        perfil: "administrador", // perfil único por enquanto (decisão de 27/09/2026)
        senha_hash,
        troca_senha_obrigatoria: true,
        criado_por: usuario.id,
      },
    });
    return { ok: true, senha };
  });

  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}

export async function editarUsuario(id: number, entrada: EntradaUsuario): Promise<ResultadoAcao> {
  const { banco } = await dbDaSessao("configurar_cadastros");
  const v = esquemaUsuario.safeParse(entrada);
  if (!v.success) return errosDeCampo(v.error.issues);

  const resultado = await banco.transacao(async (): Promise<ResultadoAcao> => {
    const atual = await buscarGerenciavel(banco, id);
    if (!atual) return NAO_ENCONTRADO;
    if (atual.cancelado_em) return JA_CANCELADO;
    const conflito = await emailEmUso(banco, v.data.email, id);
    if (conflito) return { ok: false, erro: "Revise os campos destacados.", campos: { email: conflito } };
    await banco.usuario.update({ where: { id }, data: v.data });
    return { ok: true };
  });

  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}

/** Gera nova senha temporária e obriga a troca no próximo acesso. */
export async function redefinirSenha(id: number): Promise<ResultadoComSenha> {
  const { usuario, banco } = await dbDaSessao("configurar_cadastros");
  if (id === usuario.id) return { ok: false, erro: "Para a sua própria senha, use Trocar senha." };

  const senha = gerarSenhaTemporaria();
  const senha_hash = await gerarHashSenha(senha);

  const resultado = await banco.transacao(async (): Promise<ResultadoComSenha> => {
    const atual = await buscarGerenciavel(banco, id);
    if (!atual) return NAO_ENCONTRADO;
    if (atual.cancelado_em) return JA_CANCELADO;
    // Senha redefinida: as sessões abertas dessa pessoa deixam de valer.
    await banco.usuario.update({ where: { id }, data: { senha_hash, troca_senha_obrigatoria: true, sessoes_validas_desde: new Date() } });
    return { ok: true, senha };
  });

  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}

/** RN-12: usuário que sai é inativado, preservando a autoria do histórico. */
export async function alterarAtivacaoUsuario(id: number, ativo: boolean): Promise<ResultadoAcao> {
  const { usuario, banco } = await dbDaSessao("configurar_cadastros");
  if (id === usuario.id) return PROPRIA_CONTA;

  const resultado = await banco.transacao(async (): Promise<ResultadoAcao> => {
    const atual = await buscarGerenciavel(banco, id);
    if (!atual) return NAO_ENCONTRADO;
    if (atual.cancelado_em) return JA_CANCELADO;
    if (atual.ativo === ativo) return { ok: true };
    if (!ativo && (await ehUltimoAdministradorAtivo(banco, id))) return ULTIMO_ADMIN;
    // Inativar derruba as sessões abertas; reativar não as revive (entra de novo).
    await banco.usuario.update({ where: { id }, data: ativo ? { ativo } : { ativo, sessoes_validas_desde: new Date() } });
    return { ok: true };
  });

  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}

/** RN-86: usuário cadastrado por engano é cancelado com justificativa. */
export async function cancelarUsuario(id: number, justificativa: string): Promise<ResultadoAcao> {
  const { usuario, banco } = await dbDaSessao("configurar_cadastros");
  if (id === usuario.id) return PROPRIA_CONTA;
  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return { ok: false, erro: texto.error.issues[0]?.message ?? "Justificativa inválida." };

  const resultado = await banco.transacao(async (): Promise<ResultadoAcao> => {
    const atual = await buscarGerenciavel(banco, id);
    if (!atual) return NAO_ENCONTRADO;
    if (atual.cancelado_em) return JA_CANCELADO;
    if (atual.ativo && (await ehUltimoAdministradorAtivo(banco, id))) return ULTIMO_ADMIN;
    const agora = new Date();
    await banco.usuario.update({ where: { id }, data: { cancelado_em: agora, cancelamento_justificativa: texto.data, sessoes_validas_desde: agora } });
    return { ok: true };
  });

  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}

const ACESSOS_POR_PAGINA = 10;

/** RN-90: acessos (sucesso e falha) de um usuário, mais recentes primeiro, paginados. */
export async function buscarAcessos(
  usuarioId: number,
  pagina: number,
): Promise<{ itens: AcessoLinha[]; pagina: number; totalPaginas: number; total: number }> {
  const { banco } = await dbDaSessao("configurar_cadastros");
  const where = { usuario_id: usuarioId };
  const total = await banco.registroAcesso.count({ where });
  const totalPaginas = Math.max(1, Math.ceil(total / ACESSOS_POR_PAGINA));
  const atual = Math.min(Math.max(1, Math.trunc(pagina) || 1), totalPaginas);
  const registros = await banco.registroAcesso.findMany({
    where,
    orderBy: [{ data_hora: "desc" }, { id: "desc" }],
    skip: (atual - 1) * ACESSOS_POR_PAGINA,
    take: ACESSOS_POR_PAGINA,
  });
  return {
    itens: registros.map((r) => ({
      id: String(r.id),
      quando: formatarDataHora(r.data_hora),
      sucesso: r.sucesso,
      motivo: r.motivo_falha ? (MOTIVO_FALHA[r.motivo_falha] ?? r.motivo_falha) : null,
      ip: r.ip,
    })),
    pagina: atual,
    totalPaginas,
    total,
  };
}

/** Desfaz cancelamento feito por engano (decisão de 28/09/2026), com justificativa. */
export async function reverterCancelamentoUsuario(id: number, justificativa: string): Promise<ResultadoAcao> {
  const { banco } = await dbDaSessao("configurar_cadastros");
  const resultado = await reverterCancelamento({
    banco,
    justificativa,
    naoEncontrado: "Usuário não encontrado.",
    buscar: () => buscarGerenciavel(banco, id),
    // O e-mail é único na tabela inteira: continua deste usuário, sem conflito.
    limpar: () => banco.usuario.update({ where: { id }, data: DADOS_REVERSAO }),
  });
  if (resultado.ok) revalidatePath(CAMINHO);
  return resultado;
}
