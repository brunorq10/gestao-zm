"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { salvarMotivo } from "./acoes";
import { esquemaMotivo, type CampoMotivo, type EntradaMotivo } from "./esquema";
import { CONFIG_TIPO, type TipoMotivo } from "./tipos";

type Props = {
  tipo: TipoMotivo;
  id: number | null;
  inicial: EntradaMotivo;
  aoConcluir: () => void;
  aoVoltar: () => void;
};

export function FormularioMotivo({ tipo, id, inicial, aoConcluir, aoVoltar }: Props) {
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EntradaMotivo>({ resolver: zodResolver(esquemaMotivo, undefined, { raw: true }), defaultValues: inicial });

  const aoEnviar = handleSubmit((dados) => {
    setErroGeral(null);
    iniciar(async () => {
      const r = await salvarMotivo(tipo, id, dados);
      if (r.ok) {
        toast.success(id === null ? "Motivo cadastrado." : "Motivo atualizado.");
        aoConcluir();
        return;
      }
      setErroGeral(r.erro);
      for (const [campo, mensagem] of Object.entries(r.campos ?? {})) setError(campo as CampoMotivo, { message: mensagem });
    });
  });

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="nome">Nome do motivo</Label>
        <Input
          id="nome"
          autoFocus
          aria-invalid={Boolean(errors.nome)}
          aria-describedby={errors.nome ? "nome-erro" : undefined}
          {...register("nome")}
        />
        {errors.nome && <p id="nome-erro" className="text-sm text-destructive">{errors.nome.message}</p>}
      </div>

      {CONFIG_TIPO[tipo].justificativa && (
      <Controller
        control={control}
        name="exige_justificativa"
        render={({ field }) => (
          <label htmlFor="exige_justificativa" className="flex min-h-11 cursor-pointer items-start justify-between gap-4 rounded-lg px-1 py-1">
            <span className="flex flex-col gap-0.5">
              <span className="text-sm">Exige justificativa</span>
              <span className="text-xs text-texto-terciario">
                Quem escolher este motivo precisará descrever em texto (como em &quot;Outro&quot;).
              </span>
            </span>
            <Switch id="exige_justificativa" checked={field.value} onCheckedChange={field.onChange} className="mt-1" />
          </label>
        )}
      />
      )}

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
          {salvando ? "Salvando…" : id === null ? "Cadastrar motivo" : "Salvar alterações"}
        </Button>
      </div>
    </form>
  );
}
