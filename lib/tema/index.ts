// Tema da interface (decisão de 01/10/2026): claro por padrão, escuro opcional.
// Preferência do navegador, guardada em cookie para o servidor já desenhar
// a página no tema certo (sem piscar no carregamento).
export type Tema = "claro" | "escuro";

export const COOKIE_TEMA = "tema";

export function lerTema(valor: string | undefined): Tema {
  return valor === "escuro" ? "escuro" : "claro";
}
