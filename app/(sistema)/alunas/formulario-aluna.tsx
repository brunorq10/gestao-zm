"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNativo } from "@/components/ui/select-nativo";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { PAISES } from "@/lib/paises";
import { cpfValido } from "@/lib/regras/cpf";
import { UFS } from "@/lib/ufs";
import { criarAluna, editarAluna, listarCidades, verificarCpf, type AlunaExistente } from "./acoes";
import { esquemaAluna, type CampoAluna, type EntradaAluna } from "./esquema";

type Props = {
  id: number | null;
  inicial: EntradaAluna;
  aoSalvar: (id: number) => void;
  aoVoltar: () => void;
};

export function FormularioAluna({ id, inicial, aoSalvar, aoVoltar }: Props) {
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [existente, setExistente] = useState<AlunaExistente | null>(null);
  const [cidades, setCidades] = useState<Array<[number, string]> | null>(null);
  const [salvando, iniciar] = useTransition();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    watch,
    formState: { errors },
  } = useForm<EntradaAluna>({ resolver: zodResolver(esquemaAluna, undefined, { raw: true }), defaultValues: inicial });
  const pais = watch("pais");
  const uf = watch("estado");
  const noBrasil = pais === "BR";

  // Cidades da UF escolhida (lista do IBGE, vinda do servidor).
  useEffect(() => {
    if (!noBrasil || !uf) {
      setCidades(null);
      return;
    }
    let ativo = true;
    setCidades(null);
    listarCidades(uf).then((lista) => {
      if (!ativo) return;
      setCidades(lista);
      // Na edição, a cidade salva só pode ser selecionada depois que as
      // opções existem: reaplica o valor atual.
      requestAnimationFrame(() => setValue("cidade_ibge", getValues("cidade_ibge")));
    });
    return () => {
      ativo = false;
    };
  }, [noBrasil, uf, setValue, getValues]);

  // RN-22: ao sair do CPF, avisa na hora se já existe cadastro.
  const registroCpf = register("cpf", {
    onBlur: async (e: React.FocusEvent<HTMLInputElement>) => {
      const cpf = e.target.value;
      if (!cpfValido(cpf)) return setExistente(null);
      const encontrada = await verificarCpf(cpf);
      setExistente(encontrada && encontrada.id !== id ? encontrada : null);
    },
  });

  // Trocar o país ou a UF invalida estado/cidade já escolhidos.
  const registroPais = register("pais", {
    onChange: () => {
      setValue("estado", "");
      setValue("cidade", "");
      setValue("cidade_ibge", "");
    },
  });
  const registroUf = register("estado", {
    onChange: () => {
      if (!noBrasil) return;
      setValue("cidade", "");
      setValue("cidade_ibge", "");
    },
  });
  const registroCidadeIbge = register("cidade_ibge", {
    onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
      const escolhida = cidades?.find(([codigo]) => String(codigo) === e.target.value);
      setValue("cidade", escolhida?.[1] ?? "", { shouldValidate: Boolean(errors.cidade) });
    },
  });

  function mostrarErro(r: { erro: string; campos?: Partial<Record<CampoAluna, string>>; existente?: AlunaExistente }) {
    setErroGeral(r.erro);
    if (r.existente) setExistente(r.existente);
    for (const [campo, mensagem] of Object.entries(r.campos ?? {})) setError(campo as CampoAluna, { message: mensagem });
  }

  const aoEnviar = handleSubmit((dados) => {
    setErroGeral(null);
    iniciar(async () => {
      if (id === null) {
        const r = await criarAluna(dados);
        if (!r.ok) return mostrarErro(r);
        toast.success("Aluno cadastrado.");
        return aoSalvar(r.id);
      }
      const r = await editarAluna(id, dados);
      if (!r.ok) return mostrarErro(r);
      toast.success("Cadastro atualizado.");
      aoSalvar(id);
    });
  });

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-4">
      <Campo id="nome" rotulo="Nome completo" erro={errors.nome?.message} registro={register("nome")} autoFocus autoComplete="off" />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Campo id="cpf" rotulo="CPF" erro={errors.cpf?.message} registro={registroCpf} inputMode="numeric" placeholder="000.000.000-00" autoComplete="off" />
          {existente && (
            <div role="status" className="rounded-lg border border-status-semana7/40 bg-status-semana7/10 px-3 py-2 text-sm text-status-semana7">
              {existente.cancelada ? (
                <>
                  Este CPF pertence ao cadastro cancelado de {existente.nome}.{" "}
                  <Link href={`/alunas/${existente.id}`} className="font-medium underline underline-offset-2">
                    Abrir a ficha
                  </Link>{" "}
                  para reverter o cancelamento.
                </>
              ) : (
                <>
                  {existente.nome} já é aluno (retorno?).{" "}
                  <Link href={`/alunas/${existente.id}`} className="font-medium underline underline-offset-2">
                    Abrir a ficha dele
                  </Link>{" "}
                  para registrar a nova venda no mesmo cadastro.
                </>
              )}
            </div>
          )}
        </div>
        <Campo
          id="data_nascimento"
          rotulo="Data de nascimento"
          erro={errors.data_nascimento?.message}
          registro={register("data_nascimento")}
          type="date"
          min="1900-01-01"
          max={diaCalendarioParaTexto(hojeEmSaoPaulo())}
        />
        <Selecao id="sexo" rotulo="Sexo" erro={errors.sexo?.message} registro={register("sexo")}>
          <option value="">Escolha…</option>
          <option value="feminino">Feminino</option>
          <option value="masculino">Masculino</option>
        </Selecao>
        <div className="sm:col-span-2">
          <Campo id="email" rotulo="E-mail" erro={errors.email?.message} registro={register("email")} type="email" inputMode="email" autoComplete="off" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="pais">País</Label>
          <SelectNativo id="pais" aria-invalid={Boolean(errors.pais)} {...registroPais}>
            {PAISES.map(([codigo, nome]) => (
              <option key={codigo} value={codigo}>
                {nome}
              </option>
            ))}
          </SelectNativo>
          {errors.pais && <p className="text-sm text-destructive">{errors.pais.message}</p>}
        </div>

        {noBrasil ? (
          <>
            <Selecao id="estado" rotulo="Estado" erro={errors.estado?.message} registro={registroUf}>
              <option value="">Escolha…</option>
              {UFS.map(([sigla, nome]) => (
                <option key={sigla} value={sigla}>
                  {nome}
                </option>
              ))}
            </Selecao>
            <Selecao id="cidade_ibge" rotulo="Cidade" erro={errors.cidade?.message} registro={registroCidadeIbge} disabled={!uf || cidades === null}>
              <option value="">{!uf ? "Escolha o estado primeiro" : cidades === null ? "Carregando…" : "Escolha…"}</option>
              {cidades?.map(([codigo, nome]) => (
                <option key={codigo} value={codigo}>
                  {nome}
                </option>
              ))}
            </Selecao>
          </>
        ) : (
          <>
            <Campo id="estado" rotulo="Estado / província" erro={errors.estado?.message} registro={registroUf} autoComplete="off" />
            <Campo id="cidade" rotulo="Cidade" erro={errors.cidade?.message} registro={register("cidade")} autoComplete="off" />
          </>
        )}

        <div className="sm:col-span-2">
          <Campo
            id="whatsapp"
            rotulo="WhatsApp"
            erro={errors.whatsapp?.message}
            registro={register("whatsapp")}
            type="tel"
            inputMode="tel"
            placeholder={noBrasil ? "(27) 99999-8888" : "+351 912 345 678"}
            dica={noBrasil ? "DDD + número." : "Com o código do país."}
            autoComplete="off"
          />
        </div>
      </div>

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
          {salvando ? "Salvando…" : id === null ? "Cadastrar aluno" : "Salvar alterações"}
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

function Selecao({
  id,
  rotulo,
  erro,
  registro,
  children,
  ...resto
}: {
  id: string;
  rotulo: string;
  erro: string | undefined;
  registro: UseFormRegisterReturn;
  children: React.ReactNode;
} & Omit<React.ComponentProps<"select">, "id">) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <SelectNativo id={id} aria-invalid={Boolean(erro)} aria-describedby={erro ? `${id}-erro` : undefined} {...resto} {...registro}>
        {children}
      </SelectNativo>
      {erro && (
        <p id={`${id}-erro`} className="text-sm text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
