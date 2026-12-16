"use client";

// Bloco "Trocas de treino" do Início: filtros com contagem e uma linha do
// tempo de hoje até 6 semanas à frente.
import Link from "next/link";
import { useState } from "react";
import { diasAte, posicaoNaLinha, semanaCurta, textoDoPrazo, urgencia, type Urgencia } from "@/lib/regras/inicio";
import type { FiltroTroca, LinhaTroca } from "./dados";

const TEXTO: Record<Urgencia, string> = { atrasado: "text-status-atrasada", perto: "text-status-semana7", folga: "text-primary-suave-texto" };
const FUNDO: Record<Urgencia, string> = { atrasado: "bg-status-atrasada", perto: "bg-status-semana7", folga: "bg-primary" };
const BORDA: Record<Urgencia, string> = { atrasado: "border-status-atrasada", perto: "border-status-semana7", folga: "border-primary" };
const COLUNAS = "grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 lg:grid-cols-[14rem_minmax(0,1fr)_7rem]";
/** Linhas por filtro; o resto abre na lista de Trocas (RN-96). */
const LIMITE = 8;

export function TrocasInicio({ filtros, hojeIso, marcas }: { filtros: FiltroTroca[]; hojeIso: string; /** Datas do eixo: hoje, 2, 4 e 6 semanas. */ marcas: string[] }) {
  const [escolhido, setEscolhido] = useState(() => (filtros.find((f) => f.id === "atrasadas")?.linhas.length ? "atrasadas" : "proximas"));
  const filtro = filtros.find((f) => f.id === escolhido) ?? filtros[0]!;
  const comLinha = filtro.linhas.slice(0, LIMITE).some((l) => l.dataIso >= hojeIso);

  return (
    <section aria-labelledby="trocas-inicio" className="rounded-[12px] border bg-card" data-trocas-inicio>
      <div className="flex items-center justify-between gap-3 px-5 pt-3">
        <h2 id="trocas-inicio" className="text-lg font-semibold">
          Trocas de treino
        </h2>
        <Link href="/trocas" className="flex min-h-11 items-center rounded-md text-sm font-medium text-primary-suave-texto outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
          Abrir trocas
        </Link>
      </div>
      <div role="group" aria-label="Filtrar trocas" className="flex flex-wrap gap-2 px-5 pt-1 pb-4">
        {filtros.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={f.id === filtro.id}
            onClick={() => setEscolhido(f.id)}
            data-filtro={f.id}
            className="flex min-h-11 items-center gap-2 rounded-lg border px-3 text-left text-sm text-muted-foreground transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary-suave aria-pressed:font-medium aria-pressed:text-primary-suave-texto"
          >
            {f.rotulo} <span className="font-semibold tabular-nums">{f.linhas.length}</span>
          </button>
        ))}
      </div>

      {filtro.linhas.length === 0 ? (
        <p className="border-t px-5 py-5 text-sm text-muted-foreground">{filtro.vazio}</p>
      ) : (
        <>
          <div aria-hidden="true" className={`${COLUNAS} hidden border-t px-5 py-2 text-xs text-muted-foreground lg:grid`}>
            <span>Aluno</span>
            <span className="flex justify-between tabular-nums">{comLinha && marcas.map((m, i) => <span key={m}>{i === 0 ? "Hoje" : `${m.slice(8)}/${m.slice(5, 7)}`}</span>)}</span>
            <span className="text-right">{filtro.coluna}</span>
          </div>
          <ul className="divide-y border-t">
            {filtro.linhas.slice(0, LIMITE).map((l) => (
              <Linha key={l.chave} l={l} hojeIso={hojeIso} coluna={filtro.coluna} />
            ))}
          </ul>
          {filtro.linhas.length > LIMITE && (
            <Link href={filtro.href} className="flex min-h-11 items-center border-t px-5 text-sm font-medium text-primary-suave-texto outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
              Ver todas ({filtro.linhas.length})
            </Link>
          )}
        </>
      )}
    </section>
  );
}

function Linha({ l, hojeIso, coluna }: { l: LinhaTroca; hojeIso: string; coluna: string }) {
  const u = urgencia(l.dataIso, hojeIso);
  const posicao = posicaoNaLinha(l.dataIso, hojeIso);
  const prazo = textoDoPrazo(l.dataIso, hojeIso);
  return (
    <li>
      <Link href={l.href} className={`${COLUNAS} min-h-14 items-center gap-y-3 px-5 py-3 transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset`} data-linha-troca={l.chave}>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{l.nome}</span>
          <span className="block text-[13px] text-muted-foreground">{l.situacao}</span>
        </span>
        {u === "atrasado" ? (
          <span className="hidden text-sm font-medium text-status-atrasada lg:block">{prazo}</span>
        ) : (
          // Margem de meia bolinha: o marcador não sai da linha nas pontas.
          <span aria-hidden="true" className="relative order-last col-span-2 mx-1.5 block h-3 lg:order-none lg:col-span-1">
            <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-secondary" />
            <span className={`absolute top-1/2 left-0 h-1 -translate-y-1/2 rounded-full ${FUNDO[u]}`} style={{ width: `${posicao}%` }} />
            <span className={`absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-card ${BORDA[u]}`} style={{ left: `${posicao}%` }} data-marcador={Math.round(posicao)} />
          </span>
        )}
        <span className="text-right whitespace-nowrap tabular-nums">
          <span className={`block text-sm font-medium ${TEXTO[u]} ${u === "atrasado" ? "lg:hidden" : ""}`}>{diasAte(l.dataIso, hojeIso) === 0 ? "Hoje" : prazo}</span>
          <span className="block text-[13px] text-muted-foreground">
            <span className="sr-only">{coluna} </span>
            {semanaCurta(l.dataIso)}, {l.dataIso.slice(8)}/{l.dataIso.slice(5, 7)}
          </span>
        </span>
      </Link>
    </li>
  );
}
