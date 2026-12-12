"use client";

import { createColumnHelper, flexRender, tableFeatures, useTable } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { CabecalhoOrdenavel } from "@/components/cadastro/cabecalho-ordenavel";
import { SituacaoRegistro } from "@/components/cadastro/situacao-registro";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FichaMotivo } from "./ficha-motivo";
import { CONFIG_TIPO, type Direcao, type MotivoLinha, type Ordem, type TipoMotivo } from "./tipos";

type Props = {
  tipo: TipoMotivo;
  motivos: MotivoLinha[];
  ordem: Ordem;
  direcao: Direcao;
  params: Record<string, string | undefined>;
  podeEditar: boolean;
};

const recursos = tableFeatures({});
const coluna = createColumnHelper<typeof recursos, MotivoLinha>();

export function ListaMotivos({ tipo, motivos, ordem, direcao, params, podeEditar }: Props) {
  const [selecionado, setSelecionado] = useState<MotivoLinha | null>(null);
  const ordenavel = { caminho: "/motivos", params, ordemAtual: ordem, direcao };

  const colunas = coluna.columns([
    coluna.accessor("nome", {
      header: () => <CabecalhoOrdenavel {...ordenavel} campo="nome" rotulo="Nome" />,
      cell: (c) => <span className="font-medium">{c.getValue()}</span>,
    }),
    ...(CONFIG_TIPO[tipo].justificativa
      ? [coluna.accessor("exige_justificativa", { header: "Exige justificativa", cell: (c) => (c.getValue() ? "Sim" : "Não") })]
      : []),
    coluna.display({
      id: "situacao",
      header: "Situação",
      cell: (c) => <SituacaoRegistro ativo={c.row.original.ativo} cancelado={c.row.original.cancelado_em !== null} />,
    }),
  ]);

  const tabela = useTable({ features: recursos, data: motivos, columns: colunas, getRowId: (m) => String(m.id) });

  return (
    <>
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
                onClick={() => setSelecionado(linha.original)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSelecionado(linha.original))}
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

      <ul className="flex flex-col gap-2 md:hidden">
        {motivos.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => setSelecionado(m)}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl border bg-card shadow-xs p-4 text-left transition-colors hover:bg-accent"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className={`font-medium ${m.cancelado_em ? "text-muted-foreground" : ""}`}>{m.nome}</p>
                  <SituacaoRegistro ativo={m.ativo} cancelado={m.cancelado_em !== null} />
                </div>
                {m.exige_justificativa && <p className="mt-1 text-sm text-muted-foreground">Exige justificativa</p>}
              </div>
              <ChevronRight className="size-4 shrink-0 text-texto-terciario" />
            </button>
          </li>
        ))}
      </ul>

      {selecionado && (
        <FichaMotivo key={selecionado.id} tipo={tipo} motivo={selecionado} podeEditar={podeEditar} aoFechar={() => setSelecionado(null)} />
      )}
    </>
  );
}
