"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ITEM_MENU } from "@/components/estrutura/mais-acoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { marcarAbandono, registrarVoltaAbandono } from "../acoes";

const hojeIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

// RN-85: marcar abandono (manual) e registrar a volta da aluna.
export function AcoesAbandono({ contratoId, tipo, comoItemDeMenu = false }: { contratoId: number; tipo: "marcar" | "voltar"; comoItemDeMenu?: boolean }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [data, setData] = useState(hojeIso);
  const [justificativa, setJustificativa] = useState("");
  const [erros, setErros] = useState<Partial<Record<string, string>>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const marcar = tipo === "marcar";

  const confirmar = () =>
    iniciar(async () => {
      setErros({});
      setErroGeral(null);
      const r = await (marcar ? marcarAbandono : registrarVoltaAbandono)(contratoId, { data, justificativa });
      if (!r.ok) {
        setErros(r.campos ?? {});
        return setErroGeral(r.campos ? null : r.erro);
      }
      toast.success(marcar ? "Abandono registrado." : "Volta registrada.");
      setAberto(false);
      router.refresh();
    });

  return (
    <>
      {comoItemDeMenu ? (
        <button type="button" role="menuitem" className={ITEM_MENU} onClick={() => setAberto(true)}>
          {marcar ? "Marcar abandono" : "Registrar volta do aluno"}
        </button>
      ) : (
        <Button variant={marcar ? "outline" : "default"} onClick={() => setAberto(true)}>
          {marcar ? "Marcar abandono" : "Registrar volta do aluno"}
        </Button>
      )}
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{marcar ? "Marcar abandono" : "Registrar volta do aluno"}</DialogTitle>
            <DialogDescription>
              {marcar
                ? "Abandono é estado, não cancelamento: mais de 30 dias sem interação. O contrato segue válido — vigência correndo e parcelas exigíveis. As trocas de treino saem da fila até a volta."
                : "O contrato volta ao estado de antes do abandono. A vigência não foi prorrogada."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="abandono-data">{marcar ? "Constatado em" : "Data da volta"}</Label>
            <Input id="abandono-data" type="date" value={data} max={hojeIso()} onChange={(e) => setData(e.target.value)} aria-invalid={Boolean(erros.data)} aria-describedby={erros.data ? "abandono-data-erro" : undefined} />
            {erros.data && (
              <p id="abandono-data-erro" className="text-sm text-destructive">
                {erros.data}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="abandono-justificativa">Justificativa</Label>
            <Textarea
              id="abandono-justificativa"
              value={justificativa}
              onChange={(e) => setJustificativa(e.target.value)}
              aria-invalid={Boolean(erros.justificativa)}
              aria-describedby={erros.justificativa ? "abandono-justificativa-erro" : undefined}
            />
            {erros.justificativa && (
              <p id="abandono-justificativa-erro" className="text-sm text-destructive">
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
            <Button onClick={confirmar} disabled={enviando}>
              {enviando ? "Salvando…" : marcar ? "Confirmar abandono" : "Confirmar volta"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
