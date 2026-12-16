import { EsqueletoBloco, EsqueletoTela } from "@/components/estrutura/esqueleto";

/** Formato do Início enquanto as demandas carregam. */
export function EsqueletoInicio() {
  return (
    <EsqueletoTela>
      <div className="flex flex-col gap-6">
        <div>
          <EsqueletoBloco className="h-8 w-80 max-w-full" />
          <EsqueletoBloco className="mt-2 h-4 w-96 max-w-full" />
        </div>
        <EsqueletoBloco className="h-32" />
        <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
          <EsqueletoBloco className="h-72" />
          <EsqueletoBloco className="h-72" />
        </div>
        <EsqueletoBloco className="h-64" />
      </div>
    </EsqueletoTela>
  );
}
