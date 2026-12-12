"use client";

import { createColumnHelper, flexRender, tableFeatures, useTable } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { CabecalhoOrdenavel } from "@/components/cadastro/cabecalho-ordenavel";
import { SituacaoRegistro } from "@/components/cadastro/situacao-registro";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FichaForma } from "./ficha-forma";
import { COMPORTAMENTO, type Direcao, type FormaPagamentoLinha, type Ordem } from "./tipos";

type Props = {
  formas: FormaPagamentoLinha[];
  ordem: Ordem;
  direcao: Direcao;
  params: Record<string, string | undefined>;
  podeEditar: boolean;
};

const CAMINHO = "/formas-pagamento";
const recursos = tableFeatures({});
const coluna = createColumnHelper<typeof recursos, FormaPagamentoLinha>();

function Quitacao({ sim }: { sim: boolean }) {
  return (
    <span>
      {sim ? "Sim" : "Não"} <span className="text-muted-foreground">· {COMPORTAMENTO[sim ? "sim" : "nao"].rotulo}</span>
    </span>
  );
}

export function ListaFormas({ formas, ordem, direcao, params, podeEditar }: Props) {
  const [selecionada, setSelecionada] = useState<FormaPagamentoLinha | null>(null);
  const ordenavel = { caminho: CAMINHO, params, ordemAtual: ordem, direcao };

  const colunas = coluna.columns([
    coluna.accessor("nome", {
      header: () => <CabecalhoOrdenavel {...ordenavel} campo="nome" rotulo="Nome" />,
      cell: (c) => <span className="font-medium">{c.getValue()}</span>,
    }),
    coluna.accessor("quitacao_na_origem", { header: "Quitação na origem", cell: (c) => <Quitacao sim={c.getValue()} /> }),
    coluna.display({
      id: "situacao",
      header: "Situação",
      cell: (c) => <SituacaoRegistro ativo={c.row.original.ativo} cancelado={c.row.original.cancelado_em !== null} />,
    }),
  ]);

  const tabela = useTable({ features: recursos, data: formas, columns: colunas, getRowId: (f) => String(f.id) });

  return (
    <>
      {/* Computador */}
      <div data-rolagem className="hidden overflow-hidden rounded-xl border bg-card shadow-xs md:block">
        <Table>
          <TableHeader>
            {tabela.getHeaderGroups().map((g) => (
              <TableRow key={g.id} className="hover:bg-transparent">
                {g.headers.map((h) => (
                  <TableHead
                    key={h.id}
                    className="text-muted-foreground"
                    aria-sort={h.column.id === ordem ? (direcao === "asc" ? "ascending" : "descending") : undefined}
                  >
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {tabela.getRowModel().rows.map((linha) => (
              <TableRow
                key={linha.id}
                onClick={() => setSelecionada(linha.original)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSelecionada(linha.original))}
                tabIndex={0}
                role="button"
                aria-label={`Abrir ${linha.original.nome}`}
                className={`h-12 cursor-pointer ${linha.original.cancelado_em ? "text-muted-foreground" : ""}`}
              >
                {linha.getAllCells().map((c) => (
                  <TableCell key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Celular */}
      <ul className="flex flex-col gap-2 md:hidden">
        {formas.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => setSelecionada(f)}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl border bg-card shadow-xs p-4 text-left transition-colors hover:bg-accent"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className={`font-medium ${f.cancelado_em ? "text-muted-foreground" : ""}`}>{f.nome}</p>
                  <SituacaoRegistro ativo={f.ativo} cancelado={f.cancelado_em !== null} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Quitação na origem: <Quitacao sim={f.quitacao_na_origem} />
                </p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-texto-terciario" />
            </button>
          </li>
        ))}
      </ul>

      {selecionada && (
        <FichaForma key={selecionada.id} forma={selecionada} podeEditar={podeEditar} aoFechar={() => setSelecionada(null)} />
      )}
    </>
  );
}
