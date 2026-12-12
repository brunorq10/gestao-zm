"use client";

// Filtros da tabela de alunos (pedido de 30/11/2026): status do contrato
// atual, plano e busca por nome ou CPF. Mudar um seletor aplica na hora.
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNativo } from "@/components/ui/select-nativo";
import { hrefCom } from "@/lib/listagem";

type Props = {
  caminho: string;
  params: Record<string, string | undefined>;
  status: string | undefined;
  plano: string | undefined;
  busca: string | undefined;
  opcoesStatus: ReadonlyArray<readonly [valor: string, rotulo: string, quantidade: number]>;
  opcoesPlano: ReadonlyArray<readonly [valor: string, rotulo: string]>;
};

export function FiltrosAlunos({ caminho, params, status, plano, busca, opcoesStatus, opcoesPlano }: Props) {
  const router = useRouter();
  const ir = (mudanca: Record<string, string | undefined>) => router.push(hrefCom(caminho, params, { ...mudanca, pagina: undefined }));

  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <SelectNativo aria-label="Status" value={status ?? ""} onChange={(e) => ir({ status: e.target.value || undefined })} className="sm:w-56">
        <option value="">Todos os status</option>
        {opcoesStatus.map(([valor, rotulo, n]) => (
          <option key={valor} value={valor}>
            {rotulo} ({n})
          </option>
        ))}
      </SelectNativo>
      <SelectNativo aria-label="Plano" value={plano ?? ""} onChange={(e) => ir({ plano: e.target.value || undefined })} className="sm:w-56">
        <option value="">Todos os planos</option>
        {opcoesPlano.map(([valor, rotulo]) => (
          <option key={valor} value={valor}>
            {rotulo}
          </option>
        ))}
      </SelectNativo>
      <form
        className="flex gap-2 sm:ml-auto sm:w-80"
        onSubmit={(e) => {
          e.preventDefault();
          const texto = new FormData(e.currentTarget).get("busca")?.toString().trim();
          ir({ busca: texto || undefined });
        }}
      >
        <Input name="busca" type="search" defaultValue={busca} placeholder="Nome ou CPF" aria-label="Buscar aluno por nome ou CPF" />
        <Button type="submit" variant="outline" size="icon" aria-label="Buscar">
          <Search />
        </Button>
      </form>
      {(status || plano || busca) && (
        <Button variant="ghost" onClick={() => router.push(hrefCom(caminho, { ordem: params.ordem, direcao: params.direcao }, {}))}>
          Limpar filtros
        </Button>
      )}
    </div>
  );
}
