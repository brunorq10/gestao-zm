"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { Controller, useForm, type UseFormRegisterReturn } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { salvarPlano } from "./acoes";
import { esquemaPlano, type CampoPlano, type EntradaPlano } from "./esquema";

type Props = {
  id: number | null;
  inicial: EntradaPlano;
  aoConcluir: () => void;
  aoVoltar: () => void;
};

export function FormularioPlano({ id, inicial, aoConcluir, aoVoltar }: Props) {
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EntradaPlano>({
    resolver: zodResolver(esquemaPlano, undefined, { raw: true }),
    defaultValues: inicial,
  });

  const aoEnviar = handleSubmit((dados) => {
    setErroGeral(null);
    iniciar(async () => {
      const r = await salvarPlano(id, dados);
      if (r.ok) {
        toast.success(id === null ? "Plano cadastrado." : "Plano atualizado.");
        aoConcluir();
        return;
      }
      setErroGeral(r.erro);
      for (const [campo, mensagem] of Object.entries(r.campos ?? {})) {
        setError(campo as CampoPlano, { message: mensagem });
      }
    });
  });

  const erro = (campo: CampoPlano) => errors[campo]?.message;

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-4">
      <Campo id="nome" rotulo="Nome do plano" erro={erro("nome")} registro={register("nome")} autoFocus />

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="valor_padrao" rotulo="Valor padrão (R$)" erro={erro("valor_padrao")} registro={register("valor_padrao")}
          inputMode="decimal" placeholder="3.200,00" dica="Pode variar por negociação no contrato." />
        <Campo id="duracao_meses" rotulo="Duração (meses)" erro={erro("duracao_meses")} registro={register("duracao_meses")} inputMode="numeric" />
        <Campo id="intervalo_troca_semanas" rotulo="Troca de treino a cada (semanas)" erro={erro("intervalo_troca_semanas")}
          registro={register("intervalo_troca_semanas")} inputMode="numeric" />
        <Campo id="avaliacoes_posturais_incluidas" rotulo="Avaliações posturais incluídas" erro={erro("avaliacoes_posturais_incluidas")}
          registro={register("avaliacoes_posturais_incluidas")} inputMode="numeric" />
        <Campo id="fotos_exigidas_onboarding" rotulo="Fotos exigidas no onboarding" erro={erro("fotos_exigidas_onboarding")}
          registro={register("fotos_exigidas_onboarding")} inputMode="numeric" />
      </div>

      <div className="flex flex-col gap-1">
        <Controller
          control={control}
          name="inclui_dieta"
          render={({ field }) => (
            <Alternancia id="inclui_dieta" rotulo="Inclui dieta" marcado={field.value} aoMudar={field.onChange} />
          )}
        />
        <Controller
          control={control}
          name="inclui_call_entrega"
          render={({ field }) => (
            <Alternancia id="inclui_call_entrega" rotulo="Inclui call de entrega do treino" marcado={field.value} aoMudar={field.onChange} />
          )}
        />
      </div>

      <Campo id="bonus" rotulo="Bônus (opcional)" erro={erro("bonus")} registro={register("bonus")} placeholder="Descreva o bônus, se houver" />

      {erroGeral && (
        <p role="alert" id="plano-erro" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erroGeral}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={aoVoltar} disabled={salvando}>
          Voltar
        </Button>
        <Button type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : id === null ? "Cadastrar plano" : "Salvar alterações"}
        </Button>
      </div>
    </form>
  );
}

function Campo({
  id,
  rotulo,
  erro,
  registro,
  dica,
  ...resto
}: {
  id: string;
  rotulo: string;
  erro: string | undefined;
  registro: UseFormRegisterReturn;
  dica?: string;
} & Omit<React.ComponentProps<"input">, "id">) {
  const descricao = erro ? `${id}-erro` : dica ? `${id}-dica` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <Input id={id} aria-invalid={Boolean(erro)} aria-describedby={descricao} {...resto} {...registro} />
      {erro ? (
        <p id={`${id}-erro`} className="text-sm text-destructive">{erro}</p>
      ) : dica ? (
        <p id={`${id}-dica`} className="text-xs text-texto-terciario">{dica}</p>
      ) : null}
    </div>
  );
}

function Alternancia({ id, rotulo, marcado, aoMudar }: { id: string; rotulo: string; marcado: boolean; aoMudar: (v: boolean) => void }) {
  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-lg px-1">
      <span className="text-sm">{rotulo}</span>
      <Switch id={id} checked={marcado} onCheckedChange={aoMudar} />
    </label>
  );
}
