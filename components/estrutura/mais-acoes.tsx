"use client";

// Menu "Mais ações (⋯)" das fichas (30/11/2026): ações raras ou destrutivas
// saem do corpo da tela. O painel só é escondido — o conteúdo continua
// montado, para que as janelas de confirmação abertas a partir dele não sumam
// quando o menu fecha.
import { MoreHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export function MaisAcoes({ children, rotulo = "Mais ações" }: { children: React.ReactNode; rotulo?: string }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  return (
    <div ref={caixa} className="relative">
      <Button variant="outline" onClick={() => setAberto((a) => !a)} aria-expanded={aberto} aria-haspopup="menu" aria-label={rotulo} title={rotulo}>
        <MoreHorizontal />
        <span className="sm:hidden">{rotulo}</span>
      </Button>
      <div
        role="menu"
        // Clique num item: fecha o menu (a janela do item abre por cima).
        onClick={() => setAberto(false)}
        className={`absolute left-0 z-40 mt-2 w-64 sm:left-auto sm:right-0 flex-col gap-1 rounded-xl border bg-popover p-1.5 shadow-md ${aberto ? "flex" : "hidden"}`}
      >
        {children}
      </div>
    </div>
  );
}

/** Estilo de item do menu, para botões que abrem janelas. */
export const ITEM_MENU =
  "flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-medium transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none";
