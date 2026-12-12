import { AbasTela } from "@/components/estrutura/abas-tela";

const ABAS = [
  { chave: "/alunas", href: "/alunas", rotulo: "Alunos" },
  { chave: "/alunas/indicadores", href: "/alunas/indicadores", rotulo: "Indicadores" },
] as const;

// Abas de Alunos (04/12/2026): a lista e os indicadores da carteira.
export function AbasAlunos({ atual }: { atual: (typeof ABAS)[number]["href"] }) {
  return <AbasTela abas={ABAS} atual={atual} rotulo="Telas de Alunos" />;
}
