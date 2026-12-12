import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NaoEncontrada() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-sm text-texto-terciario">Erro 404</p>
      <h1 className="text-2xl font-semibold tracking-tight">Página não encontrada</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        O endereço não existe ou a tela ainda não foi construída.
      </p>
      <Button asChild className="mt-2">
        <Link href="/">Voltar ao início</Link>
      </Button>
    </main>
  );
}
