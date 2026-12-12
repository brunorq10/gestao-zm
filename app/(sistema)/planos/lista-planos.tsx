"use client";

import { createColumnHelper, flexRender, tableFeatures, useTable } from "@tanstack/react-table";
import Decimal from "decimal.js";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatarMoeda } from "@/lib/formatacao";
import { CabecalhoOrdenavel } from "@/components/cadastro/cabecalho-ordenavel";
import { SituacaoRegistro } from "@/components/cadastro/situacao-registro";
import { FichaPlano } from "./ficha-plano";
import { ORDENS, type Direcao, type Ordem, type PlanoLinha } from "./tipos";

type Props = {
  planos: PlanoLinha[];
  ordem: Ordem;
  direcao: Direcao;
  params: Record<string, string | undefined>;
  podeEditar: boolean;
};

// Ordenação e paginação são feitas no servidor: nenhum recurso de tabela extra.
const recursos = tableFeatures({});
const coluna = createColumnHelper<typeof recursos, PlanoLinha>();
const A_DIREITA = new Set(["valor_padrao"]);
const meses = (n: number) => `${n} ${n === 1 ? "mês" : "meses"}`;
const moeda = (v: string) => formatarMoeda(new Decimal(v));

export function ListaPlanos({ planos, ordem, direcao, params, podeEditar }: Props) {
  const [selecionado, setSelecionado] = useState<PlanoLinha | null>(null);

  const ordenavel = { caminho: "/planos", params, ordemAtual: ordem, direcao };

  const colunas = coluna.columns([
    coluna.accessor("nome", {
      header: () => <CabecalhoOrdenavel {...ordenavel} campo="nome" rotulo="Nome" />,
      cell: (c) => <span className="font-medium">{c.getValue()}</span>,
    }),
    coluna.accessor("duracao_meses", {
      header: () => <CabecalhoOrdenavel {...ordenavel} campo="duracao_meses" rotulo="Duração" />,
      cell: (c) => meses(c.getValue()),
    }),
    coluna.accessor("valor_padrao", {
      header: () => <CabecalhoOrdenavel {...ordenavel} campo="valor_padrao" rotulo="Valor padrão" alinharDireita />,
      cell: (c) => <span className="tabular-nums">{moeda(c.getValue())}</span>,
    }),
    coluna.accessor("inclui_dieta", { header: "Dieta", cell: (c) => (c.getValue() ? "Sim" : "Não") }),
    coluna.accessor("avaliacoes_posturais_incluidas", { header: "Avaliações", cell: (c) => c.getValue() }),
    coluna.display({ id: "situacao", header: "Situação", cell: (c) => <SituacaoRegistro ativo={c.row.original.ativo} cancelado={c.row.original.cancelado_em !== null} /> }),
  ]);

  const tabela = useTable({
    features: recursos,
    data: planos,
    columns: colunas,
    getRowId: (p) => String(p.id),
  });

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
                    className={`text-muted-foreground ${A_DIREITA.has(h.column.id) ? "text-right" : ""}`}
                    aria-sort={
                      ORDENS.includes(h.column.id as Ordem) && ordem === h.column.id
                        ? direcao === "asc" ? "ascending" : "descending"
                        : undefined
                    }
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
                  <TableCell
                    key={c.id}
                    className={A_DIREITA.has(c.column.id) ? "text-right" : ""}
                  >
                    {flexRender(c.column.columnDef.cell, c.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Celular */}
      <ul className="flex flex-col gap-2 md:hidden">
        {planos.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => setSelecionado(p)}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl border bg-card shadow-xs p-4 text-left transition-colors hover:bg-accent"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className={`font-medium ${p.cancelado_em ? "text-muted-foreground" : ""}`}>{p.nome}</p>
                  <SituacaoRegistro ativo={p.ativo} cancelado={p.cancelado_em !== null} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  <span className="tabular-nums">{moeda(p.valor_padrao)}</span> · {meses(p.duracao_meses)}
                  {p.inclui_dieta ? " · com dieta" : ""}
                </p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-texto-terciario" />
            </button>
          </li>
        ))}
      </ul>

      {selecionado && (
        <FichaPlano key={selecionado.id} plano={selecionado} podeEditar={podeEditar} aoFechar={() => setSelecionado(null)} />
      )}
    </>
  );
}
