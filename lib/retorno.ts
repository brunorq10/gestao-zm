// "Voltar para onde veio": telas de detalhe recebem a origem em ?voltar=.
// Só caminhos internos conhecidos são aceitos — nunca redireciona para fora.

const ORIGENS: Array<{ prefixo: string; rotulo: string }> = [
  { prefixo: "/onboarding", rotulo: "Onboarding" },
  { prefixo: "/trocas", rotulo: "Trocas de treino" },
  { prefixo: "/financeiro", rotulo: "Financeiro" },
  { prefixo: "/comercial", rotulo: "Comercial" },
  { prefixo: "/alunas", rotulo: "Alunos" },
  // Por último: "/" casa com qualquer caminho no rótulo (e só aceita "/" ou "/?…").
  { prefixo: "/", rotulo: "Início" },
];

/** Caminho de volta validado, ou null se ausente/inválido. */
export function lerRetorno(valor: string | string[] | undefined): string | null {
  const v = Array.isArray(valor) ? valor[0] : valor;
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.includes("\\")) return null;
  return ORIGENS.some((o) => v === o.prefixo || v.startsWith(`${o.prefixo}?`) || v.startsWith(`${o.prefixo}/`)) ? v : null;
}

/** Nome da tela de origem para o botão de voltar. */
export function rotuloRetorno(caminho: string): string {
  return ORIGENS.find((o) => caminho.startsWith(o.prefixo))?.rotulo ?? "Voltar";
}

/** Acrescenta ?voltar= a um link, preservando a origem. */
export function comRetorno(href: string, retorno: string | null): string {
  if (!retorno) return href;
  return `${href}${href.includes("?") ? "&" : "?"}voltar=${encodeURIComponent(retorno)}`;
}
