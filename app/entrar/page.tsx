import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TelaAcesso } from "@/components/estrutura/tela-acesso";
import { usuarioAtual } from "@/lib/auth/sessao";
import { destinoSeguro } from "./esquema";
import { FormularioEntrada } from "./formulario-entrada";

export const metadata: Metadata = { title: "Entrar — Método ZM" };

type Props = { searchParams: Promise<{ callbackUrl?: string }> };

export default async function PaginaEntrada({ searchParams }: Props) {
  const { callbackUrl } = await searchParams;
  const destino = destinoSeguro(callbackUrl ? caminhoInterno(callbackUrl) : null);

  // Consulta o banco, não só o token: usuário inativado com sessão aberta
  // fica aqui, em vez de ir e voltar entre /entrar e o início.
  if (await usuarioAtual()) redirect(destino);

  return (
    <TelaAcesso titulo="Entrar" descricao="Sistema de gestão. Entre com seu e-mail e senha.">
      <FormularioEntrada destino={destino} />
    </TelaAcesso>
  );
}

// O Auth.js manda a URL completa em callbackUrl. Só o caminho é usado —
// o domínio é descartado, então não há como redirecionar para fora.
function caminhoInterno(url: string): string | null {
  try {
    const u = new URL(url, "http://interno");
    return `${u.pathname}${u.search}`;
  } catch {
    return null;
  }
}
