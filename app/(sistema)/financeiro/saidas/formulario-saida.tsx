"use client";

// Lançamento avulso de saída (ex.: treinamento, marketing, impostos) e edição
// de qualquer lançamento — inclusive o mês de uma despesa fixa.
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { criarSaida, editarSaida } from "./acoes";
import { Campo, CampoAutomatico, CampoCategoria, CampoForma, CampoTexto, type Categoria } from "./campos";
import { esquemaSaida, type EntradaSaida } from "./esquema";

const VAZIO: EntradaSaida = { descricao: "", categoria_id: "", valor: "", vencimento: "", forma: "" as EntradaSaida["forma"], automatico: "" as EntradaSaida["automatico"], pago_em: "", observacao: "" };

export function NovaSaida({ categorias, hoje }: { categorias: Categoria[]; hoje: string }) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <Button onClick={() => setAberta(true)}>
        <Plus /> Nova saída
      </Button>
      <JanelaSaida aberta={aberta} aoFechar={() => setAberta(false)} categorias={categorias} hoje={hoje} />
    </>
  );
}

export function JanelaSaida({
  aberta,
  aoFechar,
  categorias,
  hoje,
  id = null,
  inicial,
  daFixa = false,
}: {
  aberta: boolean;
  aoFechar: () => void;
  categorias: Categoria[];
  hoje: string;
  id?: number | null;
  inicial?: EntradaSaida;
  daFixa?: boolean;
}) {
  return (
    <Dialog open={aberta} onOpenChange={(a) => !a && aoFechar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{id === null ? "Nova saída" : "Editar saída"}</DialogTitle>
          <DialogDescription>
            {id === null
              ? "Gasto avulso, como treinamento, marketing ou impostos. Gastos que se repetem todo mês vão em Despesas fixas."
              : daFixa
                ? "Altera só este mês. Para mudar todos os meses seguintes, edite a despesa fixa."
                : "Altera este lançamento."}
          </DialogDescription>
        </DialogHeader>
        {aberta && <Formulario id={id} inicial={inicial ?? VAZIO} categorias={categorias} hoje={hoje} aoSalvar={aoFechar} />}
      </DialogContent>
    </Dialog>
  );
}

function Formulario({ id, inicial, categorias, hoje, aoSalvar }: { id: number | null; inicial: EntradaSaida; categorias: Categoria[]; hoje: string; aoSalvar: () => void }) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<EntradaSaida>({ resolver: zodResolver(esquemaSaida, undefined, { raw: true }), defaultValues: inicial });
  const manual = watch("automatico") === "nao";

  const aoEnviar = handleSubmit((dados) =>
    iniciar(async () => {
      setErroGeral(null);
      const r = id === null ? await criarSaida(dados) : await editarSaida(id, dados);
      if (!r.ok) {
        setErroGeral(r.erro);
        for (const [c, m] of Object.entries(r.campos ?? {})) setError(c as keyof EntradaSaida, { message: m });
        return;
      }
      toast.success(id === null ? "Saída lançada." : "Saída atualizada.");
      aoSalvar();
      router.refresh();
    }),
  );

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-4">
      <CampoTexto id="descricao" rotulo="Descrição" erro={errors.descricao?.message} registro={register("descricao")} placeholder="Ex.: Curso de periodização" autoFocus autoComplete="off" />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoCategoria erro={errors.categoria_id?.message} registro={register("categoria_id")} categorias={categorias} />
        <CampoTexto id="valor" rotulo="Valor (R$)" erro={errors.valor?.message} registro={register("valor")} inputMode="decimal" placeholder="0,00" autoComplete="off" />
        <CampoTexto id="vencimento" rotulo="Vencimento" erro={errors.vencimento?.message} registro={register("vencimento")} type="date" />
        <CampoForma erro={errors.forma?.message} registro={register("forma")} />
      </div>
      <CampoAutomatico erro={errors.automatico?.message} registro={register("automatico")} />
      {manual && (
        <CampoTexto id="pago_em" rotulo="Já foi pago? Data do pagamento" erro={errors.pago_em?.message} registro={register("pago_em")} type="date" max={hoje} dica="Deixe vazio se ainda vai pagar." />
      )}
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
          {enviando ? "Salvando…" : id === null ? "Lançar saída" : "Salvar"}
        </Button>
      </div>
    </form>
  );
}
