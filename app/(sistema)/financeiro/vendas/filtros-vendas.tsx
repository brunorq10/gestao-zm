"use client";

// Filtros do controle de vendas: plano, forma de pagamento, tipo e busca.
// Mudar um seletor aplica na hora; o período (ano/mês) fica nos links acima.
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNativo } from "@/components/ui/select-nativo";
import { hrefCom } from "@/lib/listagem";

type Opcao = readonly [valor: string, rotulo: string];

type Props = {
  caminho: string;
  params: Record<string, string | undefined>;
  planos: readonly Opcao[];
  formas: readonly Opcao[];
};

export function FiltrosVendas({ caminho, params, planos, formas }: Props) {
  const router = useRouter();
  const ir = (mudanca: Record<string, string | undefined>) => router.push(hrefCom(caminho, params, { ...mudanca, pagina: undefined }), { scroll: false });
  const algum = params.plano || params.forma || params.tipo || params.busca;

  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <SelectNativo aria-label="Plano" value={params.plano ?? ""} onChange={(e) => ir({ plano: e.target.value || undefined })} className="sm:w-52">
        <option value="">Todos os planos</option>
        {planos.map(([v, r]) => (
          <option key={v} value={v}>
            {r}
          </option>
        ))}
      </SelectNativo>
      <SelectNativo aria-label="Forma de pagamento" value={params.forma ?? ""} onChange={(e) => ir({ forma: e.target.value || undefined })} className="sm:w-72">
        <option value="">Todas as formas de pagamento</option>
        {formas.map(([v, r]) => (
          <option key={v} value={v}>
            {r}
          </option>
        ))}
      </SelectNativo>
      <SelectNativo aria-label="Tipo de venda" value={params.tipo ?? ""} onChange={(e) => ir({ tipo: e.target.value || undefined })} className="sm:w-44">
        <option value="">Novas e renovações</option>
        <option value="nova">Só vendas novas</option>
        <option value="renovacao">Só renovações</option>
      </SelectNativo>
      <form
        className="flex gap-2 sm:ml-auto sm:w-72"
        onSubmit={(e) => {
          e.preventDefault();
          const texto = new FormData(e.currentTarget).get("busca")?.toString().trim();
          ir({ busca: texto || undefined });
        }}
      >
        <Input name="busca" type="search" defaultValue={params.busca} placeholder="Nome do aluno" aria-label="Buscar venda pelo nome do aluno" />
        <Button type="submit" variant="outline" size="icon" aria-label="Buscar">
          <Search />
        </Button>
      </form>
      {algum && (
        <Button variant="ghost" onClick={() => ir({ plano: undefined, forma: undefined, tipo: undefined, busca: undefined })}>
          Limpar filtros
        </Button>
      )}
    </div>
  );
}
