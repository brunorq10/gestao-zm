"use client";

// Ações de um lançamento de saída: marcar como pago (manual), editar,
// desfazer o pagamento, cancelar (com justificativa) e ver o histórico.
import Decimal from "decimal.js";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { HistoricoRegistro } from "@/components/historico/historico-registro";
import { ITEM_MENU, MaisAcoes } from "@/components/estrutura/mais-acoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatarMoeda } from "@/lib/formatacao";
import { valorParaCampo } from "@/lib/regras/moeda";
import { cancelarSaida, desmarcarPagamento, marcarComoPaga } from "./acoes";
import { Campo, type Categoria } from "./campos";
import { JanelaSaida } from "./formulario-saida";
import type { Resultado, SaidaVisao } from "./tipos";

type Janela = "pagar" | "editar" | "cancelar" | "historico" | null;
const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export function AcoesSaida({ saida, categorias, hoje }: { saida: SaidaVisao; categorias: Categoria[]; hoje: string }) {
  const [janela, setJanela] = useState<Janela>(null);
  const fechar = () => setJanela(null);
  const podePagar = !saida.cancelada && !saida.automatico && !saida.pagoEm;
  const titulo = `${saida.descricao} · ${formatarMoeda(new Decimal(saida.valor))} · vence ${br(saida.vencimento)}`;
  return (
    <div className="flex shrink-0 items-center justify-end gap-2">
      {podePagar && <Button onClick={() => setJanela("pagar")}>Marcar como pago</Button>}
      <MaisAcoes>
        {!saida.cancelada && (
          <button type="button" role="menuitem" className={ITEM_MENU} onClick={() => setJanela("editar")}>
            Editar
          </button>
        )}
        {!saida.cancelada && saida.pagoEm && <DesfazerPagamento id={saida.id} />}
        <button type="button" role="menuitem" className={ITEM_MENU} onClick={() => setJanela("historico")}>
          Histórico
        </button>
        {!saida.cancelada && (
          <button type="button" role="menuitem" className={`${ITEM_MENU} text-destructive`} onClick={() => setJanela("cancelar")}>
            Cancelar lançamento
          </button>
        )}
      </MaisAcoes>

      <JanelaSaida
        aberta={janela === "editar"}
        aoFechar={fechar}
        categorias={categorias}
        hoje={hoje}
        id={saida.id}
        daFixa={saida.fixa !== null}
        inicial={{
          descricao: saida.descricao,
          categoria_id: String(saida.categoriaId),
          valor: valorParaCampo(saida.valor),
          vencimento: saida.vencimento,
          forma: saida.forma,
          automatico: saida.automatico ? "sim" : "nao",
          pago_em: saida.pagoEm ?? "",
          observacao: saida.observacao ?? "",
        }}
      />

      <Dialog open={janela === "pagar" || janela === "cancelar" || janela === "historico"} onOpenChange={(a) => !a && fechar()}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{janela === "pagar" ? "Marcar como pago" : janela === "cancelar" ? "Cancelar lançamento" : "Histórico"}</DialogTitle>
            <DialogDescription>{titulo}</DialogDescription>
          </DialogHeader>
          {janela === "pagar" && <FormPagar id={saida.id} hoje={hoje} fechar={fechar} />}
          {janela === "cancelar" && <FormCancelar id={saida.id} daFixa={saida.fixa !== null} fechar={fechar} />}
          {janela === "historico" && <HistoricoRegistro tabela="despesas" registroId={saida.id} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function useAcao(sucesso: string, depois: () => void) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const executar = (acao: () => Promise<Resultado>) =>
    iniciar(async () => {
      setErro(null);
      const r = await acao();
      if (!r.ok) return setErro(Object.values(r.campos ?? {})[0] ?? r.erro);
      toast.success(sucesso);
      depois();
      router.refresh();
    });
  return { erro, enviando, executar };
}

function FormPagar({ id, hoje, fechar }: { id: number; hoje: string; fechar: () => void }) {
  const [data, setData] = useState(hoje);
  const { erro, enviando, executar } = useAcao("Pagamento registrado.", fechar);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        executar(() => marcarComoPaga(id, data));
      }}
    >
      <Campo id="data-pagamento" rotulo="Data do pagamento" erro={erro ?? undefined}>
        <Input id="data-pagamento" type="date" value={data} max={hoje} onChange={(e) => setData(e.target.value)} />
      </Campo>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={fechar} disabled={enviando}>
          Voltar
        </Button>
        <Button type="submit" disabled={enviando}>
          {enviando ? "Salvando…" : "Confirmar pagamento"}
        </Button>
      </div>
    </form>
  );
}

function FormCancelar({ id, daFixa, fechar }: { id: number; daFixa: boolean; fechar: () => void }) {
  const [texto, setTexto] = useState("");
  const { erro, enviando, executar } = useAcao("Lançamento cancelado.", fechar);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        executar(() => cancelarSaida(id, texto));
      }}
    >
      <p className="text-sm text-muted-foreground">
        Use para lançamento feito por engano. O registro não é apagado: fica no histórico, fora dos totais.
        {daFixa && " Este mês da despesa fixa não será gerado de novo; os outros meses continuam."}
      </p>
      <Campo id="justificativa" rotulo="Justificativa" erro={erro ?? undefined}>
        <Textarea id="justificativa" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </Campo>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={fechar} disabled={enviando}>
          Voltar
        </Button>
        <Button type="submit" variant="destructive" disabled={enviando}>
          {enviando ? "Cancelando…" : "Cancelar lançamento"}
        </Button>
      </div>
    </form>
  );
}

function DesfazerPagamento({ id }: { id: number }) {
  const { enviando, executar } = useAcao("Pagamento desfeito: voltou para a pagar.", () => undefined);
  return (
    <button type="button" role="menuitem" className={ITEM_MENU} disabled={enviando} onClick={() => executar(() => desmarcarPagamento(id))}>
      Desfazer pagamento
    </button>
  );
}
