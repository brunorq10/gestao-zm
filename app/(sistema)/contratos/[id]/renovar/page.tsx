import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { Button } from "@/components/ui/button";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarDiaCalendario, hojeEmSaoPaulo } from "@/lib/formatacao";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { fimDaVigencia } from "@/lib/regras/fases";
import { valorParaCampo } from "@/lib/regras/moeda";
import { comRetorno, lerRetorno } from "@/lib/retorno";
import { parteVazia } from "../../esquema";
import { PaginaFormularioContrato } from "../../pagina-formulario";

export const metadata: Metadata = { title: "Renovação — Método ZM" };

// RN-33: renovação = contrato novo vinculado ao anterior, que é encerrado
// como Fim natural (decisões de 29/09/2026: sem onboarding; o anterior
// encerra no registro).
export default async function RenovarContrato({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ voltar?: string | string[] }> }) {
  await exigirPermissao("registrar_venda");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const anterior = await db.contrato.findUnique({
    where: { id },
    select: {
      aluna_id: true,
      plano_id: true,
      plano_nome: true,
      estado: true,
      cancelado_em: true,
      duracao_meses: true,
      dias_pausados: true,
      dias_prorrogados: true,
      data_primeiro_treino: true,
      aluna: { select: { nome: true } },
      renovacoes: { where: { cancelado_em: null }, select: { id: true } },
      fases: { where: { cancelado_em: null }, orderBy: { numero: "desc" }, take: 1, select: { numero: true, data_inicio: true } },
    },
  });
  if (!anterior) notFound();
  const retorno = lerRetorno((await searchParams).voltar);
  const ficha = comRetorno(`/contratos/${id}`, retorno);

  const [planos, formas] = await Promise.all([
    db.plano.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: [{ nome: "asc" }] }),
    db.formaPagamento.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: [{ ordem: "asc" }] }),
  ]);
  const hoje = diaCalendarioParaTexto(hojeEmSaoPaulo());
  const impedimento = anterior.cancelado_em
    ? "Este contrato teve o registro cancelado."
    : anterior.renovacoes.length > 0
      ? "Este contrato já foi renovado."
      : anterior.estado !== "ativo"
        ? "Só um contrato ativo pode ser renovado."
        : planos.length === 0 || formas.length === 0
          ? "É preciso ao menos um plano e uma forma de pagamento ativos em Cadastros e Parâmetros."
          : null;
  const mesmoPlano = planos.find((p) => p.id === anterior.plano_id);
  const fase = anterior.fases[0];
  const fim = anterior.data_primeiro_treino ? fimDaVigencia(anterior.data_primeiro_treino, anterior.duracao_meses, anterior.dias_pausados + anterior.dias_prorrogados) : null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <Button variant="ghost" asChild className="w-fit px-2">
        <Link href={ficha}>
          <ChevronLeft /> Contrato atual
        </Link>
      </Button>
      <CabecalhoPagina
        titulo="Renovação"
        descricao={`${anterior.aluna.nome} — ${anterior.plano_nome}. A renovação gera um contrato novo, vinculado a este, que é encerrado como Fim natural.`}
      />

      {impedimento ? (
        <EstadoVazio titulo="Não é possível renovar" descricao={impedimento}>
          <Button variant="outline" asChild>
            <Link href={ficha}>Voltar ao contrato</Link>
          </Button>
        </EstadoVazio>
      ) : (
        <>
          <div className="rounded-lg border bg-muted/40 p-3 text-sm" id="resumo-anterior">
            {fase && (
              <p>
                Fase atual: {fase.numero}, desde {formatarDiaCalendario(fase.data_inicio)}.
              </p>
            )}
            {fim && <p>Vigência do contrato atual até {formatarDiaCalendario(fim)}.</p>}
            <p className="text-muted-foreground">O contrato novo não passa pelo onboarding: nasce Ativo, com a Fase 1 na data do 1º treino informada.</p>
          </div>
          <div className="rounded-xl border bg-card shadow-xs p-4 sm:p-6">
            <PaginaFormularioContrato
              alunaId={anterior.aluna_id}
              contratoId={null}
              voltarPara={ficha}
              hoje={hoje}
              renovacao={{
                anteriorId: id,
                dica: `Dia zero da Fase 1 e início da vigência do contrato novo. O contrato atual será encerrado nesta data.${fase ? ` Precisa ser depois de ${formatarDiaCalendario(fase.data_inicio)}.` : ""}`,
              }}
              planos={planos.map((p) => ({
                id: p.id,
                nome: p.nome,
                valor_padrao: p.valor_padrao.toFixed(2),
                duracao_meses: p.duracao_meses,
                intervalo_troca_semanas: p.intervalo_troca_semanas,
                avaliacoes_posturais_incluidas: p.avaliacoes_posturais_incluidas,
                inclui_dieta: p.inclui_dieta,
                inclui_call_entrega: p.inclui_call_entrega,
                fotos_exigidas_onboarding: p.fotos_exigidas_onboarding,
              }))}
              formas={formas.map((f) => ({ id: f.id, nome: f.nome, quitacao_na_origem: f.quitacao_na_origem }))}
              inicial={{
                plano_id: mesmoPlano ? String(mesmoPlano.id) : "",
                valor_vendido: mesmoPlano ? valorParaCampo(mesmoPlano.valor_padrao.toFixed(2)) : "",
                valor_vendido_justificativa: "",
                data_fechamento: hoje,
                data_primeiro_pagamento: "",
                partes: [parteVazia(hoje)],
                motivo_alteracao: "",
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}
