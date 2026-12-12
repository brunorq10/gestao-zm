import { z } from "zod";

export const esquemaUsuario = z.object({
  nome: z.string().trim().min(1, "Informe o nome.").max(120, "Use até 120 caracteres."),
  // Sempre em minúsculas (CHECK usuarios_email_minusculo): é o login.
  email: z.string().trim().toLowerCase().min(1, "Informe o e-mail.").max(191, "Use até 191 caracteres.").email("E-mail inválido."),
});

export type EntradaUsuario = z.input<typeof esquemaUsuario>;
export type CampoUsuario = keyof EntradaUsuario;

export const USUARIO_VAZIO: EntradaUsuario = { nome: "", email: "" };
