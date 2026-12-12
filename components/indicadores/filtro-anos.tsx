"use client";

// Filtro de anos do Financeiro (04/12/2026): lista suspensa com caixas de
// marcar; os anos marcados se somam. Aplica ao clicar em "Aplicar".
import { Check, ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function rotulo(anos: number[]): string {
  if (anos.length === 1) return String(anos[0]);
  const seguidos = anos.every((a, i) => i === 0 || a === anos[i - 1]! + 1);
  return seguidos ? `${anos[0]}–${anos[anos.length - 1]}` : anos.join(", ");
}

/**
 * `modelo`: a URL atual da tela (com os demais filtros); o filtro troca só o
 * parâmetro `anos` e volta o mês para o padrão.
 */
export function FiltroAnos({ anos, disponiveis, modelo, padrao }: { anos: number[]; disponiveis: number[]; modelo: string; padrao: number }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [marcados, setMarcados] = useState<number[]>(anos);

  const alternar = (a: number) => setMarcados((m) => (m.includes(a) ? m.filter((x) => x !== a) : [...m, a].sort((x, y) => x - y)));
  const aplicar = () => {
    const u = new URL(modelo, window.location.origin);
    if (marcados.length === 1 && marcados[0] === padrao) u.searchParams.delete("anos");
    else u.searchParams.set("anos", marcados.join(","));
    u.searchParams.delete("ano");
    u.searchParams.delete("mes");
    u.searchParams.delete("pagina");
    setAberto(false);
    router.push(u.pathname + u.search);
  };

  return (
    <Popover
      open={aberto}
      onOpenChange={(a) => {
        setAberto(a);
        if (a) setMarcados(anos);
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" className="min-w-40 justify-between" aria-label={`Filtro de anos: ${rotulo(anos)}`}>
          <span>
            <span className="text-muted-foreground">{anos.length > 1 ? "Anos:" : "Ano:"}</span> <span className="font-medium tabular-nums">{rotulo(anos)}</span>
          </span>
          <ChevronDown className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2">
        <p className="px-2 pt-1 pb-2 text-xs text-muted-foreground">Marque um ou mais anos; os valores se somam.</p>
        <ul className="flex flex-col" role="group" aria-label="Anos">
          {disponiveis.map((a) => {
            const marcado = marcados.includes(a);
            return (
              <li key={a}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm hover:bg-accent">
                  <input type="checkbox" checked={marcado} onChange={() => alternar(a)} className="sr-only" />
                  <span aria-hidden className={`flex size-5 items-center justify-center rounded border ${marcado ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background"}`}>
                    {marcado && <Check className="size-3.5" />}
                  </span>
                  <span className="tabular-nums">{a}</span>
                </label>
              </li>
            );
          })}
        </ul>
        <div className="mt-2 flex gap-2 border-t pt-2">
          <Button variant="ghost" className="flex-1" onClick={() => setMarcados(disponiveis)}>
            Todos
          </Button>
          <Button className="flex-1" onClick={aplicar} disabled={marcados.length === 0}>
            Aplicar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
