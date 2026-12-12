import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { Button } from "@/components/ui/button";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { ALUNA_VAZIA } from "../esquema";
import { PaginaFormularioAluna } from "../pagina-formulario";

export const metadata: Metadata = { title: "Novo aluno — Método ZM" };

export default async function NovaAlunaPagina({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  // RN-94: a página só abre para quem pode cadastrar.
  await exigirPermissao("gerir_alunas");
  // RN-18: vindo do "Fechou" de um lead, os dados já preenchidos são aproveitados.
  const leadId = Number((await searchParams).lead) || null;
  const lead = leadId
    ? await db.lead.findFirst({ where: { id: leadId, cancelado_em: null, estado: { in: ["novo", "call_agendada", "call_realizada"] } } })
    : null;
  const inicial = lead
    ? { ...ALUNA_VAZIA, nome: lead.nome, email: lead.email ?? "", pais: lead.pais ?? "BR", whatsapp: `+${lead.whatsapp}` }
    : ALUNA_VAZIA;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <Button variant="ghost" asChild className="w-fit px-2">
        <Link href={lead ? `/comercial/${lead.id}` : "/alunas"}>
          <ChevronLeft /> {lead ? lead.nome : "Alunos"}
        </Link>
      </Button>
      <CabecalhoPagina
        titulo="Novo aluno"
        descricao={
          lead
            ? "Fechamento do lead: os dados do Comercial já vêm preenchidos. Complete o cadastro; em seguida, a venda."
            : "Todos os campos são obrigatórios. Depois do cadastro, a venda é registrada na ficha."
        }
      />
      <div className="rounded-xl border bg-card shadow-xs p-4 sm:p-6">
        <PaginaFormularioAluna id={null} inicial={inicial} voltarPara={lead ? `/comercial/${lead.id}` : "/alunas"} leadId={lead?.id ?? null} />
      </div>
    </div>
  );
}
