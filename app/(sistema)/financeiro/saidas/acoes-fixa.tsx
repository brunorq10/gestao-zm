"use client";

// Ações de uma despesa fixa: editar, encerrar (último mês) e reabrir.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { HistoricoRegistro } from "@/components/historico/historico-registro";
import { ITEM_MENU, MaisAcoes } from "@/components/estrutura/mais-acoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { valorParaCampo } from "@/lib/regras/moeda";
import { encerrarFixa, reabrirFixa } from "./acoes";
import { Campo, type Categoria } from "./campos";
import { JanelaFixa } from "./formulario-fixa";
import type { FixaVisao } from "./tipos";

type Janela = "editar" | "encerrar" | "historico" | null;

export function AcoesFixa({ fixa, categorias, mesAtual }: { fixa: FixaVisao; categorias: Categoria[]; mesAtual: string }) {
  const [janela, setJanela] = useState<Janela>(null);
  const fechar = () => setJanela(null);
  return (
    <div className="flex shrink-0 items-center justify-end gap-2">
      <Button variant="outline" onClick={() => setJanela("editar")}>
        Editar
      </Button>
      <MaisAcoes>
        {fixa.encerrada ? (
          <Reabrir id={fixa.id} />
        ) : (
          <button type="button" role="menuitem" className={ITEM_MENU} onClick={() => setJanela("encerrar")}>
            Encerrar (parar de lançar)
          </button>
        )}
        <button type="button" role="menuitem" className={ITEM_MENU} onClick={() => setJanela("historico")}>
          Histórico
        </button>
      </MaisAcoes>

      <JanelaFixa
        aberta={janela === "editar"}
        aoFechar={fechar}
        categorias={categorias}
        mesAtual={mesAtual}
        id={fixa.id}
        inicial={{
          descricao: fixa.descricao,
          categoria_id: String(fixa.categoriaId),
          valor: valorParaCampo(fixa.valor),
          dia_vencimento: String(fixa.dia),
          forma: fixa.forma,
          automatico: fixa.automatico ? "sim" : "nao",
          inicio: fixa.inicio,
          observacao: fixa.observacao ?? "",
        }}
      />

      <Dialog open={janela === "encerrar" || janela === "historico"} onOpenChange={(a) => !a && fechar()}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{janela === "encerrar" ? "Encerrar despesa fixa" : "Histórico"}</DialogTitle>
            <DialogDescription>{fixa.descricao}</DialogDescription>
          </DialogHeader>
          {janela === "encerrar" && <FormEncerrar id={fixa.id} mesAtual={mesAtual} inicio={fixa.inicio} fechar={fechar} />}
          {janela === "historico" && <HistoricoRegistro tabela="despesas_fixas" registroId={fixa.id} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FormEncerrar({ id, mesAtual, inicio, fechar }: { id: number; mesAtual: string; inicio: string; fechar: () => void }) {
  const router = useRouter();
  const [mes, setMes] = useState(mesAtual < inicio ? inicio : mesAtual);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await encerrarFixa(id, mes);
          if (!r.ok) return setErro(Object.values(r.campos ?? {})[0] ?? r.erro);
          toast.success("Despesa fixa encerrada.");
          fechar();
          router.refresh();
        });
      }}
    >
      <p className="text-sm text-muted-foreground">Os lançamentos depois desse mês que ainda não foram pagos são cancelados. O histórico continua.</p>
      <Campo id="ultimo-mes" rotulo="Último mês com lançamento" erro={erro ?? undefined}>
        <Input id="ultimo-mes" type="month" value={mes} min={inicio} onChange={(e) => setMes(e.target.value)} />
      </Campo>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={fechar} disabled={enviando}>
          Voltar
        </Button>
        <Button type="submit" disabled={enviando}>
          {enviando ? "Encerrando…" : "Encerrar"}
        </Button>
      </div>
    </form>
  );
}

function Reabrir({ id }: { id: number }) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  return (
    <button
      type="button"
      role="menuitem"
      className={ITEM_MENU}
      disabled={enviando}
      onClick={() =>
        iniciar(async () => {
          const r = await reabrirFixa(id);
          if (!r.ok) return void toast.error(r.erro);
          toast.success("Despesa fixa reaberta: volta a lançar todo mês.");
          router.refresh();
        })
      }
    >
      Reabrir (voltar a lançar)
    </button>
  );
}
