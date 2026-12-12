"use client";

import { History } from "lucide-react";
import { useState } from "react";
import { HistoricoRegistro } from "@/components/historico/historico-registro";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// RN-89: as fases fazem parte do histórico do contrato (um único histórico).
export function HistoricoTrocas({ contratoId, titulo }: { contratoId: number; titulo: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setAberto(true)}>
        <History /> Histórico
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Histórico do contrato</DialogTitle>
            <DialogDescription>{titulo}</DialogDescription>
          </DialogHeader>
          {aberto && <HistoricoRegistro tabela="contratos" registroId={contratoId} />}
          <Button variant="outline" onClick={() => setAberto(false)}>
            Voltar
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
