import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { Button } from "@/components/ui/button";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { parteVazia } from "@/app/(sistema)/contratos/esquema";
import { PaginaFormularioContrato } from "@/app/(sistema)/contratos/pagina-formulario";

export const metadata: Metadata = { title: "Nova venda — Método ZM" };

export default async function NovaVendaPagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lead?: string }> }) {
  await exigirPermissao("registrar_venda");

  const alunaId = Number((await params).id);
  if (!Number.isInteger(alunaId)) notFound();
  const aluna = await db.aluna.findUnique({ where: { id: alunaId }, select: { nome: true, cancelado_em: true } });
  if (!aluna) notFound();
  if (aluna.cancelado_em) redirect(`/alunas/${alunaId}`);

  // Só planos e formas em uso para novas vendas (RN-06).
  const [planos, formas] = await Promise.all([
    db.plano.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: [{ nome: "asc" }] }),
    db.formaPagamento.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: [{ ordem: "asc" }] }),
  ]);
  const hoje = diaCalendarioParaTexto(hojeEmSaoPaulo());
  // RN-18: venda que fecha um lead do Comercial.
  const leadId = Number((await searchParams).lead) || null;
  const lead = leadId
    ? await db.lead.findFirst({
        where: { id: leadId, cancelado_em: null, estado: { in: ["novo", "call_agendada", "call_realizada"] }, OR: [{ aluna_id: null }, { aluna_id: alunaId }] },
        select: { id: true, nome: true },
      })
    : null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <Button variant="ghost" asChild className="w-fit px-2">
        <Link href={`/alunas/${alunaId}`}>
          <ChevronLeft /> {aluna.nome}
        </Link>
      </Button>
      <CabecalhoPagina titulo="Nova venda" descricao={`Cada venda gera um contrato próprio para ${aluna.nome}.`} />
      {lead && (
        <div role="status" id="aviso-lead" className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-sm">
          Fechamento do lead <span className="font-medium">{lead.nome}</span>: ao registrar a venda, o lead passa a &quot;Fechou&quot;.
        </div>
      )}

      {planos.length === 0 || formas.length === 0 ? (
        <EstadoVazio
          titulo={planos.length === 0 ? "Nenhum plano ativo" : "Nenhuma forma de pagamento ativa"}
          descricao="Para registrar uma venda é preciso ao menos um plano e uma forma de pagamento ativos em Cadastros e Parâmetros."
        >
          <Button variant="outline" asChild>
            <Link href={planos.length === 0 ? "/planos" : "/formas-pagamento"}>Abrir o cadastro</Link>
          </Button>
        </EstadoVazio>
      ) : (
        <div className="rounded-xl border bg-card shadow-xs p-4 sm:p-6">
          <PaginaFormularioContrato
            alunaId={alunaId}
            contratoId={null}
            voltarPara={lead ? `/comercial/${lead.id}` : `/alunas/${alunaId}`}
            leadId={lead?.id ?? null}
            hoje={hoje}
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
              plano_id: "",
              valor_vendido: "",
              valor_vendido_justificativa: "",
              data_fechamento: hoje,
              data_primeiro_pagamento: "",
              partes: [parteVazia(hoje)],
              motivo_alteracao: "",
            }}
          />
        </div>
      )}
    </div>
  );
}
