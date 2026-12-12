"use client";

// Peças de formulário das saídas.
import type { ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNativo } from "@/components/ui/select-nativo";
import { FORMAS_DESPESA, ROTULO_FORMA_DESPESA } from "./tipos";

export type Categoria = { id: number; nome: string };

export function Campo({ id, rotulo, erro, dica, children }: { id: string; rotulo: string; erro?: string; dica?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      {children}
      {erro ? (
        <p id={`${id}-erro`} className="text-sm text-destructive">
          {erro}
        </p>
      ) : dica ? (
        <p className="text-xs text-texto-terciario">{dica}</p>
      ) : null}
    </div>
  );
}

export function CampoTexto({ id, rotulo, erro, registro, dica, ...resto }: { id: string; rotulo: string; erro?: string; registro: UseFormRegisterReturn; dica?: ReactNode } & Omit<React.ComponentProps<"input">, "id">) {
  return (
    <Campo id={id} rotulo={rotulo} erro={erro} dica={dica}>
      <Input id={id} aria-invalid={Boolean(erro)} aria-describedby={erro ? `${id}-erro` : undefined} {...resto} {...registro} />
    </Campo>
  );
}

export function CampoCategoria({ erro, registro, categorias }: { erro?: string; registro: UseFormRegisterReturn; categorias: Categoria[] }) {
  return (
    <Campo id="categoria_id" rotulo="Categoria" erro={erro}>
      <SelectNativo id="categoria_id" aria-invalid={Boolean(erro)} {...registro}>
        <option value="">Escolha…</option>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome}
          </option>
        ))}
      </SelectNativo>
    </Campo>
  );
}

export function CampoForma({ erro, registro }: { erro?: string; registro: UseFormRegisterReturn }) {
  return (
    <Campo id="forma" rotulo="Como é pago" erro={erro}>
      <SelectNativo id="forma" aria-invalid={Boolean(erro)} {...registro}>
        <option value="">Escolha…</option>
        {FORMAS_DESPESA.map((f) => (
          <option key={f} value={f}>
            {ROTULO_FORMA_DESPESA[f]}
          </option>
        ))}
      </SelectNativo>
    </Campo>
  );
}

/** Pergunta do pedido de 04/12/2026: o pagamento é automático? */
export function CampoAutomatico({ erro, registro }: { erro?: string; registro: UseFormRegisterReturn }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">O pagamento é automático?</legend>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["sim", "Sim", "Débito ou cartão: conta como pago no vencimento."],
            ["nao", "Não", "Fica a pagar até você marcar como pago."],
          ] as const
        ).map(([valor, rotulo, dica]) => (
          <label key={valor} className="flex min-h-11 cursor-pointer flex-col gap-0.5 rounded-lg border p-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5">
            <span className="flex items-center gap-2 font-medium">
              <input type="radio" value={valor} {...registro} className="accent-primary" />
              {rotulo}
            </span>
            <span className="text-xs text-muted-foreground">{dica}</span>
          </label>
        ))}
      </div>
      {erro && <p className="text-sm text-destructive">{erro}</p>}
    </fieldset>
  );
}
