import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { Button } from "@/components/ui/button";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { valorParaCampo } from "@/lib/regras/moeda";
import { valorParaEdicao } from "@/lib/regras/parcelas";
import { comRetorno, lerRetorno } from "@/lib/retorno";
import { PaginaFormularioContrato } from "../../pagina-formulario";

export const metadata: Metadata = { title: "Editar venda — Método ZM" };

export default async function EditarVendaPagina({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ voltar?: string | string[] }>;
}) {
  await exigirPermissao("registrar_venda");

  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const contrato = await db.contrato.findUnique({
    where: { id },
    include: {
      aluna: { select: { nome: true } },
      condicoes_pagamento: { where: { cancelado_em: null }, orderBy: { ordem: "asc" } },
    },
  });
  if (!contrato) notFound();
  if (contrato.cancelado_em) redirect(`/contratos/${id}`);

  // Formas ativas + as já usadas nas partes (mesmo que inativadas depois).
  const usadas = contrato.condicoes_pagamento.map((c) => c.forma_pagamento_id);
  const formas = await db.formaPagamento.findMany({
    where: { OR: [{ ativo: true, cancelado_em: null }, { id: { in: usadas } }] },
    orderBy: [{ ordem: "asc" }],
  });
  const hoje = diaCalendarioParaTexto(hojeEmSaoPaulo());
  const fichaDoContrato = comRetorno(`/contratos/${id}`, lerRetorno((await searchParams).voltar));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <Button variant="ghost" asChild className="w-fit px-2">
        <Link href={fichaDoContrato}>
          <ChevronLeft /> Contrato
        </Link>
      </Button>
      <CabecalhoPagina titulo="Editar venda" descricao={`${contrato.plano_nome} — ${contrato.aluna.nome}. Toda alteração fica no histórico.`} />
      <div className="rounded-xl border bg-card shadow-xs p-4 sm:p-6">
        <PaginaFormularioContrato
          alunaId={contrato.aluna_id}
          contratoId={id}
          voltarPara={fichaDoContrato}
          destinoAposSalvar={fichaDoContrato}
          hoje={hoje}
          // Na edição, o plano é o congelado no contrato (RN-05).
          planos={[
            {
              id: contrato.plano_id,
              nome: contrato.plano_nome,
              valor_padrao: contrato.plano_valor_padrao.toFixed(2),
              duracao_meses: contrato.duracao_meses,
              intervalo_troca_semanas: contrato.intervalo_troca_semanas,
              avaliacoes_posturais_incluidas: contrato.avaliacoes_posturais_incluidas,
              inclui_dieta: contrato.inclui_dieta,
              inclui_call_entrega: contrato.inclui_call_entrega,
              fotos_exigidas_onboarding: contrato.fotos_exigidas_onboarding,
            },
          ]}
          formas={formas.map((f) => ({
            id: f.id,
            nome: f.nome,
            quitacao_na_origem: f.quitacao_na_origem,
            inativa: !f.ativo || f.cancelado_em !== null,
          }))}
          inicial={{
            plano_id: String(contrato.plano_id),
            valor_vendido: valorParaCampo(contrato.valor_vendido.toFixed(2)),
            valor_vendido_justificativa: contrato.valor_vendido_justificativa ?? "",
            data_fechamento: diaCalendarioParaTexto(contrato.data_fechamento),
            data_primeiro_pagamento: contrato.data_primeiro_pagamento ? diaCalendarioParaTexto(contrato.data_primeiro_pagamento) : "",
            partes: contrato.condicoes_pagamento.map((c) => {
              const v = valorParaEdicao(c.valor.toFixed(2), c.quantidade_parcelas);
              return {
                id: String(c.id),
                forma_pagamento_id: String(c.forma_pagamento_id),
                valor: valorParaCampo(v.valor),
                valor_informado: v.valor_informado,
                quantidade_parcelas: String(c.quantidade_parcelas),
                data_primeiro_vencimento: diaCalendarioParaTexto(c.data_primeiro_vencimento),
              };
            }),
            motivo_alteracao: "",
          }}
        />
      </div>
    </div>
  );
}
