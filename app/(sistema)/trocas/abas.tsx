import { AbasTela } from "@/components/estrutura/abas-tela";

const ABAS = [
  { chave: "/trocas/visao-geral", href: "/trocas/visao-geral", rotulo: "Visão geral" },
  { chave: "/trocas", href: "/trocas", rotulo: "Trocas" },
] as const;

// Abas de Trocas de treino: a fila de trocas e a visão geral da carteira
// (movida de Indicadores → Alunos em 30/11/2026).
export function AbasTrocas({ atual }: { atual: (typeof ABAS)[number]["href"] }) {
  return <AbasTela abas={ABAS} atual={atual} rotulo="Telas de Trocas de treino" />;
}
