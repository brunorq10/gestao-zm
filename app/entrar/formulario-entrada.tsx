"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { entrar } from "./acoes";
import { esquemaEntrada, type DadosEntrada } from "./esquema";

export function FormularioEntrada({ destino }: { destino: string }) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciarEnvio] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DadosEntrada>({
    resolver: zodResolver(esquemaEntrada),
    defaultValues: { email: "", senha: "" },
  });

  const aoEnviar = handleSubmit((dados) => {
    setErro(null);
    iniciarEnvio(async () => {
      const resultado = await entrar(dados, destino);
      if (resultado?.erro) setErro(resultado.erro);
    });
  });

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">E-mail</Label>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          autoFocus
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-erro" : undefined}
          {...register("email")}
        />
        {errors.email && (
          <p id="email-erro" className="text-sm text-destructive">
            {errors.email.message}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="senha">Senha</Label>
        <Input
          id="senha"
          type="password"
          autoComplete="current-password"
          aria-invalid={Boolean(errors.senha)}
          aria-describedby={errors.senha ? "senha-erro" : undefined}
          {...register("senha")}
        />
        {errors.senha && (
          <p id="senha-erro" className="text-sm text-destructive">
            {errors.senha.message}
          </p>
        )}
      </div>

      {erro && (
        <p id="entrada-erro" role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erro}
        </p>
      )}

      <Button type="submit" disabled={enviando} className="w-full">
        {enviando ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
