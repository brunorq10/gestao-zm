// Validação do cadastro de plano (RN-01). Usada no formulário e de novo
// no servidor — a tela nunca é a única barreira (RN-94).
import { z } from "zod";
import { lerValorMonetario } from "@/lib/regras/moeda";

// Limites contra erro de digitação, não regra de negócio.
function inteiro(nome: string, min: number, max: number) {
  return z
    .string()
    .trim()
    .min(1, `Informe ${nome}.`)
    .regex(/^\d+$/, "Use apenas números inteiros.")
    .transform(Number)
    .refine((n) => n >= min && n <= max, `Informe um valor entre ${min} e ${max}.`);
}

export const esquemaPlano = z.object({
  nome: z.string().trim().min(1, "Informe o nome do plano.").max(100, "Use até 100 caracteres."),
  duracao_meses: inteiro("a duração", 1, 120),
  valor_padrao: z
    .string()
    .trim()
    .min(1, "Informe o valor padrão.")
    .transform((texto, ctx) => {
      const valor = lerValorMonetario(texto);
      if (valor === null) {
        ctx.addIssue({ code: "custom", message: "Valor inválido. Use o formato 3.200,00." });
        return z.NEVER;
      }
      return valor;
    }),
  intervalo_troca_semanas: inteiro("o intervalo de troca", 1, 52),
  avaliacoes_posturais_incluidas: inteiro("a quantidade de avaliações", 0, 20),
  inclui_dieta: z.boolean(),
  inclui_call_entrega: z.boolean(),
  fotos_exigidas_onboarding: inteiro("a quantidade de fotos", 0, 50),
  bonus: z
    .string()
    .trim()
    .max(255, "Use até 255 caracteres.")
    .transform((v) => v || null),
});

/** Valores como estão no formulário (texto e sim/não). */
export type EntradaPlano = z.input<typeof esquemaPlano>;
export type CampoPlano = keyof EntradaPlano;

export const PLANO_VAZIO: EntradaPlano = {
  nome: "",
  duracao_meses: "",
  valor_padrao: "",
  intervalo_troca_semanas: "8", // RN-46: padrão de 8 semanas
  avaliacoes_posturais_incluidas: "",
  inclui_dieta: false,
  inclui_call_entrega: false,
  fotos_exigidas_onboarding: "",
  bonus: "",
};
