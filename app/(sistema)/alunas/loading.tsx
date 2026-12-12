import { EsqueletoFiltros, EsqueletoTabela, EsqueletoTela } from "@/components/estrutura/esqueleto";

// Lista de alunos: filtros, busca e a tabela.
export default function Carregando() {
  return (
    <EsqueletoTela>
      <EsqueletoFiltros abas={4} />
      <EsqueletoTabela linhas={10} colunas={5} />
    </EsqueletoTela>
  );
}
