"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNativo } from "@/components/ui/select-nativo";
import { Textarea } from "@/components/ui/textarea";
import { encerrarContrato } from "../acoes";

type Motivo = { id: number; nome: string; exige_justificativa: boolean };

// RN-09, RN-34: encerramento sem renovação, no fim da vigência, com motivo.
export function EncerrarContrato({
  contratoId,
  motivos,
  fimVigencia,
  hoje,
  rotulo = "Encerrar sem renovar",
  destaque = false,
  depois,
}: {
  contratoId: number;
  motivos: Motivo[];
  fimVigencia: string;
  hoje: string;
  /** "Finalizar contrato" na tela de Trocas (05/12/2026). */
  rotulo?: string;
  destaque?: boolean;
  /** Para onde ir depois de encerrar (o contrato sai da fila de Trocas). */
  depois?: string;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  // Não renovação: a data natural é o fim da vigência (editável; 05/12/2026).
  const [data, setData] = useState(fimVigencia <= hoje ? fimVigencia : hoje);
  const [motivo, setMotivo] = useState("");
  const [justificativa, setJustificativa] = useState("");
  const [erros, setErros] = useState<Partial<Record<string, string>>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const exige = motivos.find((m) => String(m.id) === motivo)?.exige_justificativa ?? false;

  const confirmar = () =>
    iniciar(async () => {
      setErros({});
      setErroGeral(null);
      const r = await encerrarContrato(contratoId, { data, motivo_saida_id: motivo, justificativa });
      if (!r.ok) {
        setErros(r.campos ?? {});
        return setErroGeral(r.campos ? null : r.erro);
      }
      toast.success("Contrato encerrado.");
      setAberto(false);
      if (depois) router.push(depois);
      else router.refresh();
    });

  const aria = (campo: string, id: string) => ({ "aria-invalid": Boolean(erros[campo]), "aria-describedby": erros[campo] ? `${id}-erro` : undefined });
  const erro = (campo: string, id: string) =>
    erros[campo] ? (
      <p id={`${id}-erro`} className="text-sm text-destructive">
        {erros[campo]}
      </p>
    ) : null;

  return (
    <>
      <Button variant={destaque ? "default" : "outline"} onClick={() => setAberto(true)}>
        {rotulo}
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{rotulo === "Encerrar sem renovar" ? rotulo : `${rotulo}: não renovou`}</DialogTitle>
            <DialogDescription>
              Não renovação no fim da vigência: sem multa. O motivo é da lista fechada. Parcelas em aberto continuam devidas.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="encerrar-data">Data do encerramento</Label>
            <Input id="encerrar-data" type="date" value={data} min={fimVigencia} max={hoje} onChange={(e) => setData(e.target.value)} {...aria("data", "encerrar-data")} />
            {erro("data", "encerrar-data")}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="encerrar-motivo">Motivo</Label>
            <SelectNativo id="encerrar-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} {...aria("motivo_saida_id", "encerrar-motivo")}>
              <option value="">Escolha…</option>
              {motivos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </SelectNativo>
            {erro("motivo_saida_id", "encerrar-motivo")}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="encerrar-justificativa">Justificativa{exige ? "" : " (opcional)"}</Label>
            <Textarea id="encerrar-justificativa" value={justificativa} onChange={(e) => setJustificativa(e.target.value)} {...aria("justificativa", "encerrar-justificativa")} />
            {erro("justificativa", "encerrar-justificativa")}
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
              {enviando ? "Salvando…" : "Confirmar encerramento"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
