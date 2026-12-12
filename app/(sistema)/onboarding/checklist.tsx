"use client";

import { CheckCircle2, Circle, GraduationCap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { SituacaoTexto } from "@/components/estrutura/linha-do-tempo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ItemOnboarding } from "@/lib/regras/onboarding";
import { marcarItemOnboarding, registrarEntregaTreinoInicial } from "./acoes";
import type { ItemVisao, SituacaoVisao } from "./situacao";

type Props = {
  contratoId: number;
  situacao: SituacaoVisao;
  resumo: { texto: string; cor: "critico" | "atencao" | "neutro" | "positivo" };
  podeEditar: boolean; // permissão + contrato em onboarding e não cancelado
  fotosExigidas: number;
  incluiCall: boolean;
  hoje: string;
  fechamento: string;
};

// Checklist de onboarding na ficha do contrato (RN-36 a RN-44).
export function ChecklistOnboarding({ contratoId, situacao, resumo, podeEditar, fotosExigidas, incluiCall, hoje, fechamento }: Props) {
  const [editando, setEditando] = useState<ItemVisao | null>(null);
  const [entregando, setEntregando] = useState(false);

  return (
    <section aria-labelledby="onboarding" className="flex flex-col gap-3 rounded-xl border bg-card shadow-xs p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="onboarding" className="text-sm font-semibold">Onboarding</h2>
          <p id="situacao-onboarding" className="mt-1">
            <SituacaoTexto cor={resumo.cor}>{resumo.texto}</SituacaoTexto>
          </p>
          {situacao.pendenciaAtiva && (
            <p className="mt-2 text-sm text-status-atrasada">Mais de 15 dias desde o fechamento sem entrega do treino inicial.</p>
          )}
          {!situacao.concluido && situacao.prazo && (
            <p className="mt-2 text-xs text-texto-terciario">Prazo de 7 dias úteis contado da conclusão dos quatro itens.</p>
          )}
          {situacao.concluido && situacao.call && <p className="mt-2 text-sm text-muted-foreground">Call de entrega em {situacao.call}.</p>}
        </div>
        {podeEditar && (
          // No celular, a ação principal fica fixa no rodapé (30/11/2026).
          <span className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:border-t max-md:bg-card/95 max-md:p-3 max-md:backdrop-blur max-md:[&>button]:w-full" data-acao-principal>
            <Button onClick={() => setEntregando(true)}>
              <GraduationCap /> Registrar entrega do treino inicial
            </Button>
          </span>
        )}
      </div>

      <ol className="flex flex-col divide-y rounded-lg border">
        {situacao.itens.map((i, n) => (
          <li key={i.item} className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-2">
            <span className="flex items-center gap-2 text-sm">
              {i.data ? (
                <CheckCircle2 className="size-5 shrink-0 text-status-entregue" aria-hidden />
              ) : (
                <Circle className="size-5 shrink-0 text-texto-terciario" aria-hidden />
              )}
              <span>
                {n + 1}. {i.rotulo}
                {i.item === "fotos" && <span className="text-texto-terciario"> ({fotosExigidas} fotos, conforme o plano)</span>}
              </span>
            </span>
            <span className="flex items-center gap-2">
              <span className="text-sm tabular-nums text-muted-foreground" data-item={i.item}>
                {i.data ?? "Pendente"}
              </span>
              {podeEditar && (
                <Button variant="outline" size="sm" className="min-h-11" onClick={() => setEditando(i)} aria-label={`${i.data ? "Alterar" : "Marcar"} ${i.rotulo}`}>
                  {i.data ? "Alterar" : "Marcar concluído"}
                </Button>
              )}
            </span>
          </li>
        ))}
      </ol>

      {editando && (
        <DialogItem contratoId={contratoId} item={editando} hoje={hoje} fechamento={fechamento} aoFechar={() => setEditando(null)} />
      )}
      {entregando && (
        <DialogEntrega
          contratoId={contratoId}
          pendentes={situacao.pendentes}
          incluiCall={incluiCall}
          hoje={hoje}
          fechamento={fechamento}
          aoFechar={() => setEntregando(false)}
        />
      )}
    </section>
  );
}

function DialogItem({ contratoId, item, hoje, fechamento, aoFechar }: { contratoId: number; item: ItemVisao; hoje: string; fechamento: string; aoFechar: () => void }) {
  const router = useRouter();
  const [data, setData] = useState(item.dataIso ?? hoje);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const salvar = (valor: string | null) =>
    iniciar(async () => {
      const r = await marcarItemOnboarding(contratoId, item.item as ItemOnboarding, valor);
      if (!r.ok) return setErro(r.campos?.data ?? r.erro);
      toast.success(valor ? "Item concluído." : "Item desmarcado.");
      aoFechar();
      router.refresh();
    });

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{item.rotulo}</DialogTitle>
          <DialogDescription>Data em que o item foi concluído.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="data-item">Concluído em</Label>
          <Input
            id="data-item"
            type="date"
            value={data}
            min={fechamento}
            max={hoje}
            onChange={(e) => setData(e.target.value)}
            aria-invalid={Boolean(erro)}
            aria-describedby={erro ? "data-item-erro" : undefined}
          />
          {erro && <p id="data-item-erro" role="alert" className="text-sm text-destructive">{erro}</p>}
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {item.dataIso && (
            <Button variant="outline" onClick={() => salvar(null)} disabled={enviando}>
              Desmarcar
            </Button>
          )}
          <Button onClick={() => salvar(data)} disabled={enviando}>
            {enviando ? "Salvando…" : "Salvar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DialogEntrega({
  contratoId,
  pendentes,
  incluiCall,
  hoje,
  fechamento,
  aoFechar,
}: {
  contratoId: number;
  pendentes: string[];
  incluiCall: boolean;
  hoje: string;
  fechamento: string;
  aoFechar: () => void;
}) {
  const router = useRouter();
  const [dataEntrega, setDataEntrega] = useState(hoje);
  const [dataCall, setDataCall] = useState("");
  const [erros, setErros] = useState<Partial<Record<string, string>>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const confirmar = () =>
    iniciar(async () => {
      setErros({});
      setErroGeral(null);
      const r = await registrarEntregaTreinoInicial(contratoId, { data_entrega: dataEntrega, data_call: dataCall });
      if (!r.ok) {
        setErros(r.campos ?? {});
        return setErroGeral(r.erro);
      }
      // RN-40, RN-45: a aluna sai do Onboarding e entra em Trocas de treino, com a Fase 1 aberta.
      toast.success("Treino inicial entregue: o aluno passou para Trocas de treino.", {
        action: { label: "Ver", onClick: () => router.push(`/trocas/${contratoId}`) },
      });
      aoFechar();
      router.refresh();
    });

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Entrega do treino inicial</DialogTitle>
          <DialogDescription>
            Encerra o onboarding, passa o contrato para Ativo e marca o início da vigência e da Fase 1.
          </DialogDescription>
        </DialogHeader>
        {pendentes.length > 0 && (
          <div role="status" className="rounded-lg border border-status-semana7/40 bg-status-semana7/10 px-3 py-2 text-sm text-status-semana7">
            Itens do checklist ainda pendentes: {pendentes.join(", ")}. A entrega pode ser registrada mesmo assim.
          </div>
        )}
        <div className="flex flex-col gap-2">
          <Label htmlFor="data_entrega">Data da entrega</Label>
          <Input
            id="data_entrega"
            type="date"
            value={dataEntrega}
            min={fechamento}
            max={hoje}
            onChange={(e) => setDataEntrega(e.target.value)}
            aria-invalid={Boolean(erros.data_entrega)}
            aria-describedby={erros.data_entrega ? "data_entrega-erro" : "data_entrega-dica"}
          />
          {erros.data_entrega ? (
            <p id="data_entrega-erro" className="text-sm text-destructive">{erros.data_entrega}</p>
          ) : (
            <p id="data_entrega-dica" className="text-xs text-texto-terciario">É o dia zero da Fase 1 e o início da vigência.</p>
          )}
        </div>
        {incluiCall && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="data_call">Data da call de entrega (opcional)</Label>
            <Input
              id="data_call"
              type="date"
              value={dataCall}
              max={hoje}
              onChange={(e) => setDataCall(e.target.value)}
              aria-invalid={Boolean(erros.data_call)}
              aria-describedby={erros.data_call ? "data_call-erro" : "data_call-dica"}
            />
            {erros.data_call ? (
              <p id="data_call-erro" className="text-sm text-destructive">{erros.data_call}</p>
            ) : (
              <p id="data_call-dica" className="text-xs text-texto-terciario">O plano inclui call de entrega.</p>
            )}
          </div>
        )}
        {erroGeral && <p role="alert" className="text-sm text-destructive">{erroGeral}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={aoFechar} disabled={enviando}>
            Voltar
          </Button>
          <Button onClick={confirmar} disabled={enviando}>
            {enviando ? "Registrando…" : "Confirmar entrega"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
