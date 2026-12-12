import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { Button } from "@/components/ui/button";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { LEAD_VAZIO } from "../esquema";
import { FormularioLead } from "../formulario-lead";

export const metadata: Metadata = { title: "Novo lead — Método ZM" };

export default async function NovoLead() {
  await exigirPermissao("gerir_comercial");
  const [origens, alunas] = await Promise.all([
    db.origemLead.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { ordem: "asc" }, select: { id: true, nome: true, codigo: true } }),
    db.aluna.findMany({ where: { cancelado_em: null }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
  ]);
  const hoje = diaCalendarioParaTexto(hojeEmSaoPaulo());
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Button variant="ghost" asChild className="w-fit px-2">
        <Link href="/comercial">
          <ChevronLeft /> Comercial
        </Link>
      </Button>
      <CabecalhoPagina titulo="Novo lead" descricao="Nome, WhatsApp e origem são obrigatórios; e-mail e país, opcionais." />
      <div className="rounded-xl border bg-card shadow-xs p-4 sm:p-6">
        <FormularioLead id={null} inicial={LEAD_VAZIO(hoje)} origens={origens} alunas={alunas} hoje={hoje} voltarPara="/comercial" fechado={false} />
      </div>
    </div>
  );
}
