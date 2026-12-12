// Permissões por perfil (RN-94).
//
// Decisão de 27/09/2026: por enquanto existe um único perfil,
// `administrador`, com acesso total. Os perfis A/B/C da seção 2 do BRD
// entram quando forem necessários: novo valor no enum Perfil + entradas
// aqui. As telas e Server Actions já chamam `exigirPermissao`, então
// restringir depois não exige mexer nelas.
import type { Perfil } from "@/lib/generated/prisma/enums";

const PERMISSOES = {
  configurar_cadastros: [],
  // BRD seção 2, Perfil A: "cadastra aluna".
  gerir_alunas: [],
  // BRD seção 2, Perfil B: "registra venda e condição de pagamento".
  registrar_venda: [],
  // BRD seção 2, Perfil A: "controla checklist de onboarding; registra envio do treino inicial".
  gerir_onboarding: [],
  // BRD seção 2, Perfil A: "registra envio [...] de cada fase; registra avaliação postural; registra envio de dieta".
  gerir_fases: [],
  // BRD seção 2, Perfil B: "gera e dá baixa em parcelas; registra inadimplência".
  gerir_financeiro: [],
  // BRD seção 2, Perfil B: "vê [...] os indicadores consolidados" (seção 13).
  ver_indicadores: [],
  // BRD seção 2, Perfil A: "cadastra lead e registra call".
  gerir_comercial: [],
} as const satisfies Record<string, readonly Perfil[]>;

export type Permissao = keyof typeof PERMISSOES;

export function pode(perfil: Perfil, permissao: Permissao): boolean {
  if (perfil === "administrador") return true;
  return (PERMISSOES[permissao] as readonly Perfil[]).includes(perfil);
}
