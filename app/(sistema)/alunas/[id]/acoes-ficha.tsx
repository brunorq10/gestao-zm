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
import { cancelarAluna, reverterCancelamentoAluna } from "../acoes";

type Aluna = { id: number; nome: string; cancelada: boolean };
type Janela = "historico" | "cancelar" | "reverter" | null;

// Ações da ficha. "topo": as do dia a dia. "rodape": cancelar ou reverter,
// longe delas (BRD seção 14). Um único botão de histórico (RN-89).
export function AcoesFichaAluna({ aluna, podeEditar, posicao }: { aluna: Aluna; podeEditar: boolean; posicao: "topo" | "rodape" | "menu" }) {
  const router = useRouter();
  const [janela, setJanela] = useState<Janela>(null);
  const fechar = () => setJanela(null);
  const concluir = () => {
    setJanela(null);
    router.refresh();
  };

  const titulos: Record<Exclude<Janela, null>, string> = {
    historico: "Histórico do cadastro",
    cancelar: "Cancelar cadastro",
    reverter: "Reverter cancelamento",
  };

  return (
    <>
      {posicao === "menu" ? (
        podeEditar &&
        (aluna.cancelada ? (
          <button type="button" role="menuitem" className={ITEM_MENU} onClick={() => setJanela("reverter")}>
            <Undo2 className="size-4" /> Reverter cancelamento
          </button>
        ) : (
          <button type="button" role="menuitem" className={`${ITEM_MENU} text-destructive`} onClick={() => setJanela("cancelar")} title="Só para cadastro feito por engano">
            Cancelar cadastro (feito por engano)
          </button>
        ))
      ) : posicao === "topo" ? (
        <div className="contents sm:flex sm:flex-row sm:gap-2">
          {podeEditar && !aluna.cancelada && (
            <Button asChild>
              <Link href={`/alunas/${aluna.id}/editar`}>
                <Pencil /> Editar
              </Link>
            </Button>
          )}
          <Button variant="outline" onClick={() => setJanela("historico")}>
            <History /> Histórico
          </Button>
        </div>
      ) : (
        podeEditar &&
        (aluna.cancelada ? (
          <div className="border-t pt-4">
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setJanela("reverter")}>
              <Undo2 /> Reverter cancelamento
            </Button>
            <p className="mt-2 text-xs text-texto-terciario">
              Para cancelamento feito por engano. O cadastro volta a valer; o cancelamento anterior fica no histórico.
            </p>
          </div>
        ) : (
          <div className="border-t pt-4">
            <Button variant="destructive" className="w-full sm:w-auto" onClick={() => setJanela("cancelar")}>
              Cancelar cadastro
            </Button>
            <p className="mt-2 text-xs text-texto-terciario">
              Use só para cadastro feito por engano. Aluno que saiu tem o contrato encerrado, não o cadastro cancelado.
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
                <DialogDescription>{aluna.nome}</DialogDescription>
              </DialogHeader>
              {janela === "historico" && (
                <>
                  <HistoricoRegistro tabela="alunas" registroId={aluna.id} />
                  <Button variant="outline" onClick={fechar}>
                    Voltar
                  </Button>
                </>
              )}
              {janela === "cancelar" && (
                <ConfirmarCancelamento
                  explicacao="Use só para cadastro feito por engano. Nada é excluído: o aluno fica visível como cancelado, com esta justificativa. Não é possível cancelar enquanto houver contratos no registro."
                  sucesso="Cadastro cancelado."
                  acao={(justificativa) => cancelarAluna(aluna.id, justificativa)}
                  aoConcluir={concluir}
                  aoVoltar={fechar}
                />
              )}
              {janela === "reverter" && (
                <ConfirmarReversao
                  explicacao="Informe por que o cancelamento está sendo desfeito. A justificativa fica gravada no histórico junto com o cancelamento anterior."
                  sucesso="Cancelamento revertido."
                  acao={(justificativa) => reverterCancelamentoAluna(aluna.id, justificativa)}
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
