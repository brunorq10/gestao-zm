"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FORMA_VAZIA } from "./esquema";
import { FormularioForma } from "./formulario-forma";

export function NovaForma({ rotulo = "Nova forma de pagamento" }: { rotulo?: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button>
          <Plus /> {rotulo}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova forma de pagamento</DialogTitle>
          <DialogDescription>A forma entra no fim da lista de opções exibidas na venda.</DialogDescription>
        </DialogHeader>
        {aberto && (
          <FormularioForma id={null} inicial={FORMA_VAZIA} aoConcluir={() => setAberto(false)} aoVoltar={() => setAberto(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
