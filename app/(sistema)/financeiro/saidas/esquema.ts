// Formulários das saídas (04/12/2026). Validados na tela e de novo no servidor.
import Decimal from "decimal.js";
import { z } from "zod";
import { lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { lerValorMonetario } from "@/lib/regras/moeda";
import { FORMAS_DESPESA } from "./tipos";

const valor = z
  .string()
  .trim()
  .min(1, "Informe o valor.")
  .transform((t, ctx) => {
    const lido = lerValorMonetario(t);
    if (lido === null || new Decimal(lido).lte(0)) {
      ctx.addIssue({ code: "custom", message: "Valor inválido: use, por exemplo, 1.234,56." });
      return z.NEVER;
    }
    return new Decimal(lido);
  });

const dia = (mensagem: string) =>
  z.string().transform((t, ctx) => {
    const d = lerDiaCalendario(t);
    if (!d) {
      ctx.addIssue({ code: "custom", message: mensagem });
      return z.NEVER;
    }
    return d;
  });

const comum = {
  descricao: z.string().trim().min(1, "Informe a descrição.").max(120, "Use até 120 caracteres."),
  categoria_id: z.string().regex(/^\d+$/, "Escolha a categoria.").transform(Number),
  valor,
  forma: z.enum(FORMAS_DESPESA, { message: "Escolha a forma de pagamento." }),
  automatico: z.enum(["sim", "nao"], { message: "Informe se o pagamento é automático." }),
  observacao: z.string().trim().max(1000, "Use até 1000 caracteres."),
};

export const esquemaSaida = z
  .object({ ...comum, vencimento: dia("Informe o vencimento."), pago_em: z.string() })
  .transform((d, ctx) => {
    let pagoEm: Date | null = null;
    if (d.automatico === "nao" && d.pago_em.trim()) {
      pagoEm = lerDiaCalendario(d.pago_em);
      if (!pagoEm) {
        ctx.addIssue({ code: "custom", path: ["pago_em"], message: "Data inválida." });
        return z.NEVER;
      }
    }
    return {
      descricao: d.descricao,
      categoria_id: d.categoria_id,
      valor: d.valor,
      vencimento: d.vencimento,
      forma: d.forma,
      pagamento_automatico: d.automatico === "sim",
      pago_em: pagoEm,
      observacao: d.observacao || null,
    };
  });
export type EntradaSaida = z.input<typeof esquemaSaida>;

export const esquemaFixa = z
  .object({
    ...comum,
    dia_vencimento: z
      .string()
      .regex(/^\d{1,2}$/, "Dia de 1 a 31.")
      .transform(Number)
      .refine((n) => n >= 1 && n <= 31, "Dia de 1 a 31."),
    inicio: z.string().regex(/^\d{4}-\d{2}$/, "Informe o primeiro mês."),
  })
  .transform((d) => ({
    descricao: d.descricao,
    categoria_id: d.categoria_id,
    valor: d.valor,
    dia_vencimento: d.dia_vencimento,
    forma: d.forma,
    pagamento_automatico: d.automatico === "sim",
    inicio: new Date(`${d.inicio}-01T00:00:00Z`),
    observacao: d.observacao || null,
  }));
export type EntradaFixa = z.input<typeof esquemaFixa>;

/** Erros do Zod por campo, para destacar no formulário. */
export function camposComErro(e: z.ZodError): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const i of e.issues) {
    const k = String(i.path[0] ?? "");
    if (k && !campos[k]) campos[k] = i.message;
  }
  return campos;
}
