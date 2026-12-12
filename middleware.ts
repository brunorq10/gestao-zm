// Primeira barreira: exige login em todas as rotas (RN-94).
// A permissão por perfil é verificada no servidor, em lib/auth/sessao.ts.
//
// Só LÊ o token de sessão (getToken) — não usa o middleware do Auth.js, que
// regrava o cookie de sessão a cada requisição. Com ele, um pré-carregamento
// de link que respondesse depois do "Sair" ressuscitava a sessão apagada.
// Efeito: a sessão expira no prazo fixo do login (30 dias), sem renovação.
import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { PAGINA_ENTRADA } from "@/lib/auth/config";

export default async function middleware(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith(PAGINA_ENTRADA)) return NextResponse.next();

  // Atrás do Nginx (produção) o cookie pode ser o "__Secure-": tenta os dois nomes.
  const secret = process.env.AUTH_SECRET;
  const token = (await getToken({ req, secret, secureCookie: true })) ?? (await getToken({ req, secret, secureCookie: false }));
  if (token) return NextResponse.next();

  const entrada = new URL(PAGINA_ENTRADA, req.nextUrl.origin);
  entrada.searchParams.set("callbackUrl", `${req.nextUrl.pathname}${req.nextUrl.search}`);
  return NextResponse.redirect(entrada);
}

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};
