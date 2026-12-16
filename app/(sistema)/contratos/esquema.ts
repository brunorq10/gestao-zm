// Validação da venda (RN-23 a RN-29, RN-59 a RN-62). Mesmo esquema no
// formulário e no servidor; o servidor ainda confere plano e formas no
// banco e grava as condições congeladas.
import Decimal from "decimal.js";
import { z } from "zod";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { lerValorMonetario } from "@/lib/regras/moeda";
import { totalDasParcelas, type ValorInformado } from "@/lib/regras/parcelas";

// Limites contra erro de digitação, não regra de negócio.
export const MAXIMO_PARTES = 10;
export const MAXIMO_PARCELAS = 60;

/** Total de uma parte ainda em digitação ("3360.00"); null se faltar dado válido. */
export function totalDaParte(p: { valor: string; quantidade_parcelas: string; valor_informado: ValorInformado }): string | null {
  const valor = lerValorMonetario(p.valor);
  if (valor === null || p.valor_informado === "total") return valor;
  const quantidade = p.quantidade_parcelas.trim();
  return /^\d+$/.test(quantidade) && Number(quantidade) >= 1 ? totalDasParcelas(valor, Number(quantidade)) : null;
}

function dia(obrigatorio: string, { passadoOuHoje }: { passadoOuHoje: boolean }) {
  return z.string().transform((texto, ctx) => {
    if (!texto) {
      ctx.addIssue({ code: "custom", message: obrigatorio });
      return z.NEVER;
    }
    const data = lerDiaCalendario(texto);
    if (!data || data.getUTCFullYear() < 2000) {
      ctx.addIssue({ code: "custom", message: "Data inválida." });
      return z.NEVER;
    }
    if (passadoOuHoje && data > hojeEmSaoPaulo()) {
      ctx.addIssue({ code: "custom", message: "Não pode ser uma data futura." });
      return z.NEVER;
    }
    return data;
  });
}

function dinheiro(obrigatorio: string) {
  return z.string().transform((texto, ctx) => {
    if (!texto.trim()) {
      ctx.addIssue({ code: "custom", message: obrigatorio });
      return z.NEVER;
    }
    const valor = lerValorMonetario(texto);
    if (valor === null) {
      ctx.addIssue({ code: "custom", message: "Valor inválido. Use o formato 3.200,00." });
      return z.NEVER;
    }
    return valor;
  });
}

const esquemaParte = z
  .object({
  /** Id da parte já gravada (edição); vazio para parte nova. */
  id: z.string(),
  forma_pagamento_id: z.string().regex(/^\d+$/, "Escolha a forma de pagamento.").transform(Number),
  /** O que foi digitado em `valor`: cada parcela ou o total (16/12/2026). */
  valor_informado: z.enum(["parcela", "total"]),
  valor: dinheiro("Informe o valor.").refine((v) => new Decimal(v).greaterThan(0), "O valor precisa ser maior que zero."),
  quantidade_parcelas: z
    .string()
    .regex(/^\d+$/, "Use um número inteiro.")
    .transform(Number)
    .refine((n) => n >= 1 && n <= MAXIMO_PARCELAS, `Entre 1 e ${MAXIMO_PARCELAS}.`),
  // À vista: data do pagamento. Parcelado: primeiro vencimento. Pode ser futura.
  data_primeiro_vencimento: dia("Informe a data.", { passadoOuHoje: false }),
  })
  // Daqui para a frente `valor` é sempre o total da parte (RN-25).
  .transform(({ valor_informado, ...p }) => ({ ...p, valor: valor_informado === "parcela" ? totalDasParcelas(p.valor, p.quantidade_parcelas) : p.valor }));

/**
 * @param valorPadraoDoPlano devolve o valor padrão do plano escolhido
 *   ("3200.00"), para exigir justificativa quando o vendido é diferente (RN-24).
 */
export function criarEsquemaContrato(valorPadraoDoPlano: (planoId: number) => string | null, { edicao }: { edicao: boolean }) {
  return z
    .object({
      plano_id: z.string().regex(/^\d+$/, "Escolha o plano.").transform(Number),
      valor_vendido: dinheiro("Informe o valor vendido."),
      valor_vendido_justificativa: z.string().trim().max(1000, "Use até 1000 caracteres."),
      data_fechamento: dia("Informe a data de fechamento.", { passadoOuHoje: true }),
      // RN-27, RN-93: vazio quando nada foi pago no ato — fica como pendência.
      data_primeiro_pagamento: z.string().transform((texto, ctx) => {
        if (!texto) return null;
        const data = lerDiaCalendario(texto);
        if (!data || data.getUTCFullYear() < 2000) {
          ctx.addIssue({ code: "custom", message: "Data inválida." });
          return z.NEVER;
        }
        if (data > hojeEmSaoPaulo()) {
          ctx.addIssue({ code: "custom", message: "Não pode ser uma data futura." });
          return z.NEVER;
        }
        return data;
      }),
      partes: z
        .array(esquemaParte)
        .min(1, "Informe pelo menos uma forma de pagamento.")
        .max(MAXIMO_PARTES, `Use no máximo ${MAXIMO_PARTES} partes.`),
      // Na edição, o motivo fica gravado na auditoria (decisão de 28/09/2026).
      motivo_alteracao: edicao
        ? z.string().trim().min(1, "Informe o motivo da alteração.").max(1000, "Use até 1000 caracteres.")
        : z.string(),
    })
    .superRefine((d, ctx) => {
      const padrao = valorPadraoDoPlano(d.plano_id);
      if (padrao === null) {
        ctx.addIssue({ code: "custom", path: ["plano_id"], message: "Escolha um plano ativo." });
        return;
      }
      if (!new Decimal(d.valor_vendido).equals(padrao) && !d.valor_vendido_justificativa) {
        ctx.addIssue({
          code: "custom",
          path: ["valor_vendido_justificativa"],
          message: "Valor diferente do padrão do plano: informe a justificativa.",
        });
      }
    });
}

export type EntradaContrato = z.input<ReturnType<typeof criarEsquemaContrato>>;
export type EntradaParte = EntradaContrato["partes"][number];

export function parteVazia(dataHoje: string): EntradaParte {
  return { id: "", forma_pagamento_id: "", valor: "", valor_informado: "parcela", quantidade_parcelas: "1", data_primeiro_vencimento: dataHoje };
}
