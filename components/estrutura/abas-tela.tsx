"use client";

// Abas que trocam de visão dentro de um módulo (Financeiro, Indicadores,
// Motivos, Início). No computador ficam na barra superior, ao lado do nome
// da tela; no celular, no topo da página.
import Link from "next/link";
import { NaBarraOuPagina } from "@/components/estrutura/na-barra";

export type Aba = { chave: string; rotulo: string; href: string };

export function AbasTela({ abas, atual, rotulo, naPagina = false }: { abas: readonly Aba[]; atual: string; rotulo: string; /** Sempre na página (abas internas, quando a barra já tem as do módulo). */ naPagina?: boolean }) {
  const lista = (classeNav: string, classeLink: string) => (
    <nav aria-label={rotulo} className={classeNav}>
      {abas.map((a) => (
        <Link key={a.chave} href={a.href} aria-current={a.chave === atual ? "page" : undefined} className={classeLink}>
          {a.rotulo}
        </Link>
      ))}
    </nav>
  );
  const daPagina = lista(
    "mb-4 flex gap-1 border-b",
    "-mb-px flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:font-medium aria-[current=page]:text-foreground",
  );
  if (naPagina) return daPagina;
  return (
    <NaBarraOuPagina
      lugar="abas"
      naBarra={lista(
        "flex h-full items-stretch gap-1",
        "flex items-center border-b-2 border-transparent px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:font-medium aria-[current=page]:text-foreground",
      )}
      naPagina={lista(
        "mb-4 flex gap-1 border-b",
        "-mb-px flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:font-medium aria-[current=page]:text-foreground",
      )}
    />
  );
}
