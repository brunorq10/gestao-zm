// Auth.js com provedor Credentials (BRD seção 17). Roda no servidor Node.
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { db, registrarAcesso } from "@/lib/db";
import type { MotivoFalhaLogin } from "@/lib/generated/prisma/enums";
import { configuracaoAuth } from "./config";
import { conferirSenha, gastarTempoDeComparacao } from "./senha";

const credenciais = z.object({
  email: z.string().trim().toLowerCase().min(1).max(191),
  senha: z.string().min(1).max(200),
});

function origemDaRequisicao(request: Request) {
  // Em produção a aplicação fica atrás do Nginx (BRD seção 16).
  const encaminhado = request.headers.get("x-forwarded-for");
  return {
    ip: encaminhado?.split(",")[0]?.trim() || request.headers.get("x-real-ip"),
    userAgent: request.headers.get("user-agent"),
  };
}

export const { handlers, auth, signIn, signOut, unstable_update: atualizarSessao } = NextAuth({
  ...configuracaoAuth,
  providers: [
    Credentials({
      credentials: { email: {}, senha: {} },
      async authorize(dados, request) {
        const entrada = credenciais.safeParse(dados);
        if (!entrada.success) return null;
        const { email, senha } = entrada.data;

        const usuario = await db.usuario.findUnique({ where: { email } });

        let motivoFalha: MotivoFalhaLogin | null = null;
        if (!usuario || usuario.perfil === "sistema" || !usuario.senha_hash) {
          await gastarTempoDeComparacao(senha);
          motivoFalha = "usuario_inexistente";
        } else if (!(await conferirSenha(senha, usuario.senha_hash))) {
          motivoFalha = "senha_incorreta";
        } else if (!usuario.ativo || usuario.cancelado_em) {
          motivoFalha = "usuario_inativo";
        }

        // RN-90: registra sucesso e falha, com data e hora.
        const { ip, userAgent } = origemDaRequisicao(request);
        await registrarAcesso({
          emailInformado: email,
          usuarioId: usuario && usuario.perfil !== "sistema" ? usuario.id : null,
          motivoFalha,
          ip,
          userAgent,
        });

        if (motivoFalha || !usuario) return null;
        return {
          id: String(usuario.id),
          name: usuario.nome,
          email: usuario.email,
          perfil: usuario.perfil,
        };
      },
    }),
  ],
});
