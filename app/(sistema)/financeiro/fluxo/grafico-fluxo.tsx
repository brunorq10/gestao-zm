"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type PontoFluxo = {
  mes: string;
  // Alturas das barras (só geometria; os valores exibidos vêm formatados do servidor).
  entradas: number;
  saidas: number;
  texto: { entradas: string; saidas: string; saldo: string };
};

// Pedido de 04/12/2026: só entradas × saídas, mês a mês. Verde = dinheiro que
// entrou (líquido na conta); vermelho = saídas (pedido do usuário, 04/12/2026).
export const SERIES = [
  { chave: "entradas", rotulo: "Entradas (líquido na conta)", cor: "var(--status-entregue)" },
  { chave: "saidas", rotulo: "Saídas (despesas pagas)", cor: "var(--status-atrasada)" },
] as const;

const compacto = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 });

export function GraficoFluxo({ pontos }: { pontos: PontoFluxo[] }) {
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="sr-only">Entradas e saídas por mês. Os mesmos valores estão nos cartões e na tabela.</figcaption>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legenda">
        {SERIES.map((s) => (
          <li key={s.chave} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: s.cor }} aria-hidden />
            {s.rotulo}
          </li>
        ))}
      </ul>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={pontos} margin={{ top: 8, right: 8, bottom: 0, left: 8 }} barCategoryGap="24%" barGap={3}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="mes" tickLine={false} axisLine={{ stroke: "var(--border)" }} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
            <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--texto-terciario)", fontSize: 11 }} tickFormatter={(v: number) => compacto.format(v)} width={64} />
            <Tooltip cursor={{ fill: "color-mix(in srgb, var(--primary) 8%, transparent)" }} content={<Dica />} />
            {SERIES.map((s) => (
              <Bar key={s.chave} dataKey={s.chave} name={s.rotulo} fill={s.cor} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

function Dica({ active, payload, label }: { active?: boolean; payload?: Array<{ payload: PontoFluxo }>; label?: string }) {
  const ponto = payload?.[0]?.payload;
  if (!active || !ponto) return null;
  return (
    <div className="rounded-lg border bg-card px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-foreground">{label}</p>
      <ul className="flex flex-col gap-0.5">
        {SERIES.map((s) => (
          <li key={s.chave} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-sm" style={{ background: s.cor }} aria-hidden />
              {s.rotulo}
            </span>
            <span className="tabular-nums text-foreground">{ponto.texto[s.chave]}</span>
          </li>
        ))}
        <li className="mt-1 flex items-center justify-between gap-4 border-t pt-1 font-medium">
          <span>Saldo do mês</span>
          <span className="tabular-nums">{ponto.texto.saldo}</span>
        </li>
      </ul>
    </div>
  );
}
