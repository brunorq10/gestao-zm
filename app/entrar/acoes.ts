"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth";
import { destinoSeguro, esquemaEntrada, type DadosEntrada } from "./esquema";

export type ResultadoEntrada = { erro: string } | undefined;

export async function entrar(dados: DadosEntrada, destino: string): Promise<ResultadoEntrada> {
  const entrada = esquemaEntrada.safeParse(dados);
  if (!entrada.success) return { erro: "Preencha e-mail e senha." };

  try {
    // Em caso de sucesso, signIn lança o redirecionamento do Next.
    await signIn("credentials", {
      email: entrada.data.email,
      senha: entrada.data.senha,
      redirectTo: destinoSeguro(destino),
    });
  } catch (erro) {
    // Mensagem única para e-mail inexistente, senha errada ou usuário
    // inativo: a tela não revela quais e-mails estão cadastrados.
    // O motivo real fica em registros_acesso (RN-90).
    if (erro instanceof AuthError) return { erro: "E-mail ou senha incorretos." };
    throw erro;
  }
}
