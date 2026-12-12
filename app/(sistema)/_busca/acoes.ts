"use server";

// Busca global (Ctrl+K, decisão de 30/11/2026): aluno por nome ou CPF e lead
// por nome, de qualquer tela. Só leitura; respeita as permissões (RN-94).
import { pode } from "@/lib/auth/permissoes";
import { exigirUsuario } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { ROTULO_ESTADO } from "@/lib/estado-contrato";
import { formatarWhatsapp } from "@/lib/regras/whatsapp";
import { mascararCpf } from "@/lib/regras/cpf";

export type ResultadoBusca = { tipo: "aluno" | "lead"; id: number; titulo: string; detalhe: string; href: string };

const LIMITE = 8;

export async function buscarGlobal(termo: string): Promise<ResultadoBusca[]> {
  const usuario = await exigirUsuario();
  const texto = termo.trim().slice(0, 100);
  if (texto.length < 2) return [];
  const digitos = texto.replace(/\D/g, "");
  const porCpf = /^[\d.\-\s]+$/.test(texto) && digitos.length >= 3;

  const [alunos, leads] = await Promise.all([
    pode(usuario.perfil, "gerir_alunas")
      ? db.aluna.findMany({
          where: porCpf ? { cpf: { contains: digitos } } : { nome: { contains: texto, mode: "insensitive" } },
          orderBy: [{ cancelado_em: { sort: "asc", nulls: "first" } }, { nome: "asc" }],
          take: LIMITE,
          select: {
            id: true,
            nome: true,
            cpf: true,
            cidade: true,
            estado: true,
            cancelado_em: true,
            contratos: { where: { cancelado_em: null }, orderBy: [{ data_fechamento: "desc" }, { id: "desc" }], take: 1, select: { plano_nome: true, estado: true } },
          },
        })
      : [],
    pode(usuario.perfil, "gerir_comercial") && !porCpf
      ? db.lead.findMany({
          where: { cancelado_em: null, nome: { contains: texto, mode: "insensitive" } },
          orderBy: { data_entrada: "desc" },
          take: LIMITE,
          select: { id: true, nome: true, whatsapp: true, estado: true, origem: { select: { nome: true } } },
        })
      : [],
  ]);

  const ETAPA: Record<string, string> = { novo: "Novo", call_agendada: "Call agendada", call_realizada: "Call realizada", follow_up: "Follow-up", fechou: "Ganho", nao_fechou: "Perdido" };
  return [
    ...alunos.map((a) => {
      const contrato = a.contratos[0];
      const situacao = a.cancelado_em ? "Cadastro cancelado" : contrato ? `${contrato.plano_nome} · ${ROTULO_ESTADO[contrato.estado]}` : "Sem contrato";
      return {
        tipo: "aluno" as const,
        id: a.id,
        titulo: a.nome,
        detalhe: [situacao, mascararCpf(a.cpf), [a.cidade, a.estado].filter(Boolean).join("/")].filter(Boolean).join(" · "),
        href: `/alunas/${a.id}`,
      };
    }),
    ...leads.map((l) => ({
      tipo: "lead" as const,
      id: l.id,
      titulo: l.nome,
      detalhe: `Lead · ${ETAPA[l.estado] ?? l.estado} · ${l.origem.nome} · ${formatarWhatsapp(l.whatsapp)}`,
      href: `/comercial/${l.id}`,
    })),
  ];
}
