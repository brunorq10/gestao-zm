// Filtro de situação + busca por nome, padrão das listagens de cadastro
// (BRD seção 14: filtros no topo). Tudo por link/GET: o estado fica na URL.
import { Search } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROTULO_SITUACAO, SITUACOES, type Situacao } from "@/lib/cadastro/situacao";
import { hrefCom } from "@/lib/listagem";

type Props = {
  caminho: string;
  params: Record<string, string | undefined>;
  situacao: Situacao;
  busca: string | undefined;
  rotuloBusca: string;
};

export function FiltrosListagem({ caminho, params, situacao, busca, rotuloBusca }: Props) {
  return (
    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <nav aria-label="Situação" className="flex flex-wrap gap-1 rounded-lg bg-secondary p-1 ring-1 ring-border ring-inset">
        {SITUACOES.map((s) => (
          <Link
            key={s}
            href={hrefCom(caminho, params, { situacao: s === "ativos" ? undefined : s, pagina: undefined })}
            aria-current={s === situacao ? "page" : undefined}
            className="flex min-h-11 flex-1 items-center justify-center rounded-md px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:shadow-sm sm:flex-none"
          >
            {ROTULO_SITUACAO[s]}
          </Link>
        ))}
      </nav>

      {/* Formulário GET: funciona até sem JavaScript. */}
      <form action={caminho} className="flex gap-2 lg:w-80">
        {Object.entries(params).map(([k, v]) =>
          v && k !== "busca" && k !== "pagina" ? <input key={k} type="hidden" name={k} value={v} /> : null,
        )}
        <Input name="busca" type="search" defaultValue={busca} placeholder="Buscar por nome" aria-label={rotuloBusca} />
        <Button type="submit" variant="outline" size="icon" aria-label="Buscar">
          <Search />
        </Button>
      </form>
    </div>
  );
}
