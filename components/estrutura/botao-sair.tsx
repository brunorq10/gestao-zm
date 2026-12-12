"use client";

import { signOut } from "next-auth/react";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { PAGINA_ENTRADA } from "@/lib/auth/config";

// Sair pela rota do Auth.js (/api/auth/signout), que fica fora do
// middleware: nela nada regrava o cookie de sessão que o signOut apaga.
export function BotaoSair({ children, ...props }: Omit<React.ComponentProps<typeof Button>, "onClick" | "type">) {
  const [saindo, iniciar] = useTransition();
  return (
    <Button type="button" disabled={saindo} onClick={() => iniciar(() => signOut({ redirectTo: PAGINA_ENTRADA }))} {...props}>
      {children}
    </Button>
  );
}
