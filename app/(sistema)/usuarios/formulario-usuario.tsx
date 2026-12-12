"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { criarUsuario, editarUsuario } from "./acoes";
import { esquemaUsuario, type CampoUsuario, type EntradaUsuario } from "./esquema";

type Props = {
  id: number | null;
  inicial: EntradaUsuario;
  /** No cadastro, recebe a senha temporária gerada. */
  aoSalvar: (resultado: { senha?: string; email: string }) => void;
  aoVoltar: () => void;
};

export function FormularioUsuario({ id, inicial, aoSalvar, aoVoltar }: Props) {
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EntradaUsuario>({ resolver: zodResolver(esquemaUsuario, undefined, { raw: true }), defaultValues: inicial });

  const aoEnviar = handleSubmit((dados) => {
    setErroGeral(null);
    iniciar(async () => {
      const email = dados.email.trim().toLowerCase();
      const r = id === null ? await criarUsuario(dados) : await editarUsuario(id, dados);
      if (r.ok) {
        toast.success(id === null ? "Usuário cadastrado." : "Usuário atualizado.");
        aoSalvar({ senha: "senha" in r ? String(r.senha) : undefined, email });
        return;
      }
      setErroGeral(r.erro);
      for (const [campo, mensagem] of Object.entries(r.campos ?? {})) setError(campo as CampoUsuario, { message: mensagem });
    });
  });

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="nome">Nome</Label>
        <Input id="nome" autoFocus aria-invalid={Boolean(errors.nome)} aria-describedby={errors.nome ? "nome-erro" : undefined} {...register("nome")} />
        {errors.nome && <p id="nome-erro" className="text-sm text-destructive">{errors.nome.message}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">E-mail (usado para entrar)</Label>
        <Input
          id="email"
          type="email"
          inputMode="email"
          autoComplete="off"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-erro" : undefined}
          {...register("email")}
        />
        {errors.email && <p id="email-erro" className="text-sm text-destructive">{errors.email.message}</p>}
      </div>
      {id === null && (
        <p className="text-xs text-texto-terciario">
          O sistema gera uma senha temporária, mostrada uma única vez ao salvar. No primeiro acesso, a pessoa escolhe a própria senha.
        </p>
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
          {salvando ? "Salvando…" : id === null ? "Cadastrar usuário" : "Salvar alterações"}
        </Button>
      </div>
    </form>
  );
}
