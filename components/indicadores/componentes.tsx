import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FiltroAnos } from "./filtro-anos";

// Peças comuns aos painéis de indicadores: período (ano + mês), cartão e barra.

export const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const MESES_LONGOS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const pct = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export const CHIP =
  "flex min-h-11 min-w-11 items-center justify-center rounded-md px-3 text-sm text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:shadow-sm aria-[current=page]:text-foreground";

/** Ano (setas) e mês (chips) do período; `link` monta a URL do painel. */
export function SeletorPeriodo({ ano, mes, primeiroAno, anoAtual, link }: { ano: number; mes: number | null; primeiroAno: number; anoAtual: number; link: (ano: number, mes: number | null) => string }) {
  return (
    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
      <div className="flex items-center gap-1">
        <Seta href={ano > primeiroAno ? link(ano - 1, mes) : null} rotulo="Ano anterior">
          <ChevronLeft />
        </Seta>
        <span className="min-w-16 text-center text-lg font-medium tabular-nums">{ano}</span>
        <Seta href={ano < anoAtual ? link(ano + 1, mes) : null} rotulo="Próximo ano">
          <ChevronRight />
        </Seta>
      </div>
      <nav aria-label="Mês" className="flex flex-wrap gap-1 rounded-lg bg-secondary p-1 ring-1 ring-border ring-inset">
        <Link href={link(ano, null)} aria-current={mes === null ? "page" : undefined} className={CHIP}>
          Ano todo
        </Link>
        {MESES.map((m, k) => (
          <Link key={m} href={link(ano, k + 1)} aria-current={mes === k + 1 ? "page" : undefined} className={CHIP}>
            {m}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function Seta({ href, rotulo, children }: { href: string | null; rotulo: string; children: React.ReactNode }) {
  return href ? (
    <Button variant="outline" size="icon" asChild>
      <Link href={href} aria-label={rotulo}>
        {children}
      </Link>
    </Button>
  ) : (
    <Button variant="outline" size="icon" disabled aria-label={rotulo}>
      {children}
    </Button>
  );
}

export function Indicador({ titulo, valor, delta, comparacao, detalhe }: { titulo: string; valor: string; delta?: number | null; comparacao?: string; detalhe?: string }) {
  return (
    <div className="rounded-xl border bg-card shadow-xs p-4" data-indicador={titulo}>
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">{valor}</p>
      {comparacao !== undefined && (
        <p className="text-xs text-muted-foreground">
          {delta === null || delta === undefined ? "sem base de comparação" : `${delta > 0 ? "▲" : delta < 0 ? "▼" : "="} ${pct.format(Math.abs(delta))}%`} · {comparacao}
        </p>
      )}
      {detalhe && <p className="mt-1 text-xs text-texto-terciario">{detalhe}</p>}
    </div>
  );
}

export function Barra({ participacao }: { participacao: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-full max-w-24 overflow-hidden rounded-full bg-secondary" aria-hidden>
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, participacao)}%` }} />
      </div>
      <span className="w-12 text-right tabular-nums">{pct.format(participacao)}%</span>
    </div>
  );
}

/**
 * Período de um ou mais anos (Financeiro, 04/12/2026): filtro de anos em lista
 * suspensa (os marcados se somam) e, com um ano só, os meses.
 * `link(anos, mes)` monta a URL; `padrao` é o ano que some da URL.
 */
export function SeletorAnos({
  anos,
  disponiveis,
  mes,
  link,
  padrao,
  comMeses = true,
}: {
  anos: number[];
  disponiveis: number[];
  mes: number | null;
  link: (anos: number[], mes: number | null) => string;
  padrao: number;
  /** Falso nas telas sem filtro de mês (Fluxo de caixa). */
  comMeses?: boolean;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
      <FiltroAnos anos={anos} disponiveis={disponiveis} modelo={link(anos, null)} padrao={padrao} />
      {comMeses && anos.length === 1 ? (
        <nav aria-label="Mês" className="flex flex-wrap gap-1 rounded-lg bg-secondary p-1 ring-1 ring-border ring-inset">
          <Link href={link(anos, null)} aria-current={mes === null ? "page" : undefined} className={CHIP}>
            Ano todo
          </Link>
          {MESES.map((m, k) => (
            <Link key={m} href={link(anos, k + 1)} aria-current={mes === k + 1 ? "page" : undefined} className={CHIP}>
              {m}
            </Link>
          ))}
        </nav>
      ) : comMeses ? (
        <p className="text-sm text-muted-foreground">Anos somados; para ver um mês, deixe um ano só.</p>
      ) : null}
    </div>
  );
}
