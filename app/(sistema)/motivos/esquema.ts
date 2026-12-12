import { z } from "zod";

export const esquemaMotivo = z.object({
  nome: z.string().trim().min(1, "Informe o nome do motivo.").max(80, "Use até 80 caracteres."),
  // RN-08, RN-10: "Outro" exige texto. Quando marcado, quem registrar a
  // saída ou o não fechamento com este motivo precisa justificar.
  exige_justificativa: z.boolean(),
});

export type EntradaMotivo = z.input<typeof esquemaMotivo>;
export type CampoMotivo = keyof EntradaMotivo;

export const MOTIVO_VAZIO: EntradaMotivo = { nome: "", exige_justificativa: false };
