import { z } from "zod";
import { TAMANHO_MINIMO_SENHA } from "@/lib/auth/senha-regras";

export const esquemaTrocaSenha = z
  .object({
    // Só exigida na troca voluntária; na troca da senha temporária o
    // usuário acabou de entrar com ela.
    senha_atual: z.string().max(200),
    nova_senha: z
      .string()
      .min(TAMANHO_MINIMO_SENHA, `Use pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`)
      .max(200, "Use até 200 caracteres."),
    confirmacao: z.string(),
  })
  .refine((d) => d.nova_senha === d.confirmacao, { path: ["confirmacao"], message: "A confirmação não confere com a nova senha." });

export type EntradaTrocaSenha = z.input<typeof esquemaTrocaSenha>;
export type CampoTrocaSenha = keyof EntradaTrocaSenha;
