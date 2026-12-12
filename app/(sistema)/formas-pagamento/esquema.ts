// Validação do cadastro de forma de pagamento (RN-07, RN-59).
import { z } from "zod";

export const esquemaFormaPagamento = z.object({
  nome: z.string().trim().min(1, "Informe o nome da forma de pagamento.").max(80, "Use até 80 caracteres."),
  // Obrigatório e sem valor pré-marcado: decide entrada única x parcela
  // mensal (RN-60, RN-61). Escolha consciente, nunca padrão.
  quitacao_na_origem: z
    .enum(["sim", "nao", ""])
    .refine((v) => v !== "", "Escolha se a forma de pagamento quita na origem.")
    .transform((v) => v === "sim"),
});

export type EntradaFormaPagamento = z.input<typeof esquemaFormaPagamento>;
export type CampoFormaPagamento = keyof EntradaFormaPagamento;

export const FORMA_VAZIA: EntradaFormaPagamento = { nome: "", quitacao_na_origem: "" };
