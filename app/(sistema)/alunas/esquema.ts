// Cadastro da aluna (RN-21 + decisão de 28/09/2026: estado, cidade e data de
// nascimento também obrigatórios). Validado no formulário e de novo no
// servidor, que ainda confere o município contra a lista do IBGE.
import { z } from "zod";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { paisValido } from "@/lib/paises";
import { cpfValido, limparCpf } from "@/lib/regras/cpf";
import { lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { normalizarWhatsapp } from "@/lib/regras/whatsapp";
import { ufValida } from "@/lib/ufs";

export const esquemaAluna = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome.").max(120, "Use até 120 caracteres."),
    cpf: z
      .string()
      .trim()
      .min(1, "Informe o CPF.")
      .refine(cpfValido, "CPF inválido. Confira os números.")
      .transform(limparCpf),
    email: z.string().trim().toLowerCase().min(1, "Informe o e-mail.").max(191, "Use até 191 caracteres.").email("E-mail inválido."),
    data_nascimento: z
      .string()
      .min(1, "Informe a data de nascimento.")
      .transform((texto, ctx) => {
        const data = lerDiaCalendario(texto);
        if (!data || data.getUTCFullYear() < 1900) {
          ctx.addIssue({ code: "custom", message: "Data inválida." });
          return z.NEVER;
        }
        if (data > hojeEmSaoPaulo()) {
          ctx.addIssue({ code: "custom", message: "A data de nascimento não pode ser futura." });
          return z.NEVER;
        }
        return data;
      }),
    // 04/12/2026: obrigatório no cadastro (indicadores de Alunos).
    sexo: z.enum(["masculino", "feminino", ""]).refine((v) => v !== "", "Escolha o sexo."),
    pais: z.string().refine(paisValido, "Escolha o país."),
    // Preenchidos no próprio campo, para o erro aparecer junto com os demais.
    // No Brasil a tela põe em `cidade` o nome escolhido na lista, e o
    // servidor o troca pelo nome oficial do código IBGE.
    estado: z.string().trim().min(1, "Informe o estado.").max(60, "Use até 60 caracteres."),
    cidade: z.string().trim().min(1, "Informe a cidade.").max(120, "Use até 120 caracteres."),
    cidade_ibge: z.string(),
    // Checagem básica aqui (aparece junto com os demais erros); a que depende
    // do país roda no final, quando os outros campos já são válidos.
    whatsapp: z
      .string()
      .trim()
      .min(1, "Informe o WhatsApp.")
      .refine((v) => {
        const digitos = v.replace(/\D/g, "").length;
        return digitos >= 8 && digitos <= 15;
      }, "Número incompleto. Use DDD + número, ou o código do país."),
  })
  .superRefine((d, ctx) => {
    // Endereço conforme o país: no Brasil, listas oficiais; fora, texto.
    if (d.pais === "BR") {
      if (!ufValida(d.estado)) ctx.addIssue({ code: "custom", path: ["estado"], message: "Escolha o estado." });
      if (!/^\d{7}$/.test(d.cidade_ibge)) ctx.addIssue({ code: "custom", path: ["cidade"], message: "Escolha a cidade da lista." });
    }
  })
  .transform((d, ctx) => {
    const whatsapp = normalizarWhatsapp(d.whatsapp, d.pais);
    if (!whatsapp) {
      ctx.addIssue({
        code: "custom",
        path: ["whatsapp"],
        message:
          d.pais === "BR"
            ? "Número inválido. Use DDD + número, ex.: (27) 99999-8888."
            : "Número inválido. Inclua o código do país, ex.: +351 912 345 678.",
      });
      return z.NEVER;
    }
    const noBrasil = d.pais === "BR";
    return {
      nome: d.nome,
      cpf: d.cpf,
      email: d.email,
      data_nascimento: d.data_nascimento,
      sexo: d.sexo as "masculino" | "feminino",
      pais: d.pais,
      estado: d.estado,
      // No Brasil o servidor substitui pelo nome oficial do código IBGE.
      cidade: d.cidade,
      cidade_ibge: noBrasil ? Number(d.cidade_ibge) : null,
      whatsapp,
    };
  });

export type EntradaAluna = z.input<typeof esquemaAluna>;
export type CampoAluna = keyof EntradaAluna;

export const ALUNA_VAZIA: EntradaAluna = {
  nome: "",
  cpf: "",
  email: "",
  data_nascimento: "",
  sexo: "",
  pais: "BR",
  estado: "",
  cidade: "",
  cidade_ibge: "",
  whatsapp: "",
};
