import { AbasTela } from "@/components/estrutura/abas-tela";

const ABAS = [
  { chave: "/financeiro/vendas", href: "/financeiro/vendas", rotulo: "Vendas" },
  { chave: "/financeiro/alunas", href: "/financeiro/alunas", rotulo: "Por aluno" },
  { chave: "/financeiro", href: "/financeiro", rotulo: "Parcelas" },
  { chave: "/financeiro/saidas", href: "/financeiro/saidas", rotulo: "Saídas" },
  // Fluxo de caixa por último (pedido de 04/12/2026): junta entradas e saídas.
  { chave: "/financeiro/fluxo", href: "/financeiro/fluxo", rotulo: "Fluxo de caixa" },
] as const;

// Navegação entre as telas do Financeiro (na barra superior, no computador).
export function AbasFinanceiro({ atual }: { atual: (typeof ABAS)[number]["href"] }) {
  return <AbasTela abas={ABAS} atual={atual} rotulo="Telas do Financeiro" />;
}
