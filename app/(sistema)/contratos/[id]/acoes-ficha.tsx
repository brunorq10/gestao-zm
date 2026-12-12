"use client";

import { History, Pencil, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmarCancelamento, ConfirmarReversao } from "@/components/cadastro/confirmacoes";
import { HistoricoRegistro } from "@/components/historico/historico-registro";
import { ITEM_MENU } from "@/components/estrutura/mais-acoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { comRetorno } from "@/lib/retorno";
import { cancelarContrato, reverterCancelamentoContrato } from "../acoes";

type Contrato = { id: number; titulo: string; cancelado: boolean };
type Janela = "historico" | "cancelar" | "reverter" | null;

// "topo": ações do dia a dia. "rodape": cancelar ou reverter, separado (BRD seção 14).
export function AcoesFichaContrato({
  contrato,
  podeEditar,
  posicao,
  retorno = null,
}: {
  contrato: Contrato;
  podeEditar: boolean;
  /** "menu": cancelar/reverter como item do menu Mais ações (30/11/2026). */
  posicao: "topo" | "rodape" | "menu";
  retorno?: string | null;
}) {
  const router = useRouter();
  const [janela, setJanela] = useState<Janela>(null);
  const fechar = () => setJanela(null);
  const concluir = () => {
    setJanela(null);
    router.refresh();
  };
  const titulos: Record<Exclude<Janela, null>, string> = {
    historico: "Histórico do contrato",
    cancelar: "Cancelar registro do contrato",
    reverter: "Reverter cancelamento",
  };

  return (
    <>
      {posicao === "menu" ? (
        podeEditar &&
        (contrato.cancelado ? (
          <button type="button" role="menuitem" className={ITEM_MENU} onClick={() => setJanela("reverter")}>
            <Undo2 className="size-4" /> Reverter cancelamento
          </button>
        ) : (
          <button type="button" role="menuitem" className={`${ITEM_MENU} text-destructive`} onClick={() => setJanela("cancelar")} title="Só para venda lançada por engano">
            Cancelar registro (lançado por engano)
          </button>
        ))
      ) : posicao === "topo" ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          {podeEditar && !contrato.cancelado && (
            <Button asChild>
              <Link href={comRetorno(`/contratos/${contrato.id}/editar`, retorno)}>
                <Pencil /> Editar venda
              </Link>
            </Button>
          )}
          <Button variant="outline" onClick={() => setJanela("historico")}>
            <History /> Histórico
          </Button>
        </div>
      ) : (
        podeEditar &&
        (contrato.cancelado ? (
          <div className="border-t pt-4">
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setJanela("reverter")}>
              <Undo2 /> Reverter cancelamento
            </Button>
            <p className="mt-2 text-xs text-texto-terciario">Para cancelamento feito por engano. As partes do pagamento canceladas junto voltam também.</p>
          </div>
        ) : (
          <div className="border-t pt-4">
            <Button variant="destructive" className="w-full sm:w-auto" onClick={() => setJanela("cancelar")}>
              Cancelar registro
            </Button>
            <p className="mt-2 text-xs text-texto-terciario">
              Só para venda lançada por engano. Aluno que desistiu tem o contrato rescindido, não o registro cancelado.
            </p>
          </div>
        ))
      )}

      <Dialog open={janela !== null} onOpenChange={(aberto) => !aberto && fechar()}>
        <DialogContent className="sm:max-w-lg">
          {janela && (
            <>
              <DialogHeader>
                <DialogTitle>{titulos[janela]}</DialogTitle>
                <DialogDescription>{contrato.titulo}</DialogDescription>
              </DialogHeader>
              {janela === "historico" && (
                <>
                  <HistoricoRegistro tabela="contratos" registroId={contrato.id} />
                  <Button variant="outline" onClick={fechar}>
                    Voltar
                  </Button>
                </>
              )}
              {janela === "cancelar" && (
                <ConfirmarCancelamento
                  explicacao="Nada é excluído: o contrato e as partes do pagamento ficam visíveis como cancelados, com esta justificativa."
                  sucesso="Registro do contrato cancelado."
                  acao={(justificativa) => cancelarContrato(contrato.id, justificativa)}
                  aoConcluir={concluir}
                  aoVoltar={fechar}
                />
              )}
              {janela === "reverter" && (
                <ConfirmarReversao
                  explicacao="Informe por que o cancelamento está sendo desfeito. A justificativa fica gravada no histórico junto com o cancelamento anterior."
                  sucesso="Cancelamento do contrato revertido."
                  acao={(justificativa) => reverterCancelamentoContrato(contrato.id, justificativa)}
                  aoConcluir={concluir}
                  aoVoltar={fechar}
                />
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
