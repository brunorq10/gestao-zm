// Parte da configuração do Auth.js sem banco e sem bcrypt (importável em
// qualquer ambiente). O provedor Credentials fica em ./index.ts; a barreira
// de login é o middleware.ts da raiz.
import type { DefaultSession, NextAuthConfig } from "next-auth";
import type { Perfil } from "@/lib/generated/prisma/enums";

declare module "next-auth" {
  interface User {
    perfil: Perfil;
  }
  interface Session {
    user: { id: string; perfil: Perfil; emitidoEm: number } & DefaultSession["user"];
  }
}

export const PAGINA_ENTRADA = "/entrar";
export const PAGINA_TROCA_SENHA = "/trocar-senha";

export const configuracaoAuth = {
  pages: { signIn: PAGINA_ENTRADA },
  // Credentials só funciona com sessão JWT no Auth.js. Decisão de 30/11/2026:
  // expira em 7 dias sem uso (renovada a cada 24 h de uso).
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
  providers: [],
  callbacks: {
    jwt({ token, user, trigger }) {
      if (user) {
        token["id"] = user.id;
        token["perfil"] = user.perfil;
      }
      // Instante de emissão: comparado com usuarios.sessoes_validas_desde.
      // "update" = a própria pessoa trocou a senha e continua logada.
      if (user || trigger === "update") token["emitidoEm"] = Date.now();
      return token;
    },
    // O token é Record<string, unknown>; o perfil aqui serve só à interface.
    // Permissão de verdade é relida do banco em lib/auth/sessao.ts.
    session({ session, token }) {
      session.user.id = String(token["id"]);
      session.user.perfil = token["perfil"] as Perfil;
      // Sessões antigas, de antes desta mudança, não têm o campo: valem como emitidas no iat.
      session.user.emitidoEm = Number(token["emitidoEm"] ?? (typeof token.iat === "number" ? token.iat * 1000 : 0));
      return session;
    },
  },
} satisfies NextAuthConfig;
