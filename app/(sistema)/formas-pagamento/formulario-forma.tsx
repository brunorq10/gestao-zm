"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { salvarFormaPagamento } from "./acoes";
import { esquemaFormaPagamento, type CampoFormaPagamento, type EntradaFormaPagamento } from "./esquema";
import { COMPORTAMENTO } from "./tipos";

type Props = {
  id: number | null;
  inicial: EntradaFormaPagamento;
  aoConcluir: () => void;
  aoVoltar: () => void;
};

export function FormularioForma({ id, inicial, aoConcluir, aoVoltar }: Props) {
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<EntradaFormaPagamento>({
    resolver: zodResolver(esquemaFormaPagamento, undefined, { raw: true }),
    defaultValues: inicial,
  });
  const quitacao = watch("quitacao_na_origem");
  const mudouComportamento = id !== null && quitacao !== inicial.quitacao_na_origem;

  const aoEnviar = handleSubmit((dados) => {
    setErroGeral(null);
    iniciar(async () => {
      const r = await salvarFormaPagamento(id, dados);
      if (r.ok) {
        toast.success(id === null ? "Forma de pagamento cadastrada." : "Forma de pagamento atualizada.");
        aoConcluir();
        return;
      }
      setErroGeral(r.erro);
      for (const [campo, mensagem] of Object.entries(r.campos ?? {})) {
        setError(campo as CampoFormaPagamento, { message: mensagem });
      }
    });
  });

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="nome">Nome</Label>
        <Input
          id="nome"
          autoFocus
          aria-invalid={Boolean(errors.nome)}
          aria-describedby={errors.nome ? "nome-erro" : undefined}
          {...register("nome")}
        />
        {errors.nome && <p id="nome-erro" className="text-sm text-destructive">{errors.nome.message}</p>}
      </div>

      <fieldset
        className="flex flex-col gap-2"
        aria-invalid={Boolean(errors.quitacao_na_origem)}
        aria-describedby={errors.quitacao_na_origem ? "quitacao_na_origem-erro" : undefined}
      >
        <legend className="mb-2 text-sm font-medium">Quitação na origem</legend>
        {(["sim", "nao"] as const).map((valor) => (
          <label
            key={valor}
            className="flex min-h-11 cursor-pointer gap-3 rounded-lg border p-3 transition-colors hover:bg-accent has-[:checked]:border-primary has-[:checked]:bg-primary/10"
          >
            <input type="radio" value={valor} className="mt-1 size-4 accent-primary" {...register("quitacao_na_origem")} />
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">
                {valor === "sim" ? "Sim" : "Não"} — {COMPORTAMENTO[valor].rotulo}
              </span>
              <span className="text-xs text-muted-foreground">{COMPORTAMENTO[valor].detalhe}</span>
            </span>
          </label>
        ))}
        {errors.quitacao_na_origem && (
          <p id="quitacao_na_origem-erro" className="text-sm text-destructive">{errors.quitacao_na_origem.message}</p>
        )}
        {mudouComportamento && (
          <p role="status" className="rounded-lg border border-status-semana7/40 bg-status-semana7/10 px-3 py-2 text-sm text-status-semana7">
            Isto muda como o financeiro trata as vendas com esta forma de pagamento. Confira antes de salvar.
          </p>
        )}
      </fieldset>

      {erroGeral && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erroGeral}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={aoVoltar} disabled={salvando}>
          Voltar
        </Button>
        <Button type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : id === null ? "Cadastrar forma de pagamento" : "Salvar alterações"}
        </Button>
      </div>
    </form>
  );
}
