import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { Paginacao } from "@/components/estrutura/paginacao";
import { Button } from "@/components/ui/button";
import { pode } from "@/lib/auth/permissoes";
import { exigirUsuario } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { opcao, pagina, paginacao, texto, type ParametrosBusca } from "@/lib/listagem";
import { mascararCpf } from "@/lib/regras/cpf";
import { fimDaVigencia } from "@/lib/regras/fases";
import { ehAtivo, type StatusCarteira } from "@/lib/regras/indicadores-alunos";
import { formatarDiaCalendario } from "@/lib/formatacao";
import { AbasAlunos } from "./abas";
import { ListaAlunas } from "./lista-alunas";
import { NovaAluna } from "./nova-aluna";
import { FiltrosAlunos } from "./filtros-alunos";
import { DIRECOES, ORDENS, ROTULO_STATUS, STATUS_FILTRO, statusDoAluno, type AlunaLinha, type StatusAluno } from "./tipos";

export const metadata: Metadata = { title: "Alunos — Método ZM" };

const CAMINHO = "/alunas";

export default async function PaginaAlunas({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  const usuario = await exigirUsuario();
  const podeCadastrar = pode(usuario.perfil, "gerir_alunas");

  const sp = await searchParams;
  const busca = texto(sp, "busca");
  const ordem = opcao(sp, "ordem", ORDENS, "nome");
  const direcao = opcao(sp, "direcao", DIRECOES, "asc");
  const status = opcao(sp, "status", STATUS_FILTRO, "todos");
  const planoTexto = texto(sp, "plano");
  const planoId = planoTexto && /^\d+$/.test(planoTexto) ? Number(planoTexto) : null;
  const params = {
    busca,
    status: status === "todos" ? undefined : status,
    plano: planoId ? String(planoId) : undefined,
    ordem: ordem === "nome" ? undefined : ordem,
    direcao: direcao === "asc" ? undefined : direcao,
  };

  // Busca por CPF quando o texto é só número (com ou sem máscara); senão, por nome.
  const digitosBusca = busca?.replace(/\D/g, "") ?? "";
  const buscaPorCpf = busca !== undefined && /^[\d.\-\s]+$/.test(busca) && digitosBusca.length >= 3;
  const where: Prisma.AlunaWhereInput = {
    ...(busca ? (buscaPorCpf ? { cpf: { contains: digitosBusca } } : { nome: { contains: busca, mode: "insensitive" } }) : {}),
  };

  const [existeAlguma, planos, candidatos] = await Promise.all([
    db.aluna.count({ take: 1 }),
    db.plano.findMany({ where: { cancelado_em: null }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
    db.aluna.findMany({
      where,
      orderBy: [{ [ordem]: direcao }, { id: "asc" }],
      select: {
        id: true,
        nome: true,
        cpf: true,
        pais: true,
        estado: true,
        cidade: true,
        cancelado_em: true,
        // Contrato atual: o mais recente que não foi cancelado como registro.
        contratos: {
          where: { cancelado_em: null },
          orderBy: [{ data_fechamento: "desc" }, { id: "desc" }],
          take: 1,
          select: { plano_id: true, plano_nome: true, estado: true, data_fechamento: true, data_primeiro_treino: true, duracao_meses: true, dias_pausados: true, dias_prorrogados: true },
        },
      },
    }),
  ]);
  // Status e plano dependem do contrato atual de cada aluno: filtra e pagina
  // aqui (como em Trocas). Revisar se passar de alguns milhares de cadastros.
  const chave = (a: (typeof candidatos)[number]) => statusDoAluno(a.cancelado_em !== null, a.contratos[0]?.estado ?? null);
  const doPlano = planoId ? candidatos.filter((a) => a.contratos[0]?.plano_id === planoId) : candidatos;
  const contagemStatus = new Map<string, number>();
  for (const a of doPlano) contagemStatus.set(chave(a), (contagemStatus.get(chave(a)) ?? 0) + 1);
  const filtrados = status === "todos" ? doPlano : doPlano.filter((a) => chave(a) === status);
  const pag = paginacao(pagina(sp), filtrados.length);
  const registros = filtrados.slice(pag.skip, pag.skip + pag.take);

  const alunas: AlunaLinha[] = registros.map((a) => ({
    id: a.id,
    nome: a.nome,
    cpf_mascarado: mascararCpf(a.cpf),
    pais: a.pais,
    estado: a.estado,
    cidade: a.cidade,
    contrato_atual: a.contratos[0] ? { plano: a.contratos[0].plano_nome, estado: a.contratos[0].estado } : null,
    // Datas só para ativos (onboarding, ativo, pausado, suspenso — definição única do CLAUDE.md).
    datas: (() => {
      const c = a.contratos[0];
      if (!c || a.cancelado_em || !ehAtivo(chave(a) as StatusCarteira)) return null;
      return {
        contrato: formatarDiaCalendario(c.data_fechamento),
        primeiroTreino: c.data_primeiro_treino ? formatarDiaCalendario(c.data_primeiro_treino) : null,
        encerramento: c.data_primeiro_treino ? formatarDiaCalendario(fimDaVigencia(c.data_primeiro_treino, c.duracao_meses, c.dias_pausados + c.dias_prorrogados)) : null,
      };
    })(),
    cancelada: a.cancelado_em !== null,
  }));

  return (
    <div data-tela-fixa>
      <CabecalhoPagina naBarraSuperior titulo="Alunos">
        {podeCadastrar && existeAlguma > 0 && <NovaAluna />}
      </CabecalhoPagina>
      <AbasAlunos atual="/alunas" />

      {existeAlguma === 0 ? (
        <EstadoVazio
          titulo="Nenhum aluno cadastrado"
          descricao="Cadastre o primeiro aluno. Depois, na ficha dele, registre a venda (contrato)."
        >
          {podeCadastrar && <NovaAluna rotulo="Cadastrar primeiro aluno" />}
        </EstadoVazio>
      ) : (
        <>
          <FiltrosAlunos
            caminho={CAMINHO}
            params={params}
            status={params.status}
            plano={params.plano}
            busca={busca}
            opcoesStatus={STATUS_FILTRO.filter((k): k is StatusAluno => k !== "todos" && contagemStatus.has(k)).map((k) => [k, ROTULO_STATUS[k], contagemStatus.get(k)!] as const)}
            opcoesPlano={planos.map((p) => [String(p.id), p.nome] as const)}
          />

          {alunas.length === 0 ? (
            <EstadoVazio
              titulo="Nenhum aluno encontrado"
              descricao={busca ? `Nenhum cadastro com "${busca}" no ${buscaPorCpf ? "CPF" : "nome"} nestes filtros.` : "Nenhum aluno com este status e plano."}
            >
              <Button variant="outline" asChild>
                <Link href={CAMINHO}>Limpar filtros</Link>
              </Button>
            </EstadoVazio>
          ) : (
            <ListaAlunas alunas={alunas} ordem={ordem} direcao={direcao} params={params} />
          )}

          <Paginacao
            caminho={CAMINHO}
            params={params}
            atual={pag.atual}
            totalPaginas={pag.totalPaginas}
            total={pag.total}
            rotuloItens={["aluno", "alunos"]}
            semContagem
          />
        </>
      )}
    </div>
  );
}
