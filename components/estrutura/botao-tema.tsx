"use client";

import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { COOKIE_TEMA, type Tema } from "@/lib/tema";

// Alterna claro/escuro na hora, sem recarregar: troca a classe do <html>
// e grava o cookie lido pelo layout raiz nas próximas páginas.
export function BotaoTema({ inicial, className }: { inicial: Tema; className?: string }) {
  const [tema, setTema] = useState<Tema>(inicial);
  const proximo: Tema = tema === "escuro" ? "claro" : "escuro";
  const rotulo = proximo === "escuro" ? "Usar modo escuro" : "Usar modo claro";

  function alternar() {
    document.documentElement.classList.toggle("dark", proximo === "escuro");
    document.cookie = `${COOKIE_TEMA}=${proximo}; path=/; max-age=31536000; samesite=lax`;
    setTema(proximo);
  }

  return (
    <Button variant="ghost" size="icon" className={className} onClick={alternar} aria-label={rotulo} title={rotulo} data-alternar-tema={tema}>
      {tema === "escuro" ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}
