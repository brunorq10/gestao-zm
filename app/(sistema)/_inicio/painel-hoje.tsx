"use client";

// Cabeçalho, resumo e "Fazer hoje" do Início. Ficam juntos no cliente porque
// marcar uma demanda muda também o título e o progresso, na hora.
import Link from "next/link";
import { startTransition, useOptimistic, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { tituloDoInicio } from "@/lib/regras/inicio";
import { marcarDemanda } from "./acoes";

export type ItemHoje = { chave: string; titulo: string; quem: string; complemento?: string; prazo: string; atrasada: boolean; modulo: string; botao: string; href: string; feita: boolean };

/** Quantas pendentes aparecem antes do "Mostrar todas". */
const VISIVEIS = 6;

export function PainelHoje({ nome, data, dia, itens, resumo, proximos }: { nome: string; data: string; dia: string; itens: ItemHoje[]; resumo: React.ReactNode; proximos: React.ReactNode }) {
  const [lista, marcar] = useOptimistic(itens, (atual, m: { chave: string; feita: boolean }) => atual.map((i) => (i.chave === m.chave ? { ...i, feita: m.feita } : i)));
  const [todas, setTodas] = useState(false);
  const pendentes = lista.filter((i) => !i.feita);
  const primeira = pendentes[0];
  const feitas = lista.length - pendentes.length;
  const visiveis = new Set(pendentes.slice(0, VISIVEIS).map((i) => i.chave));
  const mostradas = todas ? lista : lista.filter((i) => i.feita || visiveis.has(i.chave));

  function alternar(chave: string, feita: boolean) {
    startTransition(async () => {
      marcar({ chave, feita });
      try {
        const r = await marcarDemanda(chave, dia, feita);
        if (!r.ok) toast.error(r.erro);
      } catch {
        toast.error("Não foi possível salvar. Verifique a conexão e tente de novo.");
      }
    });
  }

  return (
    <>
      <header>
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{tituloDoInicio(nome, pendentes.length)}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground" data-subtitulo>
          {data}.{" "}
          {primeira
            ? `Comece por: ${primeira.titulo[0]!.toLowerCase()}${primeira.titulo.slice(1)}, ${primeira.quem} (${primeira.prazo[0]!.toLowerCase()}${primeira.prazo.slice(1)}).`
            : "Nenhuma demanda pendente."}
        </p>
      </header>

      {resumo}

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <section aria-labelledby="fazer-hoje" className="min-w-0 rounded-[12px] border bg-card" data-fazer-hoje>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pt-5 pb-3">
            <h2 id="fazer-hoje" className="text-lg font-semibold">
              Fazer hoje
            </h2>
            {lista.length > 0 && (
              <div className="flex items-center gap-3">
                <span role="status" className="text-[13px] text-muted-foreground tabular-nums" data-progresso>
                  {feitas} de {lista.length} {lista.length === 1 ? "feita" : "feitas"}
                </span>
                <span aria-hidden="true" className="h-1.5 w-24 overflow-hidden rounded-full bg-secondary">
                  <span className="block h-full rounded-full bg-status-entregue transition-[width]" style={{ width: `${(feitas / lista.length) * 100}%` }} />
                </span>
              </div>
            )}
          </div>
          {lista.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-muted-foreground">Nada vence hoje e nada está atrasado.</p>
          ) : (
            <ul className="divide-y border-t">
              {mostradas.map((i) => (
                <li key={i.chave} className="flex flex-wrap items-center gap-x-2 gap-y-2 py-3 pr-5 pl-2 sm:flex-nowrap" data-demanda={i.chave} data-feita={i.feita}>
                  <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
                    <input
                      type="checkbox"
                      checked={i.feita}
                      onChange={(e) => alternar(i.chave, e.target.checked)}
                      aria-label={`${i.titulo}, ${i.quem}: feita`}
                      className="size-5 cursor-pointer rounded accent-status-entregue outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    />
                  </label>
                  <div className="min-w-0 flex-1 basis-40">
                    <p className={`text-sm font-medium ${i.feita ? "text-muted-foreground line-through" : ""}`}>{i.titulo}</p>
                    <p className="text-[13px] text-muted-foreground">
                      {i.quem}
                      {i.complemento && `, ${i.complemento}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {i.feita ? (
                        <span className="font-medium text-status-entregue">Feita hoje</span>
                      ) : (
                        <span className={`font-medium ${i.atrasada ? "text-status-atrasada" : "text-status-semana7"}`}>{i.prazo}</span>
                      )}
                      <span className="ml-2">{i.modulo}</span>
                    </p>
                  </div>
                  {i.feita ? (
                    <Button variant="ghost" className="ml-11 px-4 sm:ml-0" onClick={() => alternar(i.chave, false)} aria-label={`Desfazer: ${i.titulo}, ${i.quem}`}>
                      Desfazer
                    </Button>
                  ) : (
                    <Button asChild className={`ml-11 px-4 shadow-none sm:ml-0 ${i.chave === primeira?.chave ? "" : "bg-primary-suave text-primary-suave-texto hover:bg-primary-suave/70"}`}>
                      <Link href={i.href} aria-label={`${i.botao}: ${i.quem}`}>
                        {i.botao}
                      </Link>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {pendentes.length > VISIVEIS && (
            <div className="border-t px-3 py-1">
              <Button variant="ghost" className="text-primary-suave-texto" aria-expanded={todas} onClick={() => setTodas(!todas)}>
                {todas ? "Mostrar menos" : `Mostrar todas (${lista.length})`}
              </Button>
            </div>
          )}
        </section>

        {proximos}
      </div>
    </>
  );
}
