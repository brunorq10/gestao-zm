"use client";

import { createColumnHelper, flexRender, tableFeatures, useTable } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { CabecalhoOrdenavel } from "@/components/cadastro/cabecalho-ordenavel";
import { SituacaoRegistro } from "@/components/cadastro/situacao-registro";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FichaUsuario } from "./ficha-usuario";
import type { Direcao, Ordem, UsuarioLinha } from "./tipos";

type Props = {
  usuarios: UsuarioLinha[];
  ordem: Ordem;
  direcao: Direcao;
  params: Record<string, string | undefined>;
  podeEditar: boolean;
};

const recursos = tableFeatures({});
const coluna = createColumnHelper<typeof recursos, UsuarioLinha>();

function Situacao({ u }: { u: UsuarioLinha }) {
  return (
    <span className="flex flex-wrap gap-1">
      <SituacaoRegistro ativo={u.ativo} cancelado={u.cancelado_em !== null} />
      {u.troca_senha_obrigatoria && !u.cancelado_em && <Badge variant="atencao">Senha temporária</Badge>}
    </span>
  );
}

export function ListaUsuarios({ usuarios, ordem, direcao, params, podeEditar }: Props) {
  const [selecionado, setSelecionado] = useState<UsuarioLinha | null>(null);
  const ordenavel = { caminho: "/usuarios", params, ordemAtual: ordem, direcao };

  const colunas = coluna.columns([
    coluna.accessor("nome", {
      header: () => <CabecalhoOrdenavel {...ordenavel} campo="nome" rotulo="Nome" />,
      cell: (c) => (
        <span className="font-medium">
          {c.getValue()}
          {c.row.original.eu && <span className="ml-2 text-xs font-normal text-texto-terciario">(você)</span>}
        </span>
      ),
    }),
    coluna.accessor("email", { header: () => <CabecalhoOrdenavel {...ordenavel} campo="email" rotulo="E-mail" /> }),
    coluna.accessor("ultimo_acesso", {
      header: "Último acesso",
      cell: (c) => <span className="tabular-nums">{c.getValue() ?? <span className="text-texto-terciario">Nunca entrou</span>}</span>,
    }),
    coluna.display({ id: "situacao", header: "Situação", cell: (c) => <Situacao u={c.row.original} /> }),
  ]);

  const tabela = useTable({ features: recursos, data: usuarios, columns: colunas, getRowId: (u) => String(u.id) });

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
        {usuarios.map((u) => (
          <li key={u.id}>
            <button
              type="button"
              onClick={() => setSelecionado(u)}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl border bg-card shadow-xs p-4 text-left transition-colors hover:bg-accent"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className={`font-medium ${u.cancelado_em ? "text-muted-foreground" : ""}`}>
                    {u.nome}
                    {u.eu && <span className="ml-2 text-xs font-normal text-texto-terciario">(você)</span>}
                  </p>
                  <Situacao u={u} />
                </div>
                <p className="mt-1 truncate text-sm text-muted-foreground">{u.email}</p>
                <p className="text-xs text-texto-terciario">{u.ultimo_acesso ? `Último acesso: ${u.ultimo_acesso}` : "Nunca entrou"}</p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-texto-terciario" />
            </button>
          </li>
        ))}
      </ul>

      {selecionado && (
        <FichaUsuario key={selecionado.id} usuario={selecionado} podeEditar={podeEditar} aoFechar={() => setSelecionado(null)} />
      )}
    </>
  );
}
