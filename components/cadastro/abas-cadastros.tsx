import { AbasTela } from "@/components/estrutura/abas-tela";

const ABAS = [
  { chave: "/planos", href: "/planos", rotulo: "Planos" },
  { chave: "/formas-pagamento", href: "/formas-pagamento", rotulo: "Formas de pagamento" },
  { chave: "/motivos", href: "/motivos", rotulo: "Motivos" },
  { chave: "/usuarios", href: "/usuarios", rotulo: "Usuários" },
] as const;

// Cadastros e Parâmetros (decisão de 30/11/2026): um item no menu e as
// quatro telas como abas na barra superior.
export function AbasCadastros({ atual }: { atual: (typeof ABAS)[number]["href"] }) {
  return <AbasTela abas={ABAS} atual={atual} rotulo="Cadastros e Parâmetros" />;
}
