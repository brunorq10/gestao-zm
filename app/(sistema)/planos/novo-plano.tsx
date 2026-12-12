"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PLANO_VAZIO } from "./esquema";
import { FormularioPlano } from "./formulario-plano";

export function NovoPlano({ rotulo = "Novo plano" }: { rotulo?: string }) {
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
          <DialogTitle>Novo plano</DialogTitle>
          <DialogDescription>
            As condições valem para vendas futuras. Contratos guardam as condições do momento da venda.
          </DialogDescription>
        </DialogHeader>
        {aberto && (
          <FormularioPlano id={null} inicial={PLANO_VAZIO} aoConcluir={() => setAberto(false)} aoVoltar={() => setAberto(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
