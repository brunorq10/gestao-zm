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
import { FormularioLead } from "../../formulario-lead";

export const metadata: Metadata = { title: "Editar lead — Método ZM" };

export default async function EditarLead({ params }: { params: Promise<{ id: string }> }) {
  await exigirPermissao("gerir_comercial");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const lead = await db.lead.findUnique({ where: { id } });
  if (!lead) notFound();
  if (lead.cancelado_em) redirect(`/comercial/${id}`);
  const [origens, alunas] = await Promise.all([
    db.origemLead.findMany({ where: { OR: [{ ativo: true, cancelado_em: null }, { id: lead.origem_id }] }, orderBy: { ordem: "asc" }, select: { id: true, nome: true, codigo: true } }),
    db.aluna.findMany({ where: { cancelado_em: null }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
  ]);
  const hoje = diaCalendarioParaTexto(hojeEmSaoPaulo());
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Button variant="ghost" asChild className="w-fit px-2">
        <Link href={`/comercial/${id}`}>
          <ChevronLeft /> {lead.nome}
        </Link>
      </Button>
      <CabecalhoPagina titulo="Editar lead" descricao="Toda alteração fica no histórico." />
      <div className="rounded-xl border bg-card shadow-xs p-4 sm:p-6">
        <FormularioLead
          id={id}
          inicial={{
            nome: lead.nome,
            whatsapp: `+${lead.whatsapp}`,
            pais: lead.pais ?? "",
            email: lead.email ?? "",
            origem_id: String(lead.origem_id),
            data_entrada: diaCalendarioParaTexto(lead.data_entrada),
            aluna_id: lead.aluna_id ? String(lead.aluna_id) : "",
            observacoes: lead.observacoes ?? "",
          }}
          origens={origens}
          alunas={alunas}
          hoje={hoje}
          voltarPara={`/comercial/${id}`}
          fechado={lead.estado === "fechou"}
        />
      </div>
    </div>
  );
}
