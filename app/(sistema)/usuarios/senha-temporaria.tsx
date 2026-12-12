"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

// Mostra a senha temporária uma única vez. Depois de fechada, não há como
// vê-la de novo: no banco só existe o hash.
export function SenhaTemporaria({ senha, email, aoConcluir }: { senha: string; email: string; aoConcluir: () => void }) {
  const [copiada, setCopiada] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(senha);
      setCopiada(true);
    } catch {
      setCopiada(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Repasse esta senha a quem vai usar a conta <span className="text-foreground">{email}</span>. No primeiro acesso, o
        sistema pede para trocá-la.
      </p>
      <div className="flex items-center gap-2 rounded-lg border bg-muted p-3">
        <code id="senha-temporaria" className="flex-1 font-mono text-lg tracking-wider break-all select-all">
          {senha}
        </code>
        <Button type="button" variant="outline" size="icon" onClick={copiar} aria-label="Copiar senha">
          {copiada ? <Check /> : <Copy />}
        </Button>
      </div>
      <p role="status" className="rounded-lg border border-status-semana7/40 bg-status-semana7/10 px-3 py-2 text-sm text-status-semana7">
        Anote agora: esta senha não será mostrada de novo.
      </p>
      <Button type="button" onClick={aoConcluir}>
        Concluir
      </Button>
    </div>
  );
}
