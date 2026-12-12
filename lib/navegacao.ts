// Menu principal, em grupos. Cada módulo entra aqui quando sua primeira
// tela existir — item sem tela levaria a um 404.
// RN-94: o item só aparece se o perfil tiver a permissão; grupo sem
// nenhum item visível não aparece.
import type { Permissao } from "@/lib/auth/permissoes";

export type IconeMenu = "inicio" | "comercial" | "alunas" | "onboarding" | "trocas" | "financeiro" | "cadastros";

export type ItemMenu = {
  rotulo: string;
  href: string;
  /** Endereços que contam como esta tela no menu (padrão: o próprio href). */
  prefixos?: readonly string[];
  icone: IconeMenu;
  permissao?: Permissao;
  /** Pendências que exigem ação já (preenchido no layout, a cada requisição). */
  contador?: { valor: number; descricao: string };
};

export type GrupoMenu = {
  /** null = itens soltos, sem título de grupo. */
  rotulo: string | null;
  itens: readonly ItemMenu[];
};

export const CATEGORIA_CADASTROS = "Cadastros e Parâmetros";

export const MENU: readonly GrupoMenu[] = [
  {
    rotulo: null,
    itens: [
      { rotulo: "Início", href: "/", icone: "inicio" },
      { rotulo: "Comercial", href: "/comercial", icone: "comercial", permissao: "gerir_comercial" },
      { rotulo: "Alunos", href: "/alunas", icone: "alunas", permissao: "gerir_alunas" },
      { rotulo: "Onboarding", href: "/onboarding", icone: "onboarding", permissao: "gerir_onboarding" },
      { rotulo: "Trocas de treino", href: "/trocas/visao-geral", prefixos: ["/trocas"], icone: "trocas", permissao: "gerir_fases" },
      { rotulo: "Financeiro", href: "/financeiro/vendas", prefixos: ["/financeiro"], icone: "financeiro", permissao: "gerir_financeiro" },
      // Decisão de 30/11/2026: um item só; Planos, Formas de pagamento,
      // Motivos e Usuários viram abas na barra superior (ABAS_CADASTROS).
      {
        rotulo: CATEGORIA_CADASTROS,
        href: "/planos",
        prefixos: ["/planos", "/formas-pagamento", "/motivos", "/usuarios"],
        icone: "cadastros",
        permissao: "configurar_cadastros",
      },
    ],
  },
];

// Menu lateral recolhido (só ícones) no computador. Preferência do
// navegador, em cookie, para o servidor já desenhar a moldura certa.
export const COOKIE_MENU = "menu";

export function lerMenuRecolhido(valor: string | undefined): boolean {
  return valor === "recolhido";
}
