import { z } from "zod";

/** Justificativa de cancelamento (RN-86, RN-87): obrigatória, não vazia. */
export const esquemaJustificativa = z
  .string()
  .trim()
  .min(1, "Informe a justificativa.")
  .max(1000, "Use até 1000 caracteres.");
