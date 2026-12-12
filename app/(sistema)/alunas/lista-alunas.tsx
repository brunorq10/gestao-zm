"use client";

// Tabela de alunos no padrão das filas (decisão de 30/11/2026): uma
// informação por coluna, cabeçalho congelado, coluna do nome fixa ao rolar
// para o lado e o Status com a situação do contrato atual.
import { createColumnHelper, flexRender, tableFeatures, useTable } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { CabecalhoOrdenavel } from "@/components/cadastro/cabecalho-ordenavel";
import { PontoSituacao, type CorSituacao } from "@/components/estrutura/linha-do-tempo";
import { nomePais } from "@/lib/paises";
import { COR_ESTADO, ROTULO_ESTADO, type AlunaLinha, type Direcao, type Ordem } from "./tipos";

type Props = {
  alunas: AlunaLinha[];
  ordem: Ordem;
  direcao: Direcao;
  params: Record<string, string | undefined>;
};

const recursos = tableFeatures({});
const coluna = createColumnHelper<typeof recursos, AlunaLinha>();

/** Status (decisão de 30/11/2026): o estado do contrato atual; cadastro cancelado por engano aparece como "Cancelado". */
export function StatusAluna({ aluna }: { aluna: AlunaLinha }) {
  if (aluna.cancelada) return <PontoSituacao cor="inativo" titulo="Cadastro cancelado (lançado por engano)">Cancelado</PontoSituacao>;
  if (!aluna.contrato_atual) return <PontoSituacao cor="vazio">Sem contrato</PontoSituacao>;
  const { estado } = aluna.contrato_atual;
  const cor: CorSituacao = COR_ESTADO[estado];
  return <PontoSituacao cor={cor}>{ROTULO_ESTADO[estado]}</PontoSituacao>;
}

const traco = <span className="text-texto-terciario">—</span>;

export function ListaAlunas({ alunas, ordem, direcao, params }: Props) {
  const ordenavel = { caminho: "/alunas", params, ordemAtual: ordem, direcao };

  const colunas = coluna.columns([
    coluna.accessor("nome", {
      header: () => <CabecalhoOrdenavel {...ordenavel} campo="nome" rotulo="Aluno" />,
      cell: (c) => (
        <Link href={`/alunas/${c.row.original.id}`} className={`font-medium hover:underline ${c.row.original.cancelada ? "text-muted-foreground" : ""}`}>
          {c.getValue()}
        </Link>
      ),
    }),
    coluna.accessor("cpf_mascarado", { header: "CPF", cell: (c) => <span className="tabular-nums text-muted-foreground">{c.getValue()}</span> }),
    // Estado e cidade numa coluna (10/12/2026), para caberem as datas do contrato.
    coluna.display({
      id: "cidade",
      header: "Cidade",
      // País só para quem é do exterior (a coluna País saiu em 10/12/2026).
      cell: (c) => {
        const a = c.row.original;
        if (!a.cidade) return traco;
        return a.pais === "BR" ? `${a.cidade}/${a.estado}` : `${a.cidade}, ${a.estado} — ${nomePais(a.pais)}`;
      },
    }),
    // Plano pode quebrar em duas linhas (10/12/2026), para caberem as datas.
    coluna.display({ id: "plano", header: "Plano", cell: (c) => <span className="block max-w-28 whitespace-normal 2xl:max-w-none">{c.row.original.contrato_atual?.plano ?? traco}</span> }),
    coluna.display({ id: "contrato", header: "Contrato", cell: (c) => <span className="tabular-nums whitespace-nowrap">{c.row.original.datas?.contrato ?? traco}</span> }),
    coluna.display({ id: "primeiro-treino", header: "1º treino", cell: (c) => <span className="tabular-nums whitespace-nowrap">{c.row.original.datas?.primeiroTreino ?? traco}</span> }),
    coluna.display({ id: "encerramento", header: () => <span title="Fim da vigência, com pausas e prorrogações">Encerramento</span>, cell: (c) => <span className="tabular-nums whitespace-nowrap">{c.row.original.datas?.encerramento ?? traco}</span> }),
    coluna.display({ id: "status", header: "Status", cell: (c) => <StatusAluna aluna={c.row.original} /> }),
  ]);

  const tabela = useTable({ features: recursos, data: alunas, columns: colunas, getRowId: (a) => String(a.id) });

  return (
    <>
      <div data-rolagem className="hidden overflow-x-auto rounded-xl border bg-card shadow-xs md:block">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            {tabela.getHeaderGroups().map((g) => (
              <tr key={g.id} className="text-left">
                {g.headers.map((h, i) => (
                  <th
                    key={h.id}
                    className={`border-b px-2.5 font-medium whitespace-nowrap first:pl-4 ${i === 0 ? "sticky left-0 z-[3] min-w-44 py-0" : "py-2.5"}`}
                    aria-sort={h.column.id === ordem ? (direcao === "asc" ? "ascending" : "descending") : undefined}
                  >
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </th>
                ))}
                <th className="w-8 border-b" />
              </tr>
            ))}
          </thead>
          <tbody>
            {tabela.getRowModel().rows.map((linha) => (
              <tr key={linha.id} className="group" data-aluna={linha.original.nome}>
                {linha.getAllCells().map((c, i) => (
                  <td
                    key={c.id}
                    className={`border-b px-2.5 py-3 whitespace-nowrap transition-colors first:pl-4 group-last:border-0 group-hover:bg-accent ${i === 0 ? "sticky left-0 z-[1] bg-card" : ""}`}
                  >
                    {flexRender(c.column.columnDef.cell, c.getContext())}
                  </td>
                ))}
                <td className="border-b transition-colors group-last:border-0 group-hover:bg-accent">
                  <Link href={`/alunas/${linha.original.id}`} aria-label={`Abrir ficha de ${linha.original.nome}`} className="flex min-h-11 items-center justify-center">
                    <ChevronRight className="size-4 text-texto-terciario" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-2 md:hidden">
        {alunas.map((a) => (
          <li key={a.id}>
            <Link href={`/alunas/${a.id}`} className="flex min-h-11 w-full items-center gap-3 rounded-xl border bg-card shadow-xs p-4 transition-colors hover:bg-accent">
              <div className="min-w-0 flex-1">
                <p className={`font-medium ${a.cancelada ? "text-muted-foreground" : ""}`}>{a.nome}</p>
                <p className="text-xs text-muted-foreground">
                  {[a.cidade, a.estado, a.pais !== "BR" ? nomePais(a.pais) : null].filter(Boolean).join(" · ")}
                  {a.contrato_atual && ` · ${a.contrato_atual.plano}`}
                </p>
                <div className="mt-1.5">
                  <StatusAluna aluna={a} />
                </div>
              </div>
              <ChevronRight className="size-4 shrink-0 text-texto-terciario" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
