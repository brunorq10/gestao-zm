import * as React from "react";
import { cn } from "cn";

// <select> nativo com a aparência do Input: no celular abre o seletor do
// próprio sistema, melhor para listas longas (ex.: países).
function SelectNativo({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="select-nativo"
      className={cn(
        "h-11 w-full min-w-0 rounded-lg border border-input bg-card px-2.5 shadow-xs dark:bg-input/30 text-base text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm [&>option]:bg-popover",
        className,
      )}
      {...props}
    />
  );
}

export { SelectNativo };
