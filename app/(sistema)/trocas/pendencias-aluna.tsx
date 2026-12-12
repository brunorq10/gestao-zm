"use client";

// "Possui pendência" abre a lista; "Sem pendência" é só texto.
import { CircleAlert, Dumbbell, FileSignature, FileText, Wallet, type LucideIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Pendencia, TipoPendencia } from "./pendencias";

const ICONE: Record<TipoPendencia, LucideIcon> = { financeiro: Wallet, documentos: FileText, treino: Dumbbell, contrato: FileSignature };
const GRUPO: Record<TipoPendencia, string> = { financeiro: "Financeiro", documentos: "Documentos", treino: "Treino", contrato: "Contrato" };

export function PendenciasAluna({ aluna, pendencias }: { aluna: string; pendencias: Pendencia[] }) {
  if (pendencias.length === 0) return <span className="text-xs text-texto-terciario">Sem pendência</span>;
  return (
    <Popover>
      <PopoverTrigger
        className="-mx-1 inline-flex min-h-6 items-center gap-1 rounded px-1 text-xs font-medium text-status-semana7 underline decoration-dotted underline-offset-2 hover:bg-status-semana7/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        data-pendencias={pendencias.length}
      >
        <CircleAlert className="size-3.5" aria-hidden />
        Possui pendência ({pendencias.length})
      </PopoverTrigger>
      <PopoverContent>
        <p className="text-sm font-semibold">Pendências de {aluna}</p>
        <ul className="mt-3 flex flex-col gap-2.5">
          {pendencias.map((p, i) => {
            const Icone = ICONE[p.tipo];
            return (
              <li key={i} className="flex items-start gap-2.5 text-sm">
                <Icone className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span>
                  <span className="block text-[11px] font-medium tracking-wide text-texto-terciario uppercase">{GRUPO[p.tipo]}</span>
                  {p.texto}
                </span>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
