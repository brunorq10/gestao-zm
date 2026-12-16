"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import { Button } from "@/components/ui/button";

// Falha ao carregar uma tela: o menu continua no lugar e dá para tentar de novo.
export default function ErroNaTela({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  // reset() sozinho remonta a tela com a mesma falha: é preciso buscar os dados de novo.
  const tentar = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-[12px] border bg-card p-6">
      <h1 className="text-lg font-semibold">Não foi possível carregar esta tela</h1>
      <p className="text-sm text-muted-foreground">Nenhum dado foi perdido. Verifique a conexão e tente de novo.</p>
      <Button onClick={tentar}>Tentar de novo</Button>
      {error.digest && <p className="text-xs text-muted-foreground">Código do erro: {error.digest}</p>}
    </div>
  );
}
