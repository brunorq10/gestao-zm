"use client";

// Confirmações padrão de cadastro. Cancelar pede a justificativa na mesma
// janela da confirmação (BRD seção 14, RN-86, RN-87).
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ResultadoAcao } from "@/lib/cadastro/situacao";

type Base = { aoConcluir: () => void; aoVoltar: () => void };

export function ConfirmarAtivacao({
  ativo,
  explicacaoInativar,
  explicacaoReativar,
  sucessoInativar,
  sucessoReativar,
  acao,
  aoConcluir,
  aoVoltar,
}: Base & {
  ativo: boolean;
  explicacaoInativar: string;
  explicacaoReativar: string;
  sucessoInativar: string;
  sucessoReativar: string;
  acao: (novoEstado: boolean) => Promise<ResultadoAcao>;
}) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const novoEstado = !ativo;

  const confirmar = () =>
    iniciar(async () => {
      const r = await acao(novoEstado);
      if (!r.ok) return setErro(r.erro);
      toast.success(novoEstado ? sucessoReativar : sucessoInativar);
      aoConcluir();
    });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{novoEstado ? explicacaoReativar : explicacaoInativar}</p>
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={aoVoltar} disabled={enviando}>Voltar</Button>
        <Button onClick={confirmar} disabled={enviando}>
          {enviando ? "Salvando…" : novoEstado ? "Confirmar reativação" : "Confirmar inativação"}
        </Button>
      </div>
    </div>
  );
}

type PropsJustificativa = Base & { explicacao: string; sucesso: string; acao: (justificativa: string) => Promise<ResultadoAcao> };

export function ConfirmarCancelamento(props: PropsJustificativa) {
  return <ConfirmarComJustificativa {...props} destrutiva rotulo="Confirmar cancelamento" rotuloEnviando="Cancelando…" />;
}

/** Reverter cancelamento: também exige justificativa (decisão de 28/09/2026). */
export function ConfirmarReversao(props: PropsJustificativa) {
  return <ConfirmarComJustificativa {...props} rotulo="Confirmar reversão" rotuloEnviando="Revertendo…" />;
}

function ConfirmarComJustificativa({
  explicacao,
  sucesso,
  acao,
  aoConcluir,
  aoVoltar,
  destrutiva = false,
  rotulo,
  rotuloEnviando,
}: PropsJustificativa & { destrutiva?: boolean; rotulo: string; rotuloEnviando: string }) {
  const [justificativa, setJustificativa] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const confirmar = () =>
    iniciar(async () => {
      if (!justificativa.trim()) return setErro("Informe a justificativa.");
      const r = await acao(justificativa);
      if (!r.ok) return setErro(r.erro);
      toast.success(sucesso);
      aoConcluir();
    });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{explicacao}</p>
      <div className="flex flex-col gap-2">
        <Label htmlFor="justificativa">Justificativa</Label>
        <Textarea
          id="justificativa"
          value={justificativa}
          onChange={(e) => setJustificativa(e.target.value)}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro ? "justificativa-erro" : undefined}
          maxLength={1000}
          rows={3}
          autoFocus
        />
        {erro && <p id="justificativa-erro" role="alert" className="text-sm text-destructive">{erro}</p>}
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={aoVoltar} disabled={enviando}>Voltar</Button>
        <Button variant={destrutiva ? "destructive" : "default"} onClick={confirmar} disabled={enviando}>
          {enviando ? rotuloEnviando : rotulo}
        </Button>
      </div>
    </div>
  );
}
