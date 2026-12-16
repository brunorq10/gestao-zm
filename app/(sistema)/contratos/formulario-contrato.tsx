"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Decimal from "decimal.js";
import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { useFieldArray, useForm, type UseFormRegisterReturn } from "react-hook-form";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNativo } from "@/components/ui/select-nativo";
import { Textarea } from "@/components/ui/textarea";
import { formatarMoeda } from "@/lib/formatacao";
import { DIAS_POR_MES, diasDoIntervalo } from "@/lib/regras/fases";
import { lerValorMonetario, valorParaCampo } from "@/lib/regras/moeda";
import { diferencaPagoVendido, somarValorPagoAluna, valorVendido } from "@/lib/regras/valores";
import { criarContrato, editarContrato, renovarContrato } from "./acoes";
import { criarEsquemaContrato, MAXIMO_PARTES, parteVazia, totalDaParte, type EntradaContrato } from "./esquema";
import { ResumoVenda } from "./resumo-venda";

export type PlanoOpcao = {
  id: number;
  nome: string;
  valor_padrao: string; // "3200.00"
  duracao_meses: number;
  intervalo_troca_semanas: number;
  avaliacoes_posturais_incluidas: number;
  inclui_dieta: boolean;
  inclui_call_entrega: boolean;
  fotos_exigidas_onboarding: number;
};
export type FormaOpcao = { id: number; nome: string; quitacao_na_origem: boolean; inativa?: boolean };

type Props = {
  alunaId: number;
  contratoId: number | null; // null = nova venda
  planos: PlanoOpcao[]; // na edição: só o plano do contrato (congelado)
  formas: FormaOpcao[];
  inicial: EntradaContrato;
  hoje: string;
  aoSalvar: (contratoId: number) => void;
  aoVoltar: () => void;
  /** RN-33: renovação de um contrato; pede a data do 1º treino do novo (decisão de 29/09/2026). */
  renovacao?: { anteriorId: number; dica: string };
  /** RN-18: venda que fecha um lead do Comercial. */
  leadId?: number | null;
};

export function FormularioContrato({ alunaId, contratoId, planos, formas, inicial, hoje, aoSalvar, aoVoltar, renovacao, leadId = null }: Props) {
  const edicao = contratoId !== null;
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [primeiroTreino, setPrimeiroTreino] = useState(hoje);
  const [erroTreino, setErroTreino] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const esquema = useMemo(
    () => criarEsquemaContrato((id) => planos.find((p) => p.id === id)?.valor_padrao ?? null, { edicao }),
    [planos, edicao],
  );
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    watch,
    formState: { errors },
  } = useForm<EntradaContrato>({ resolver: zodResolver(esquema, undefined, { raw: true }), defaultValues: inicial });
  const partes = useFieldArray({ control, name: "partes" });

  const planoId = Number(watch("plano_id"));
  const plano = planos.find((p) => p.id === planoId);
  const textoVendido = watch("valor_vendido");
  const vendido = lerValorMonetario(textoVendido);
  const diferenteDoPadrao = plano !== undefined && vendido !== null && !new Decimal(vendido).equals(plano.valor_padrao);
  const valoresPartes = watch("partes");

  // Resumo ao vivo (RN-25): soma das partes válidas.
  const partesLidas = valoresPartes.map(totalDaParte);
  const todasValidas = partesLidas.every((v) => v !== null);
  const pago = somarValorPagoAluna(partesLidas.filter((v): v is string => v !== null).map((valor) => ({ valor })));
  const diferenca = vendido !== null && todasValidas ? diferencaPagoVendido(pago, valorVendido(vendido)) : null;

  // Ao escolher o plano, sugere o valor padrão se o campo ainda estiver vazio
  // ou com o padrão do plano anterior.
  const registroPlano = register("plano_id", {
    onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
      const novo = planos.find((p) => String(p.id) === e.target.value);
      const atual = lerValorMonetario(getValues("valor_vendido"));
      const eraPadrao = atual === null || planos.some((p) => new Decimal(p.valor_padrao).equals(atual));
      if (novo && eraPadrao) setValue("valor_vendido", valorParaCampo(novo.valor_padrao));
    },
  });

  // A exigência de justificativa depende de plano + valor juntos; o esquema
  // só a verifica quando os demais campos já estão válidos. Aqui ela
  // aparece junto com os outros erros.
  const avisarJustificativa = () => {
    if (diferenteDoPadrao && !getValues("valor_vendido_justificativa").trim()) {
      setError("valor_vendido_justificativa", { message: "Valor diferente do padrão do plano: informe a justificativa." });
    }
  };

  function mostrarErro(r: { erro: string; campos?: Partial<Record<string, string>> }) {
    setErroGeral(r.erro);
    for (const [campo, mensagem] of Object.entries(r.campos ?? {})) {
      if (mensagem) setError(campo as never, { message: mensagem });
    }
  }

  const aoEnviar = handleSubmit((dados) => {
    setErroGeral(null);
    iniciar(async () => {
      if (edicao) {
        const r = await editarContrato(contratoId, dados);
        if (!r.ok) return mostrarErro(r);
        toast.success("Venda atualizada.");
        return aoSalvar(contratoId);
      }
      if (renovacao) {
        setErroTreino(null);
        const r = await renovarContrato(renovacao.anteriorId, dados, primeiroTreino);
        if (!r.ok) {
          setErroTreino(r.campos?.data_primeiro_treino ?? null);
          return mostrarErro(r);
        }
        toast.success("Renovação registrada: contrato anterior encerrado.");
        return aoSalvar(r.id);
      }
      const r = await criarContrato(alunaId, dados, leadId);
      if (!r.ok) return mostrarErro(r);
      toast.success("Venda registrada.");
      aoSalvar(r.id);
    });
  }, avisarJustificativa);

  const erroParte = (i: number, campo: "forma_pagamento_id" | "valor" | "quantidade_parcelas" | "data_primeiro_vencimento") =>
    errors.partes?.[i]?.[campo]?.message;

  return (
    <form onSubmit={aoEnviar} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
      {/* Campos: coluna da esquerda. Container query: os campos se ajustam à
          largura da coluna, não da janela. */}
      <div className="@container flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-1">
        {/* Plano */}
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">Plano</h2>
          {edicao ? (
            <p className="text-sm">
              <span className="font-medium">{plano?.nome}</span>{" "}
              <span className="text-muted-foreground">— o plano não muda depois da venda. Para trocar, cancele o registro e registre uma nova venda.</span>
            </p>
          ) : (
            <Selecao id="plano_id" rotulo="Plano vendido" erro={errors.plano_id?.message} registro={registroPlano}>
              <option value="">Escolha…</option>
              {planos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} — {formatarMoeda(new Decimal(p.valor_padrao))}
                </option>
              ))}
            </Selecao>
          )}
          {plano && (
            <div className="rounded-lg border bg-muted/40 p-3 text-sm">
              <p className="mb-2 text-xs text-muted-foreground">Condições {edicao ? "congeladas na venda" : "que ficam congeladas no contrato"}</p>
              <p>
                {plano.duracao_meses} meses ({plano.duracao_meses * DIAS_POR_MES} dias) · troca a cada {diasDoIntervalo(plano.intervalo_troca_semanas)} dias · {plano.avaliacoes_posturais_incluidas}{" "}
                {plano.avaliacoes_posturais_incluidas === 1 ? "avaliação postural" : "avaliações posturais"} · {plano.fotos_exigidas_onboarding} fotos no onboarding
                {plano.inclui_dieta ? " · com dieta" : ""}
                {plano.inclui_call_entrega ? " · com call de entrega" : ""}
              </p>
            </div>
          )}
        </section>

        {/* Valor e datas */}
        <section className="grid gap-4 @xl:grid-cols-3">
          <Campo
            id="valor_vendido"
            rotulo="Valor vendido (R$)"
            erro={errors.valor_vendido?.message}
            registro={register("valor_vendido")}
            inputMode="decimal"
            dica={plano ? `Padrão do plano: ${formatarMoeda(new Decimal(plano.valor_padrao))}` : "Base da rescisão. Ex.: 3.200,00"}
          />
          <Campo id="data_fechamento" rotulo="Data de fechamento" erro={errors.data_fechamento?.message} registro={register("data_fechamento")} type="date" max={hoje} />
          <Campo
            id="data_primeiro_pagamento"
            rotulo="Data do 1º pagamento"
            erro={errors.data_primeiro_pagamento?.message}
            registro={register("data_primeiro_pagamento")}
            type="date"
            max={hoje}
            dica="Se algo foi pago no ato. Senão, deixe vazio: fica como pendência."
          />
          {renovacao && (
            <div className="flex flex-col gap-2 @xl:col-span-3">
              <Label htmlFor="data_primeiro_treino">Data do 1º treino do contrato novo</Label>
              <Input
                id="data_primeiro_treino"
                type="date"
                value={primeiroTreino}
                max={hoje}
                onChange={(e) => setPrimeiroTreino(e.target.value)}
                aria-invalid={Boolean(erroTreino)}
                aria-describedby={erroTreino ? "data_primeiro_treino-erro" : "data_primeiro_treino-dica"}
              />
              {erroTreino ? (
                <p id="data_primeiro_treino-erro" className="text-sm text-destructive">
                  {erroTreino}
                </p>
              ) : (
                <p id="data_primeiro_treino-dica" className="text-xs text-texto-terciario">
                  {renovacao.dica}
                </p>
              )}
            </div>
          )}
          {diferenteDoPadrao && (
            <div className="flex flex-col gap-2 @xl:col-span-3">
              <Label htmlFor="valor_vendido_justificativa">Justificativa do valor diferente do padrão</Label>
              <Textarea
                id="valor_vendido_justificativa"
                rows={2}
                aria-invalid={Boolean(errors.valor_vendido_justificativa)}
                aria-describedby={errors.valor_vendido_justificativa ? "valor_vendido_justificativa-erro" : undefined}
                {...register("valor_vendido_justificativa")}
              />
              {errors.valor_vendido_justificativa && (
                <p id="valor_vendido_justificativa-erro" className="text-sm text-destructive">
                  {errors.valor_vendido_justificativa.message}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Condição de pagamento */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Condição de pagamento</h2>
          </div>
          {errors.partes?.root?.message || errors.partes?.message ? (
            <p className="text-sm text-destructive">{errors.partes?.root?.message ?? errors.partes?.message}</p>
          ) : null}
          <ol className="flex flex-col gap-3">
            {partes.fields.map((campo, i) => {
              const forma = formas.find((f) => String(f.id) === valoresPartes[i]?.forma_pagamento_id);
              const parcelas = Number(valoresPartes[i]?.quantidade_parcelas) || 1;
              return (
                <li key={campo.id} className="rounded-xl border p-3 sm:p-4" aria-label={`Parte ${i + 1} do pagamento`}>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      Parte {i + 1}
                      {forma && (
                        <Badge variant="neutro">{forma.quitacao_na_origem ? "Entrada única" : "Parcelas mensais"}</Badge>
                      )}
                    </span>
                    {partes.fields.length > 1 && (
                      <Button type="button" variant="ghost" size="icon" aria-label={`Remover parte ${i + 1}`} onClick={() => partes.remove(i)}>
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                  <input type="hidden" {...register(`partes.${i}.id`)} />
                  <div className="grid gap-3 @md:grid-cols-4">
                    <div className="@md:col-span-2">
                      <Selecao
                        id={`partes.${i}.forma_pagamento_id`}
                        rotulo="Forma de pagamento"
                        erro={erroParte(i, "forma_pagamento_id")}
                        registro={register(`partes.${i}.forma_pagamento_id`)}
                      >
                        <option value="">Escolha…</option>
                        {formas.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.nome}
                            {f.inativa ? " (inativa)" : ""}
                          </option>
                        ))}
                      </Selecao>
                    </div>
                    <Campo
                      id={`partes.${i}.valor`}
                      rotulo={parcelas <= 1 ? "Valor (R$)" : valoresPartes[i]?.valor_informado === "parcela" ? "Valor da parcela (R$)" : "Valor total (R$)"}
                      erro={erroParte(i, "valor")}
                      registro={register(`partes.${i}.valor`)}
                      inputMode="decimal"
                    />
                    <Campo
                      id={`partes.${i}.quantidade_parcelas`}
                      rotulo="Parcelas"
                      erro={erroParte(i, "quantidade_parcelas")}
                      registro={register(`partes.${i}.quantidade_parcelas`)}
                      inputMode="numeric"
                    />
                    <div className="@md:col-span-2">
                      <Campo
                        id={`partes.${i}.data_primeiro_vencimento`}
                        rotulo={parcelas > 1 ? "1º vencimento" : "Data do pagamento"}
                        erro={erroParte(i, "data_primeiro_vencimento")}
                        registro={register(`partes.${i}.data_primeiro_vencimento`)}
                        type="date"
                      />
                    </div>
                  </div>
                  {parcelas > 1 && (
                    <div className="mt-3 flex flex-col gap-2 @md:flex-row @md:items-end @md:gap-3">
                      <Selecao id={`partes.${i}.valor_informado`} rotulo="O valor digitado é" erro={undefined} registro={register(`partes.${i}.valor_informado`)}>
                        <option value="parcela">De cada parcela</option>
                        <option value="total">O total desta parte</option>
                      </Selecao>
                      <p className="text-sm tabular-nums text-muted-foreground @md:pb-3">
                        {partesLidas[i] ? `Total desta parte: ${formatarMoeda(new Decimal(partesLidas[i]))}` : "Preencha o valor para ver o total."}
                      </p>
                    </div>
                  )}
                  {forma && (
                    <p className="mt-2 text-xs text-texto-terciario">
                      {forma.quitacao_na_origem
                        ? "Quitação na origem: o valor inteiro entra de uma vez, mesmo parcelado para o aluno."
                        : "Gera uma parcela por mês a receber, com baixa própria."}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          {partes.fields.length < MAXIMO_PARTES && (
            <Button type="button" variant="outline" className="w-full sm:w-fit" onClick={() => partes.append(parteVazia(hoje))}>
              <Plus /> Adicionar parte (ex.: entrada)
            </Button>
          )}
        </section>
      </div>

      {/* Resumo ao vivo (RN-24, RN-25): à direita e fixo no desktop; no
          celular fica entre os campos e os botões. */}
      <ResumoVenda
        plano={plano}
        vendido={vendido}
        pago={todasValidas ? pago : null}
        diferenca={diferenca}
        partes={valoresPartes}
        formas={formas}
        className="lg:sticky lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1"
      />

      <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2">
        {edicao && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="motivo_alteracao">Motivo da alteração</Label>
            <Textarea
              id="motivo_alteracao"
              rows={2}
              aria-invalid={Boolean(errors.motivo_alteracao)}
              aria-describedby={errors.motivo_alteracao ? "motivo_alteracao-erro" : "motivo_alteracao-dica"}
              {...register("motivo_alteracao")}
            />
            {errors.motivo_alteracao ? (
              <p id="motivo_alteracao-erro" className="text-sm text-destructive">{errors.motivo_alteracao.message}</p>
            ) : (
              <p id="motivo_alteracao-dica" className="text-xs text-texto-terciario">Fica gravado no histórico do contrato, junto com o que mudou.</p>
            )}
          </div>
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
            {salvando ? "Salvando…" : edicao ? "Salvar alterações" : "Registrar venda"}
          </Button>
        </div>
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
  const idHtml = id.replaceAll(".", "-");
  const descricao = erro ? `${idHtml}-erro` : dica ? `${idHtml}-dica` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={idHtml}>{rotulo}</Label>
      <Input id={idHtml} aria-invalid={Boolean(erro)} aria-describedby={descricao} {...resto} {...registro} />
      {erro ? (
        <p id={`${idHtml}-erro`} className="text-sm text-destructive">{erro}</p>
      ) : dica ? (
        <p id={`${idHtml}-dica`} className="text-xs text-texto-terciario">{dica}</p>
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
}: {
  id: string;
  rotulo: string;
  erro: string | undefined;
  registro: UseFormRegisterReturn;
  children: React.ReactNode;
}) {
  const idHtml = id.replaceAll(".", "-");
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={idHtml}>{rotulo}</Label>
      <SelectNativo id={idHtml} aria-invalid={Boolean(erro)} aria-describedby={erro ? `${idHtml}-erro` : undefined} {...registro}>
        {children}
      </SelectNativo>
      {erro && (
        <p id={`${idHtml}-erro`} className="text-sm text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
