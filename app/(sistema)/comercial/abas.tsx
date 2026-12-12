import { AbasTela } from "@/components/estrutura/abas-tela";

const ABAS = [
  { chave: "/comercial", href: "/comercial", rotulo: "Leads" },
  { chave: "/comercial/indicadores", href: "/comercial/indicadores", rotulo: "Indicadores" },
] as const;

// Abas do Comercial: o funil de leads e os indicadores do negócio (conversão,
// origem, renovação, novas × perdidas, motivos de saída — movidos para cá em
// 30/11/2026, quando o menu Indicadores saiu).
export function AbasComercial({ atual }: { atual: (typeof ABAS)[number]["href"] }) {
  return <AbasTela abas={ABAS} atual={atual} rotulo="Telas do Comercial" />;
}
