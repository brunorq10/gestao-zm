import { Inbox } from "lucide-react";

// Estado vazio padrão (BRD seção 14): nunca tela em branco — diz por que
// está vazio e o que fazer.
export function EstadoVazio({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card/50 px-6 py-14 text-center">
      <span aria-hidden className="mb-1 flex size-11 items-center justify-center rounded-full bg-secondary text-texto-terciario ring-1 ring-border">
        <Inbox className="size-5" />
      </span>
      <p className="font-semibold">{titulo}</p>
      <p className="max-w-md text-sm text-muted-foreground">{descricao}</p>
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}
