import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { Button } from "@/components/ui/button";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarCpf } from "@/lib/regras/cpf";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { formatarWhatsapp } from "@/lib/regras/whatsapp";
import { PaginaFormularioAluna } from "../../pagina-formulario";

export const metadata: Metadata = { title: "Editar aluno — Método ZM" };

export default async function EditarAlunaPagina({ params }: { params: Promise<{ id: string }> }) {
  await exigirPermissao("gerir_alunas");

  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const aluna = await db.aluna.findUnique({ where: { id } });
  if (!aluna) notFound();
  // Cadastro cancelado não se edita (só se reverte, na ficha).
  if (aluna.cancelado_em) redirect(`/alunas/${id}`);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <Button variant="ghost" asChild className="w-fit px-2">
        <Link href={`/alunas/${id}`}>
          <ChevronLeft /> {aluna.nome}
        </Link>
      </Button>
      <CabecalhoPagina titulo="Editar cadastro" descricao="As alterações ficam registradas no histórico do aluno." />
      <div className="rounded-xl border bg-card shadow-xs p-4 sm:p-6">
        <PaginaFormularioAluna
          id={id}
          voltarPara={`/alunas/${id}`}
          inicial={{
            nome: aluna.nome,
            cpf: formatarCpf(aluna.cpf),
            email: aluna.email,
            data_nascimento: diaCalendarioParaTexto(aluna.data_nascimento),
            // Cadastro anterior ao campo: vazio, a edição pede a escolha.
            sexo: aluna.sexo ?? "",
            pais: aluna.pais,
            estado: aluna.estado,
            cidade: aluna.cidade,
            cidade_ibge: aluna.cidade_ibge === null ? "" : String(aluna.cidade_ibge),
            whatsapp: formatarWhatsapp(aluna.whatsapp),
          }}
        />
      </div>
    </div>
  );
}
