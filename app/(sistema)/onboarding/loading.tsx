import { EsqueletoFiltros, EsqueletoTabela, EsqueletoTela } from "@/components/estrutura/esqueleto";

// Onboarding: filtros, busca e a tabela do checklist.
export default function Carregando() {
  return (
    <EsqueletoTela>
      <EsqueletoFiltros abas={3} />
      <EsqueletoTabela linhas={8} colunas={6} />
    </EsqueletoTela>
  );
}
