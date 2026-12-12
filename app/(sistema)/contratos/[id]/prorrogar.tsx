"use client";

// Prorrogação manual da vigência (decisão do usuário, 10/12/2026): N dias com
// justificativa, mostrando já a nova data de fim. Também o cancelamento de uma
// prorrogação lançada por engano.
import { CalendarPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ITEM_MENU } from "@/components/estrutura/mais-acoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cancelarProrrogacao, prorrogarVigencia } from "../acoes";

const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const somar = (iso: string, dias: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

/** `fimAtual`: fim da vigência hoje (yyyy-mm-dd). `sugestao`: dias sugeridos (ex.: atraso acumulado). */
export function ProrrogarVigencia({ contratoId, fimAtual, comoItemDeMenu = false, destaque = false }: { contratoId: number; fimAtual: string; comoItemDeMenu?: boolean; destaque?: boolean }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [dias, setDias] = useState("");
  const [justificativa, setJustificativa] = useState("");
  const [erros, setErros] = useState<Partial<Record<string, string>>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const n = Number(dias);
  const valido = Number.isInteger(n) && n >= 1 && n <= 365;

  const confirmar = () =>
    iniciar(async () => {
      setErros({});
      setErroGeral(null);
      const r = await prorrogarVigencia(contratoId, { dias, justificativa });
      if (!r.ok) {
        setErros(r.campos ?? {});
        return setErroGeral(r.campos ? null : r.erro);
      }
      toast.success(`Vigência prorrogada até ${br(somar(fimAtual, n))}.`);
      setAberto(false);
      setDias("");
      setJustificativa("");
      router.refresh();
    });

  return (
    <>
      {comoItemDeMenu ? (
        <button type="button" role="menuitem" className={ITEM_MENU} onClick={() => setAberto(true)}>
          Prorrogar vigência
        </button>
      ) : (
        <Button variant={destaque ? "default" : "outline"} onClick={() => setAberto(true)}>
          <CalendarPlus /> Prorrogar vigência
        </Button>
      )}
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Prorrogar vigência</DialogTitle>
            <DialogDescription>
              Estende o fim do contrato, hoje em {br(fimAtual)}. Use quando houver motivo (por exemplo, atraso da consultoria). As fases continuam contando da entrega real.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="dias-prorrogacao">Dias a mais</Label>
              <Input id="dias-prorrogacao" inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value.replace(/\D/g, ""))} placeholder="Ex.: 21" aria-invalid={Boolean(erros.dias)} />
              {erros.dias ? (
                <p className="text-sm text-destructive">{erros.dias}</p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Novo fim da vigência: <span className="font-medium text-foreground tabular-nums">{valido ? br(somar(fimAtual, n)) : "—"}</span>
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="justificativa-prorrogacao">Justificativa</Label>
              <Textarea id="justificativa-prorrogacao" rows={3} value={justificativa} onChange={(e) => setJustificativa(e.target.value)} aria-invalid={Boolean(erros.justificativa)} />
              {erros.justificativa && <p className="text-sm text-destructive">{erros.justificativa}</p>}
            </div>
            {erroGeral && (
              <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {erroGeral}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => setAberto(false)} disabled={enviando}>
                Voltar
              </Button>
              <Button onClick={confirmar} disabled={enviando}>
                {enviando ? "Salvando…" : "Confirmar prorrogação"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function CancelarProrrogacao({ id, dias }: { id: number; dias: number }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  return (
    <>
      <Button variant="ghost" size="sm" className="min-h-11 text-destructive" onClick={() => setAberto(true)}>
        Cancelar
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancelar prorrogação</DialogTitle>
            <DialogDescription>Para prorrogação lançada por engano. Os {dias} dias saem do fim da vigência; o registro fica no histórico.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`cancelar-prorrogacao-${id}`}>Justificativa</Label>
              <Textarea id={`cancelar-prorrogacao-${id}`} rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} />
              {erro && <p className="text-sm text-destructive">{erro}</p>}
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => setAberto(false)} disabled={enviando}>
                Voltar
              </Button>
              <Button
                variant="destructive"
                disabled={enviando}
                onClick={() =>
                  iniciar(async () => {
                    const r = await cancelarProrrogacao(id, texto);
                    if (!r.ok) return setErro(Object.values(r.campos ?? {})[0] ?? r.erro);
                    toast.success("Prorrogação cancelada.");
                    setAberto(false);
                    router.refresh();
                  })
                }
              >
                {enviando ? "Cancelando…" : "Cancelar prorrogação"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
