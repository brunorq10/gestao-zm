import { EsqueletoFiltros, EsqueletoTabela, EsqueletoTela } from "@/components/estrutura/esqueleto";

// Fila de trocas: filtros por situação, busca e a tabela de fases.
export default function Carregando() {
  return (
    <EsqueletoTela>
      <EsqueletoFiltros abas={5} />
      <EsqueletoTabela linhas={8} colunas={6} />
    </EsqueletoTela>
  );
}
