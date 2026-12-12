"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reativarContrato, suspenderContrato } from "./acoes";

const hojeIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

// RN-68 a RN-70: suspender (manual, acima de 10 dias de atraso) e reativar.
export function AcoesSuspensao({ contratoId, tipo, emAberto }: { contratoId: number; tipo: "suspender" | "reativar"; emAberto: string | null }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [data, setData] = useState(hojeIso);
  const [justificativa, setJustificativa] = useState("");
  const [erros, setErros] = useState<Partial<Record<string, string>>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const suspender = tipo === "suspender";

  const confirmar = () =>
    iniciar(async () => {
      setErros({});
      setErroGeral(null);
      const r = await (suspender ? suspenderContrato : reativarContrato)(contratoId, { data, justificativa });
      if (!r.ok) {
        setErros(r.campos ?? {});
        return setErroGeral(r.campos ? null : r.erro);
      }
      toast.success(suspender ? "Contrato suspenso por inadimplência." : "Contrato reativado.");
      setAberto(false);
      router.refresh();
    });

  return (
    <>
      <Button variant={suspender ? "destructive" : "default"} onClick={() => setAberto(true)}>
        {suspender ? "Suspender por inadimplência" : "Reativar contrato"}
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{suspender ? "Suspender por inadimplência" : "Reativar contrato"}</DialogTitle>
            <DialogDescription>
              {suspender
                ? "Suspende acesso e serviços. Não pausa nem prorroga nada: vigência e fases seguem correndo, e as parcelas continuam exigíveis. As trocas de treino ficam bloqueadas até a reativação."
                : "O contrato volta ao estado de antes da suspensão."}
            </DialogDescription>
          </DialogHeader>
          {!suspender && emAberto && (
            <div role="status" className="rounded-lg border border-status-semana7/40 bg-status-semana7/10 px-3 py-2 text-sm text-status-semana7">
              Ainda há {emAberto} vencido em aberto. A reativação pode ser registrada mesmo assim (ex.: acordo de pagamento).
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="suspensao-data">{suspender ? "Data da suspensão" : "Data da reativação"}</Label>
            <Input id="suspensao-data" type="date" value={data} max={hojeIso()} onChange={(e) => setData(e.target.value)} aria-invalid={Boolean(erros.data)} aria-describedby={erros.data ? "suspensao-data-erro" : undefined} />
            {erros.data && (
              <p id="suspensao-data-erro" className="text-sm text-destructive">
                {erros.data}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="suspensao-justificativa">Justificativa</Label>
            <Textarea
              id="suspensao-justificativa"
              value={justificativa}
              onChange={(e) => setJustificativa(e.target.value)}
              aria-invalid={Boolean(erros.justificativa)}
              aria-describedby={erros.justificativa ? "suspensao-justificativa-erro" : undefined}
            />
            {erros.justificativa && (
              <p id="suspensao-justificativa-erro" className="text-sm text-destructive">
                {erros.justificativa}
              </p>
            )}
          </div>
          {erroGeral && (
            <p role="alert" className="text-sm text-destructive">
              {erroGeral}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setAberto(false)} disabled={enviando}>
              Voltar
            </Button>
            <Button variant={suspender ? "destructive" : "default"} onClick={confirmar} disabled={enviando}>
              {enviando ? "Salvando…" : suspender ? "Confirmar suspensão" : "Confirmar reativação"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
