"use client";

// Despesa fixa: cadastrada uma vez, gera o lançamento de cada mês sozinha.
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { criarFixa, editarFixa } from "./acoes";
import { Campo, CampoAutomatico, CampoCategoria, CampoForma, CampoTexto, type Categoria } from "./campos";
import { esquemaFixa, type EntradaFixa } from "./esquema";

export function NovaFixa({ categorias, mesAtual }: { categorias: Categoria[]; mesAtual: string }) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <Button onClick={() => setAberta(true)}>
        <Plus /> Nova despesa fixa
      </Button>
      <JanelaFixa aberta={aberta} aoFechar={() => setAberta(false)} categorias={categorias} mesAtual={mesAtual} />
    </>
  );
}

export function JanelaFixa({
  aberta,
  aoFechar,
  categorias,
  mesAtual,
  id = null,
  inicial,
}: {
  aberta: boolean;
  aoFechar: () => void;
  categorias: Categoria[];
  mesAtual: string;
  id?: number | null;
  inicial?: EntradaFixa;
}) {
  const vazio: EntradaFixa = { descricao: "", categoria_id: "", valor: "", dia_vencimento: "", forma: "" as EntradaFixa["forma"], automatico: "" as EntradaFixa["automatico"], inicio: mesAtual, observacao: "" };
  return (
    <Dialog open={aberta} onOpenChange={(a) => !a && aoFechar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{id === null ? "Nova despesa fixa" : "Editar despesa fixa"}</DialogTitle>
          <DialogDescription>
            {id === null
              ? "Gasto que se repete todo mês (aluguel, MFIT, contador). O sistema lança sozinho cada mês."
              : "Vale para os meses seguintes e para os lançamentos dela ainda não pagos a partir de hoje. O que já foi pago não muda."}
          </DialogDescription>
        </DialogHeader>
        {aberta && <Formulario id={id} inicial={inicial ?? vazio} categorias={categorias} aoSalvar={aoFechar} />}
      </DialogContent>
    </Dialog>
  );
}

function Formulario({ id, inicial, categorias, aoSalvar }: { id: number | null; inicial: EntradaFixa; categorias: Categoria[]; aoSalvar: () => void }) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EntradaFixa>({ resolver: zodResolver(esquemaFixa, undefined, { raw: true }), defaultValues: inicial });

  const aoEnviar = handleSubmit((dados) =>
    iniciar(async () => {
      setErroGeral(null);
      const r = id === null ? await criarFixa(dados) : await editarFixa(id, dados);
      if (!r.ok) {
        setErroGeral(r.erro);
        for (const [c, m] of Object.entries(r.campos ?? {})) setError(c as keyof EntradaFixa, { message: m });
        return;
      }
      toast.success(id === null ? "Despesa fixa cadastrada; os lançamentos do mês foram gerados." : "Despesa fixa atualizada.");
      aoSalvar();
      router.refresh();
    }),
  );

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-4">
      <CampoTexto id="descricao" rotulo="Descrição" erro={errors.descricao?.message} registro={register("descricao")} placeholder="Ex.: Assinatura do MFIT" autoFocus autoComplete="off" />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoCategoria erro={errors.categoria_id?.message} registro={register("categoria_id")} categorias={categorias} />
        <CampoTexto id="valor" rotulo="Valor mensal (R$)" erro={errors.valor?.message} registro={register("valor")} inputMode="decimal" placeholder="0,00" autoComplete="off" />
        <CampoTexto
          id="dia_vencimento"
          rotulo="Dia do vencimento"
          erro={errors.dia_vencimento?.message}
          registro={register("dia_vencimento")}
          inputMode="numeric"
          placeholder="Ex.: 10"
          dica="Em mês mais curto, vence no último dia."
        />
        <CampoTexto
          id="inicio"
          rotulo="Primeiro mês"
          erro={errors.inicio?.message}
          registro={register("inicio")}
          type="month"
          readOnly={id !== null}
          dica={id !== null ? "Não muda depois de cadastrada." : undefined}
        />
        <div className="sm:col-span-2">
          <CampoForma erro={errors.forma?.message} registro={register("forma")} />
        </div>
      </div>
      <CampoAutomatico erro={errors.automatico?.message} registro={register("automatico")} />
      <Campo id="observacao" rotulo="Observação (opcional)" erro={errors.observacao?.message}>
        <Textarea id="observacao" rows={2} {...register("observacao")} />
      </Campo>
      {erroGeral && !Object.keys(errors).length && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erroGeral}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={aoSalvar} disabled={enviando}>
          Voltar
        </Button>
        <Button type="submit" disabled={enviando}>
          {enviando ? "Salvando…" : id === null ? "Cadastrar" : "Salvar"}
        </Button>
      </div>
    </form>
  );
}
