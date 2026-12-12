"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { MOTIVO_VAZIO } from "./esquema";
import { FormularioMotivo } from "./formulario-motivo";
import { CONFIG_TIPO, type TipoMotivo } from "./tipos";

export function NovoMotivo({ tipo, rotulo = "Novo motivo" }: { tipo: TipoMotivo; rotulo?: string }) {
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
          <DialogTitle>Novo motivo</DialogTitle>
          <DialogDescription>Em {CONFIG_TIPO[tipo].aba.toLowerCase()}. Entra no fim da lista de opções.</DialogDescription>
        </DialogHeader>
        {aberto && (
          <FormularioMotivo tipo={tipo} id={null} inicial={MOTIVO_VAZIO} aoConcluir={() => setAberto(false)} aoVoltar={() => setAberto(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
