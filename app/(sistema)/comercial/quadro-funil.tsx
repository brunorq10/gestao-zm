"use client";

// Quadro do funil com arrastar e soltar (11/12/2026). Mudar de coluna exige
// dado (data da call, registro da call, motivo), então soltar o cartão abre
// a janela da etapa; desistir deixa o cartão onde estava. Ninguém volta para
// Novo. Enquanto arrasta, aparecem as áreas Ganho e Perdido. Só no computador:
// no celular as colunas são abas e a mudança é pelos botões da ficha.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { PontoSituacao } from "@/components/estrutura/linha-do-tempo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { CALL_VAZIA, JanelaCall, JanelaFechou, JanelaNaoFechou, JanelaPerdido, JanelaRegistrarCall, type Motivo, type Opcao, type PlanoOferta } from "./acoes-lead";
import { COLUNAS, ROTULO_COLUNA, type CartaoLead, type Coluna } from "./colunas";

type Destino = Coluna | "ganho" | "perdido";
type Janela = { lead: CartaoLead; destino: Destino } | null;

type Props = {
  colunas: Record<Coluna, { total: number; cartoes: CartaoLead[]; verTodos: string | null; vazio: string }>;
  /** Coluna mostrada no celular (as outras ficam nas abas). */
  colunaCelular: Coluna;
  motivos: Motivo[];
  planos: PlanoOferta[];
  objecoes: Opcao[];
  alunas: Opcao[];
  podeCadastrarAluna: boolean;
};

export function QuadroFunil(p: Props) {
  const router = useRouter();
  const [arrastando, setArrastando] = useState<{ lead: CartaoLead; de: Coluna } | null>(null);
  const [sobre, setSobre] = useState<Destino | null>(null);
  const [janela, setJanela] = useState<Janela>(null);

  const aceita = (destino: Destino) => {
    if (!arrastando || destino === arrastando.de) return false;
    if (destino === "novo") return false;
    if (destino === "follow_up") return arrastando.de !== "follow_up";
    return true;
  };
  const soltar = (destino: Destino) => {
    const a = arrastando;
    setArrastando(null);
    setSobre(null);
    if (!a || destino === a.de) return;
    if (destino === "novo") return void toast.error("O lead não volta para Novo.");
    setJanela({ lead: a.lead, destino });
  };
  const alvo = (destino: Destino) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!arrastando) return;
      e.preventDefault();
      // Aceita o soltar mesmo onde não pode, para explicar o porquê (ex.: Novo).
      e.dataTransfer.dropEffect = "move";
      if (sobre !== destino) setSobre(destino);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!(e.currentTarget as Node).contains(e.relatedTarget as Node | null) && sobre === destino) setSobre(null);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      soltar(destino);
    },
  });
  const destaque = (destino: Destino) =>
    arrastando && sobre === destino ? (aceita(destino) ? "ring-2 ring-primary bg-primary/5" : "ring-2 ring-destructive/60") : "";

  const fechar = () => setJanela(null);
  const concluir = () => {
    fechar();
    router.refresh();
  };
  const f = { aoConcluir: concluir, aoVoltar: fechar };

  return (
    <>
      <div data-rolagem data-quadro className="relative lg:grid lg:flex-1! lg:grid-cols-4 lg:gap-3 lg:overflow-hidden!">
        {COLUNAS.map((c) => {
          const col = p.colunas[c];
          return (
            <section
              key={c}
              aria-labelledby={`coluna-${c}`}
              data-coluna={c}
              {...alvo(c)}
              className={`${c === p.colunaCelular ? "flex" : "hidden lg:flex"} min-h-0 flex-col rounded-xl bg-secondary/60 ring-1 ring-border ring-inset transition-colors ${destaque(c)}`}
            >
              <h2 id={`coluna-${c}`} className="flex items-center justify-between px-3 pt-3 pb-2 text-sm font-semibold">
                {ROTULO_COLUNA[c]}
                <span className="rounded-full bg-card px-2 text-xs font-medium tabular-nums text-muted-foreground ring-1 ring-border">{col.total}</span>
              </h2>
              <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
                {col.cartoes.length === 0 && <li className="px-1 py-6 text-center text-sm text-muted-foreground">{col.vazio}</li>}
                {col.cartoes.map((l) => (
                  <li
                    key={l.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(l.id));
                      setArrastando({ lead: l, de: c });
                    }}
                    onDragEnd={() => {
                      setArrastando(null);
                      setSobre(null);
                    }}
                    className={`relative cursor-grab rounded-lg border bg-card shadow-xs transition-colors hover:bg-accent active:cursor-grabbing ${arrastando?.lead.id === l.id ? "opacity-50" : ""}`}
                    data-lead={l.nome}
                    data-prazo={l.prazo ?? undefined}
                  >
                    <Link href={l.href} draggable={false} className="block min-h-11 p-3 pr-12">
                      <p className="truncate font-medium">{l.nome}</p>
                      <p className="truncate text-xs text-muted-foreground">{l.subtitulo}</p>
                      <div className="mt-1.5">
                        <PontoSituacao cor={l.cor} titulo={l.detalhe}>
                          <span className="truncate">{l.linha}</span>
                        </PontoSituacao>
                      </div>
                    </Link>
                    <a
                      href={l.whatsapp}
                      target="_blank"
                      rel="noreferrer"
                      draggable={false}
                      aria-label={`WhatsApp de ${l.nome}`}
                      title="Abrir o WhatsApp"
                      className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      <MessageCircle className="size-4" />
                    </a>
                  </li>
                ))}
                {col.verTodos && (
                  <li>
                    <Button variant="ghost" asChild className="w-full">
                      <Link href={col.verTodos}>Ver todos ({col.total})</Link>
                    </Button>
                  </li>
                )}
              </ul>
            </section>
          );
        })}

        {arrastando && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 hidden grid-cols-2 gap-3 p-3 lg:grid" data-areas-desfecho>
            {(["ganho", "perdido"] as const).map((d) => (
              <div
                key={d}
                {...alvo(d)}
                className={`pointer-events-auto flex h-20 items-center justify-center rounded-xl border-2 border-dashed bg-card/95 text-sm font-semibold shadow-md backdrop-blur ${sobre === d ? "border-primary bg-primary/5 text-foreground" : "text-muted-foreground"}`}
                data-area={d}
              >
                Soltar aqui: {d === "ganho" ? "Ganho (registrar a venda)" : "Perdido"}
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={janela !== null} onOpenChange={(a) => !a && fechar()}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          {janela?.destino === "call_agendada" && <JanelaCall leadId={janela.lead.id} {...f} />}
          {janela?.destino === "call_realizada" && <JanelaRegistrarCall leadId={janela.lead.id} planos={p.planos} objecoes={p.objecoes} call={CALL_VAZIA} {...f} />}
          {janela?.destino === "follow_up" && <JanelaNaoFechou leadId={janela.lead.id} motivos={p.motivos} {...f} />}
          {janela?.destino === "perdido" && <JanelaPerdido leadId={janela.lead.id} motivos={p.motivos} motivoAtual={janela.lead.motivoId} {...f} />}
          {janela?.destino === "ganho" && <JanelaFechou leadId={janela.lead.id} alunaVinculada={janela.lead.alunaVinculada} alunas={p.alunas} podeCadastrarAluna={p.podeCadastrarAluna} aoVoltar={fechar} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
