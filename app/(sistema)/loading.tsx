import { EsqueletoCartoes, EsqueletoTabela, EsqueletoTela } from "@/components/estrutura/esqueleto";

// Esqueleto genérico das telas do sistema enquanto os dados carregam.
export default function Carregando() {
  return (
    <EsqueletoTela>
      <EsqueletoCartoes quantidade={3} />
      <EsqueletoTabela linhas={8} colunas={5} />
    </EsqueletoTela>
  );
}
