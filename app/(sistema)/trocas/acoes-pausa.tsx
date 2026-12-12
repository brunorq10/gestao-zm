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
import { pausarContrato, retornarDaPausa } from "./acoes";

const hojeIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

// RN-83, RN-84: pausa médica e retorno.
export function AcoesPausa({ contratoId, tipo, inicioPausa, comoItemDeMenu = false }: { contratoId: number; tipo: "pausar" | "retornar"; inicioPausa?: string; comoItemDeMenu?: boolean }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [inicio, setInicio] = useState(hojeIso);
  const [previsao, setPrevisao] = useState("");
  const [motivo, setMotivo] = useState("");
  const [retorno, setRetorno] = useState(hojeIso);
  const [erros, setErros] = useState<Partial<Record<string, string>>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const pausar = tipo === "pausar";

  const confirmar = () =>
    iniciar(async () => {
      setErros({});
      setErroGeral(null);
      const r = pausar
        ? await pausarContrato(contratoId, { inicio, previsao_retorno: previsao, motivo })
        : await retornarDaPausa(contratoId, { retorno });
      if (!r.ok) {
        setErros(r.campos ?? {});
        return setErroGeral(r.campos ? null : r.erro);
      }
      toast.success(pausar ? "Pausa médica registrada." : "Retorno registrado: datas recalculadas.");
      setAberto(false);
      router.refresh();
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
      {comoItemDeMenu ? (
        <button type="button" role="menuitem" className={ITEM_MENU} onClick={() => setAberto(true)}>
          {pausar ? "Registrar pausa médica" : "Registrar retorno da pausa"}
        </button>
      ) : (
        <Button variant={pausar ? "outline" : "default"} onClick={() => setAberto(true)}>
          {pausar ? "Pausa médica" : "Registrar retorno da pausa"}
        </Button>
      )}
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{pausar ? "Pausa médica" : "Retorno da pausa médica"}</DialogTitle>
            <DialogDescription>
              {pausar
                ? "Só por necessidade médica. Congela o ciclo de treino e a vigência; as parcelas não mudam. As trocas ficam bloqueadas até o retorno."
                : `Pausa desde ${inicioPausa}. Os dias pausados somam ao fim da vigência e à próxima troca.`}
            </DialogDescription>
          </DialogHeader>
          {pausar ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="pausa-inicio">Início</Label>
                  <Input id="pausa-inicio" type="date" value={inicio} max={hojeIso()} onChange={(e) => setInicio(e.target.value)} {...aria("inicio", "pausa-inicio")} />
                  {erro("inicio", "pausa-inicio")}
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="pausa-previsao">Previsão de retorno</Label>
                  <Input id="pausa-previsao" type="date" value={previsao} onChange={(e) => setPrevisao(e.target.value)} {...aria("previsao_retorno", "pausa-previsao")} />
                  {erro("previsao_retorno", "pausa-previsao")}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="pausa-motivo">Motivo</Label>
                <Textarea id="pausa-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} {...aria("motivo", "pausa-motivo")} />
                {erro("motivo", "pausa-motivo")}
                <p className="text-xs text-texto-terciario">Quem autoriza é quem está registrando: fica gravado no histórico.</p>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor="pausa-retorno">Data do retorno</Label>
              <Input id="pausa-retorno" type="date" value={retorno} max={hojeIso()} onChange={(e) => setRetorno(e.target.value)} {...aria("retorno", "pausa-retorno")} />
              {erro("retorno", "pausa-retorno")}
            </div>
          )}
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
              {enviando ? "Salvando…" : pausar ? "Confirmar pausa" : "Confirmar retorno"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
