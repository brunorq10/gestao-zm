"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNativo } from "@/components/ui/select-nativo";
import { Textarea } from "@/components/ui/textarea";
import { PAISES } from "@/lib/paises";
import { criarLead, editarLead } from "./acoes";
import { esquemaLead, type EntradaLead } from "./esquema";

type Props = {
  id: number | null; // null = novo lead
  inicial: EntradaLead;
  origens: Array<{ id: number; nome: string; codigo: string }>;
  alunas: Array<{ id: number; nome: string }>;
  hoje: string;
  voltarPara: string;
  fechado: boolean; // depois do Fechou, a aluna vinculada não muda
};

// Cadastro do lead (RN-13): nome, WhatsApp e origem obrigatórios.
export function FormularioLead({ id, inicial, origens, alunas, hoje, voltarPara, fechado }: Props) {
  const router = useRouter();
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<EntradaLead>({ resolver: zodResolver(esquemaLead, undefined, { raw: true }), defaultValues: inicial });
  const origem = origens.find((o) => String(o.id) === watch("origem_id"));
  const exAluna = origem?.codigo === "ex_aluna";

  const aoEnviar = handleSubmit((dados) =>
    iniciar(async () => {
      setErroGeral(null);
      const r = id === null ? await criarLead(dados) : await editarLead(id, dados);
      if (!r.ok) {
        setErroGeral(r.erro);
        for (const [campo, msg] of Object.entries(r.campos ?? {})) if (msg) setError(campo as keyof EntradaLead, { message: msg });
        return;
      }
      toast.success(id === null ? "Lead cadastrado." : "Lead atualizado.");
      router.push(`/comercial/${r.id}`);
      router.refresh();
    }),
  );

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-4">
      <Campo id="nome" rotulo="Nome" erro={errors.nome?.message} registro={register("nome")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="pais">País (opcional)</Label>
          <SelectNativo id="pais" {...register("pais")}>
            <option value="">—</option>
            {PAISES.map(([codigo, nome]) => (
              <option key={codigo} value={codigo}>
                {nome}
              </option>
            ))}
          </SelectNativo>
        </div>
        <Campo id="whatsapp" rotulo="WhatsApp" erro={errors.whatsapp?.message} registro={register("whatsapp")} inputMode="tel" placeholder="(27) 99999-8888" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="email" rotulo="E-mail (opcional)" erro={errors.email?.message} registro={register("email")} type="email" />
        <Campo id="data_entrada" rotulo="Data de entrada" erro={errors.data_entrada?.message} registro={register("data_entrada")} type="date" max={hoje} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="origem_id">Origem</Label>
        <SelectNativo id="origem_id" aria-invalid={Boolean(errors.origem_id)} aria-describedby={errors.origem_id ? "origem_id-erro" : undefined} {...register("origem_id")}>
          <option value="">Escolha…</option>
          {origens.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </SelectNativo>
        {errors.origem_id && (
          <p id="origem_id-erro" className="text-sm text-destructive">
            {errors.origem_id.message}
          </p>
        )}
      </div>
      {exAluna && !fechado && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="aluna_id">Cadastro anterior (opcional)</Label>
          <SelectNativo id="aluna_id" aria-invalid={Boolean(errors.aluna_id)} aria-describedby={errors.aluna_id ? "aluna_id-erro" : "aluna_id-dica"} {...register("aluna_id")}>
            <option value="">Não vincular</option>
            {alunas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome}
              </option>
            ))}
          </SelectNativo>
          {errors.aluna_id ? (
            <p id="aluna_id-erro" className="text-sm text-destructive">
              {errors.aluna_id.message}
            </p>
          ) : (
            <p id="aluna_id-dica" className="text-xs text-texto-terciario">
              Ex-aluno que volta: o fechamento vai direto para a venda, sem novo cadastro.
            </p>
          )}
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor="observacoes">Observações (opcional)</Label>
        <Textarea id="observacoes" rows={3} {...register("observacoes")} />
      </div>
      {erroGeral && (
        <p role="alert" className="text-sm text-destructive">
          {erroGeral}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => router.push(voltarPara)} disabled={salvando}>
          Voltar
        </Button>
        <Button type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : id === null ? "Cadastrar lead" : "Salvar"}
        </Button>
      </div>
    </form>
  );
}

function Campo({ id, rotulo, erro, registro, ...resto }: { id: string; rotulo: string; erro?: string; registro: UseFormRegisterReturn } & Omit<React.ComponentProps<"input">, "id">) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <Input id={id} aria-invalid={Boolean(erro)} aria-describedby={erro ? `${id}-erro` : undefined} {...resto} {...registro} />
      {erro && (
        <p id={`${id}-erro`} className="text-sm text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
