import { EsqueletoFiltros, EsqueletoTabela, EsqueletoTela } from "@/components/estrutura/esqueleto";

// Comercial: etapas do funil, busca e a tabela de leads.
export default function Carregando() {
  return (
    <EsqueletoTela>
      <EsqueletoFiltros abas={5} />
      <EsqueletoTabela linhas={8} colunas={5} />
    </EsqueletoTela>
  );
}
