// Validação do lead (RN-13, RN-20). Mesmo esquema no formulário e no servidor.
import { z } from "zod";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { paisValido } from "@/lib/paises";
import { lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { normalizarWhatsapp } from "@/lib/regras/whatsapp";

export const esquemaLead = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome.").max(120, "Use até 120 caracteres."),
    whatsapp: z.string().trim().min(1, "Informe o WhatsApp."),
    pais: z.string().refine((p) => p === "" || paisValido(p), "País inválido."),
    email: z
      .string()
      .trim()
      .max(191, "Use até 191 caracteres.")
      .refine((e) => e === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e), "E-mail inválido."),
    origem_id: z.string().regex(/^\d+$/, "Escolha a origem.").transform(Number),
    data_entrada: z.string().transform((texto, ctx) => {
      const data = lerDiaCalendario(texto);
      if (!data) {
        ctx.addIssue({ code: "custom", message: "Informe a data de entrada." });
        return z.NEVER;
      }
      if (data > hojeEmSaoPaulo()) {
        ctx.addIssue({ code: "custom", message: "Não pode ser uma data futura." });
        return z.NEVER;
      }
      return data;
    }),
    // RN-20: só quando a origem é "Ex-aluna" (conferido no servidor).
    aluna_id: z.string().regex(/^\d*$/).transform((v) => (v ? Number(v) : null)),
    observacoes: z.string().trim().max(2000, "Use até 2000 caracteres."),
  })
  .transform((d, ctx) => {
    const pais = d.pais || "BR";
    const whatsapp = normalizarWhatsapp(d.whatsapp, pais);
    if (!whatsapp) {
      ctx.addIssue({
        code: "custom",
        path: ["whatsapp"],
        message: pais === "BR" ? "Use DDD + número (ex.: 27 99999-8888)." : "Fora do Brasil, comece com + e o código do país.",
      });
      return z.NEVER;
    }
    return { ...d, whatsapp, pais: d.pais || null, email: d.email || null, observacoes: d.observacoes || null };
  });

export type EntradaLead = z.input<typeof esquemaLead>;

export const LEAD_VAZIO = (hoje: string): EntradaLead => ({
  nome: "",
  whatsapp: "",
  pais: "BR",
  email: "",
  origem_id: "",
  data_entrada: hoje,
  aluna_id: "",
  observacoes: "",
});
