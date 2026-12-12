import { z } from "zod";

// Mesmo formato usado pelo Credentials em lib/auth (validado de novo lá).
export const esquemaEntrada = z.object({
  email: z.string().trim().min(1, "Informe o e-mail.").max(191).email("E-mail inválido."),
  senha: z.string().min(1, "Informe a senha.").max(200),
});

export type DadosEntrada = z.infer<typeof esquemaEntrada>;

/** Só aceita caminho interno, para não virar redirecionamento aberto. */
export function destinoSeguro(destino: string | undefined | null): string {
  if (!destino || !destino.startsWith("/") || destino.startsWith("//") || destino.startsWith("/\\")) {
    return "/";
  }
  return destino.startsWith("/entrar") ? "/" : destino;
}
