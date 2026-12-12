import { EsqueletoCartoes, EsqueletoFiltros, EsqueletoLista, EsqueletoTela } from "@/components/estrutura/esqueleto";

// Financeiro: resumos, filtros e a lista de parcelas.
export default function Carregando() {
  return (
    <EsqueletoTela>
      <EsqueletoCartoes quantidade={3} />
      <EsqueletoFiltros abas={6} />
      <EsqueletoLista itens={6} />
    </EsqueletoTela>
  );
}
