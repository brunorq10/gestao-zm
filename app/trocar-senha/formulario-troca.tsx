"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TAMANHO_MINIMO_SENHA } from "@/lib/auth/senha-regras";
import { trocarSenha } from "./acoes";
import { esquemaTrocaSenha, type CampoTrocaSenha, type EntradaTrocaSenha } from "./esquema";

export function FormularioTroca({ obrigatoria }: { obrigatoria: boolean }) {
  const router = useRouter();
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EntradaTrocaSenha>({
    resolver: zodResolver(esquemaTrocaSenha, undefined, { raw: true }),
    defaultValues: { senha_atual: "", nova_senha: "", confirmacao: "" },
  });

  const aoEnviar = handleSubmit((dados) => {
    setErroGeral(null);
    iniciar(async () => {
      const r = await trocarSenha(dados);
      if (r.ok) {
        toast.success("Senha alterada.");
        router.replace("/");
        router.refresh();
        return;
      }
      setErroGeral(r.erro);
      for (const [campo, mensagem] of Object.entries(r.campos ?? {})) setError(campo as CampoTrocaSenha, { message: mensagem });
    });
  });

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-5">
      {!obrigatoria && (
        <CampoSenha id="senha_atual" rotulo="Senha atual" autoComplete="current-password" erro={errors.senha_atual?.message} registro={register("senha_atual")} />
      )}
      <CampoSenha
        id="nova_senha"
        rotulo="Nova senha"
        autoComplete="new-password"
        dica={`Pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`}
        erro={errors.nova_senha?.message}
        registro={register("nova_senha")}
      />
      <CampoSenha id="confirmacao" rotulo="Repita a nova senha" autoComplete="new-password" erro={errors.confirmacao?.message} registro={register("confirmacao")} />

      {erroGeral && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erroGeral}
        </p>
      )}

      <Button type="submit" disabled={salvando} className="w-full">
        {salvando ? "Salvando…" : "Salvar nova senha"}
      </Button>
    </form>
  );
}

function CampoSenha({
  id,
  rotulo,
  autoComplete,
  dica,
  erro,
  registro,
}: {
  id: string;
  rotulo: string;
  autoComplete: string;
  dica?: string;
  erro: string | undefined;
  registro: UseFormRegisterReturn;
}) {
  const descricao = erro ? `${id}-erro` : dica ? `${id}-dica` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <Input id={id} type="password" autoComplete={autoComplete} aria-invalid={Boolean(erro)} aria-describedby={descricao} {...registro} />
      {erro ? (
        <p id={`${id}-erro`} className="text-sm text-destructive">{erro}</p>
      ) : dica ? (
        <p id={`${id}-dica`} className="text-xs text-texto-terciario">{dica}</p>
      ) : null}
    </div>
  );
}
