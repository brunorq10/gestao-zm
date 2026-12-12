"use client";

// Ficha padrão de um registro de cadastro: dados + ações. Ações comuns no
// caminho curto; cancelar separado, com justificativa (BRD seção 14);
// um único botão de histórico por registro (RN-89).
import { History, Pencil, Power, PowerOff, Undo2 } from "lucide-react";
import { useState } from "react";
import { HistoricoRegistro } from "@/components/historico/historico-registro";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ResultadoAcao } from "@/lib/cadastro/situacao";
import type { TabelaComHistorico } from "@/lib/historico/campos";
import { ConfirmarAtivacao, ConfirmarCancelamento, ConfirmarReversao } from "./confirmacoes";

type ModoPadrao = "ver" | "editar" | "ativacao" | "cancelar" | "reverter" | "historico";

/** Ação própria de um cadastro (ex.: redefinir senha), com sua própria tela na ficha. */
export type AcaoExtra = {
  id: string;
  rotulo: string;
  titulo: string;
  icone: React.ReactNode;
  conteudo: (controles: { aoConcluir: () => void; aoVoltar: () => void }) => React.ReactNode;
};

export type TextosFicha = {
  editar: string; // "Editar plano"
  inativar: string; // "Inativar plano"
  reativar: string; // "Reativar plano"
  cancelar: string; // "Cancelar registro do plano"
  historico: string; // "Histórico do plano"
  explicacaoInativar: string;
  explicacaoReativar: string;
  explicacaoCancelar: string;
  dicaCancelar: string;
  sucessoInativar: string;
  sucessoReativar: string;
  sucessoCancelar: string;
  sucessoReverter: string; // "Cancelamento do plano revertido."
};

type Props = {
  titulo: string;
  registroId: number;
  tabelaHistorico: TabelaComHistorico;
  ativo: boolean;
  cancelado: boolean;
  podeEditar: boolean;
  textos: TextosFicha;
  dados: React.ReactNode;
  formulario: (controles: { aoConcluir: () => void; aoVoltar: () => void }) => React.ReactNode;
  alterarAtivacao: (novoEstado: boolean) => Promise<ResultadoAcao>;
  cancelar: (justificativa: string) => Promise<ResultadoAcao>;
  /** Reverter cancelamento (decisão de 28/09/2026: em todos os cadastros). */
  reverter: (justificativa: string) => Promise<ResultadoAcao>;
  aoFechar: () => void;
  extras?: AcaoExtra[];
  /** Motivo para não oferecer inativar/cancelar (RN-94: ação proibida não aparece). */
  bloqueioSaida?: string;
};

export function FichaCadastro(props: Props) {
  const { titulo, registroId, tabelaHistorico, ativo, cancelado, podeEditar, textos, aoFechar } = props;
  const [modo, setModo] = useState<string>("ver");
  const editavel = podeEditar && !cancelado;
  const podeSair = editavel && !props.bloqueioSaida;
  const extra = props.extras?.find((e) => e.id === modo);
  const voltar = () => setModo("ver");

  const titulos: Record<ModoPadrao, string> = {
    ver: titulo,
    editar: textos.editar,
    ativacao: ativo ? textos.inativar : textos.reativar,
    cancelar: textos.cancelar,
    reverter: "Reverter cancelamento",
    historico: textos.historico,
  };

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{extra ? extra.titulo : titulos[modo as ModoPadrao]}</DialogTitle>
          <DialogDescription className={modo === "ver" ? "sr-only" : undefined}>
            {modo === "ver" ? `Dados de ${titulo}` : titulo}
          </DialogDescription>
        </DialogHeader>

        {modo === "ver" && (
          <>
            {props.dados}
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {editavel && (
                <Button onClick={() => setModo("editar")}>
                  <Pencil /> Editar
                </Button>
              )}
              {editavel && props.extras?.map((e) => (
                <Button key={e.id} variant="outline" onClick={() => setModo(e.id)}>
                  {e.icone} {e.rotulo}
                </Button>
              ))}
              {podeSair && (
                <Button variant="outline" onClick={() => setModo("ativacao")}>
                  {ativo ? <PowerOff /> : <Power />} {ativo ? "Inativar" : "Reativar"}
                </Button>
              )}
              <Button variant="outline" onClick={() => setModo("historico")}>
                <History /> Histórico
              </Button>
            </div>
            {editavel && props.bloqueioSaida && (
              <p className="text-xs text-texto-terciario">{props.bloqueioSaida}</p>
            )}
            {podeEditar && cancelado && (
              <div className="mt-2 border-t pt-4">
                <Button variant="outline" className="w-full sm:w-auto" onClick={() => setModo("reverter")}>
                  <Undo2 /> Reverter cancelamento
                </Button>
                <p className="mt-2 text-xs text-texto-terciario">
                  Para cancelamento feito por engano. O registro volta a valer; o cancelamento anterior fica no histórico.
                </p>
              </div>
            )}
            {podeSair && (
              <div className="mt-2 border-t pt-4">
                <Button variant="destructive" className="w-full sm:w-auto" onClick={() => setModo("cancelar")}>
                  Cancelar registro
                </Button>
                <p className="mt-2 text-xs text-texto-terciario">{textos.dicaCancelar}</p>
              </div>
            )}
          </>
        )}

        {modo === "editar" && props.formulario({ aoConcluir: aoFechar, aoVoltar: voltar })}

        {modo === "ativacao" && (
          <ConfirmarAtivacao
            ativo={ativo}
            explicacaoInativar={textos.explicacaoInativar}
            explicacaoReativar={textos.explicacaoReativar}
            sucessoInativar={textos.sucessoInativar}
            sucessoReativar={textos.sucessoReativar}
            acao={props.alterarAtivacao}
            aoConcluir={aoFechar}
            aoVoltar={voltar}
          />
        )}

        {modo === "cancelar" && (
          <ConfirmarCancelamento
            explicacao={textos.explicacaoCancelar}
            sucesso={textos.sucessoCancelar}
            acao={props.cancelar}
            aoConcluir={aoFechar}
            aoVoltar={voltar}
          />
        )}

        {modo === "reverter" && (
          <ConfirmarReversao
            explicacao="Informe por que o cancelamento está sendo desfeito. A justificativa fica gravada no histórico junto com o cancelamento anterior."
            sucesso={textos.sucessoReverter}
            acao={props.reverter}
            aoConcluir={aoFechar}
            aoVoltar={voltar}
          />
        )}

        {extra && extra.conteudo({ aoConcluir: aoFechar, aoVoltar: voltar })}

        {modo === "historico" && (
          <>
            <HistoricoRegistro tabela={tabelaHistorico} registroId={registroId} />
            <Button variant="outline" onClick={voltar}>
              Voltar
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Bloco de cancelamento exibido na ficha de registro cancelado. */
export function AvisoCancelado({ quando, justificativa }: { quando: string; justificativa: string | null }) {
  return (
    <div className="rounded-lg border bg-muted p-3 text-sm">
      <p className="font-medium">Cancelado em {quando}</p>
      <p className="mt-1 text-muted-foreground">{justificativa}</p>
    </div>
  );
}

/** Lista de dados da ficha em duas colunas; itens `largo` ocupam a linha toda. */
export function DadosFicha({ itens }: { itens: Array<{ rotulo: string; valor: React.ReactNode; largo?: boolean }> }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
      {itens.map((i) => (
        <div key={i.rotulo} className={i.largo ? "col-span-2" : undefined}>
          <dt className="text-xs text-muted-foreground">{i.rotulo}</dt>
          <dd className="mt-0.5 break-words">{i.valor}</dd>
        </div>
      ))}
    </dl>
  );
}
