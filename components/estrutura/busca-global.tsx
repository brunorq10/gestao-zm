"use client";

// Busca global (Ctrl+K): abre de qualquer tela; setas escolhem, Enter abre.
import { Handshake, Search, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { buscarGlobal, type ResultadoBusca } from "@/app/(sistema)/_busca/acoes";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export function BuscaGlobal({ variante }: { variante: "barra" | "icone" }) {
  const router = useRouter();
  const [aberta, setAberta] = useState(false);
  const [termo, setTermo] = useState("");
  const [resultados, setResultados] = useState<ResultadoBusca[]>([]);
  const [ativo, setAtivo] = useState(0);
  const [buscando, iniciar] = useTransition();
  const pedido = useRef(0);

  // Ctrl+K / Cmd+K abre de qualquer lugar (só a instância da barra escuta).
  useEffect(() => {
    if (variante !== "barra") return;
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAberta(true);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [variante]);

  // Busca enquanto digita, com uma pequena espera; ignora respostas antigas.
  useEffect(() => {
    const atual = ++pedido.current;
    const espera = setTimeout(() => {
      if (termo.trim().length < 2) {
        setResultados([]);
        return;
      }
      iniciar(async () => {
        const r = await buscarGlobal(termo);
        if (atual === pedido.current) {
          setResultados(r);
          setAtivo(0);
        }
      });
    }, 200);
    return () => clearTimeout(espera);
  }, [termo]);

  const abrir = (r: ResultadoBusca) => {
    setAberta(false);
    setTermo("");
    router.push(r.href);
  };

  return (
    <>
      {variante === "barra" ? (
        <button
          type="button"
          onClick={() => setAberta(true)}
          className="flex size-10 min-w-10 shrink items-center justify-center gap-2 overflow-hidden rounded-lg border bg-background text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground xl:h-9 xl:w-56 xl:justify-start xl:px-3"
          aria-label="Buscar aluno ou lead (Ctrl+K)"
        >
          <Search className="size-4 shrink-0" aria-hidden />
          {/* Abaixo de 1280 px fica só a lupa, para não apertar as abas. */}
          <span className="hidden flex-1 text-left xl:inline">Buscar…</span>
          <kbd className="hidden shrink-0 rounded border xl:inline bg-card px-1.5 text-[10px] font-medium">Ctrl K</kbd>
        </button>
      ) : (
        <button type="button" onClick={() => setAberta(true)} aria-label="Buscar aluno ou lead" className="flex size-11 items-center justify-center rounded-lg text-sidebar-foreground hover:bg-sidebar-accent">
          <Search className="size-5" />
        </button>
      )}

      <Dialog open={aberta} onOpenChange={setAberta}>
        <DialogContent className="top-[15%] translate-y-0 gap-0 p-0 sm:max-w-xl" showCloseButton={false}>
          <DialogTitle className="sr-only">Buscar</DialogTitle>
          <DialogDescription className="sr-only">Busque um aluno por nome ou CPF, ou um lead por nome.</DialogDescription>
          <div className="flex items-center gap-2 border-b px-4">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              autoFocus
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setAtivo((a) => Math.min(a + 1, resultados.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setAtivo((a) => Math.max(a - 1, 0));
                } else if (e.key === "Enter" && resultados[ativo]) {
                  e.preventDefault();
                  abrir(resultados[ativo]);
                }
              }}
              placeholder="Nome ou CPF do aluno, nome do lead…"
              aria-label="Buscar"
              role="combobox"
              aria-expanded={resultados.length > 0}
              aria-controls="busca-resultados"
              aria-activedescendant={resultados[ativo] ? `busca-${ativo}` : undefined}
              className="h-12 w-full bg-transparent text-base outline-none placeholder:text-texto-terciario"
            />
            {buscando && <span className="text-xs text-texto-terciario">buscando…</span>}
          </div>
          <ul id="busca-resultados" role="listbox" aria-label="Resultados" className="max-h-80 overflow-y-auto p-2">
            {termo.trim().length < 2 ? (
              <li className="px-3 py-6 text-center text-sm text-texto-terciario">Digite pelo menos 2 letras.</li>
            ) : resultados.length === 0 && !buscando ? (
              <li className="px-3 py-6 text-center text-sm text-texto-terciario">Nada encontrado para “{termo.trim()}”.</li>
            ) : (
              resultados.map((r, i) => {
                const Icone = r.tipo === "aluno" ? UserRound : Handshake;
                return (
                  <li
                    key={`${r.tipo}-${r.id}`}
                    id={`busca-${i}`}
                    role="option"
                    aria-selected={i === ativo}
                    onMouseEnter={() => setAtivo(i)}
                    onClick={() => abrir(r)}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 aria-selected:bg-accent"
                    data-resultado={r.titulo}
                  >
                    <Icone className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{r.titulo}</span>
                      <span className="block truncate text-xs text-muted-foreground">{r.detalhe}</span>
                    </span>
                  </li>
                );
              })
            )}
          </ul>
          <p className="border-t px-4 py-2 text-[11px] text-texto-terciario">↑ ↓ para escolher · Enter para abrir · Esc para fechar</p>
        </DialogContent>
      </Dialog>
    </>
  );
}
