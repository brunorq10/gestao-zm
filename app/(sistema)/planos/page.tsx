import type { Metadata } from "next";
import Link from "next/link";
import { FiltrosListagem } from "@/components/cadastro/filtros-listagem";
import { AbasCadastros } from "@/components/cadastro/abas-cadastros";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { Paginacao } from "@/components/estrutura/paginacao";
import { Button } from "@/components/ui/button";
import { pode } from "@/lib/auth/permissoes";
import { exigirUsuario } from "@/lib/auth/sessao";
import { filtroSituacao, ROTULO_SITUACAO, SITUACOES } from "@/lib/cadastro/situacao";
import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { formatarDataHora } from "@/lib/formatacao";
import { opcao, pagina, paginacao, texto, type ParametrosBusca } from "@/lib/listagem";
import { ListaPlanos } from "./lista-planos";
import { NovoPlano } from "./novo-plano";
import { DIRECOES, ORDENS, type PlanoLinha } from "./tipos";

export const metadata: Metadata = { title: "Planos — Método ZM" };

export default async function PaginaPlanos({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  const usuario = await exigirUsuario();
  const podeEditar = pode(usuario.perfil, "configurar_cadastros");

  const sp = await searchParams;
  const busca = texto(sp, "busca");
  const situacao = opcao(sp, "situacao", SITUACOES, "ativos");
  const ordem = opcao(sp, "ordem", ORDENS, "nome");
  const direcao = opcao(sp, "direcao", DIRECOES, "asc");
  const params = { busca, situacao: situacao === "ativos" ? undefined : situacao, ordem: ordem === "nome" ? undefined : ordem, direcao: direcao === "asc" ? undefined : direcao };

  const where: Prisma.PlanoWhereInput = {
    ...filtroSituacao(situacao),
    ...(busca ? { nome: { contains: busca, mode: "insensitive" } } : {}),
  };

  const [total, existeAlgum] = await Promise.all([
    db.plano.count({ where }),
    db.plano.count({ take: 1 }),
  ]);
  const pag = paginacao(pagina(sp), total);
  const registros = await db.plano.findMany({
    where,
    orderBy: [{ [ordem]: direcao }, { id: "asc" }],
    skip: pag.skip,
    take: pag.take,
  });

  const planos: PlanoLinha[] = registros.map((p) => ({
    id: p.id,
    nome: p.nome,
    duracao_meses: p.duracao_meses,
    valor_padrao: p.valor_padrao.toFixed(2),
    intervalo_troca_semanas: p.intervalo_troca_semanas,
    avaliacoes_posturais_incluidas: p.avaliacoes_posturais_incluidas,
    inclui_dieta: p.inclui_dieta,
    inclui_call_entrega: p.inclui_call_entrega,
    fotos_exigidas_onboarding: p.fotos_exigidas_onboarding,
    bonus: p.bonus,
    ativo: p.ativo,
    cancelado_em: p.cancelado_em ? formatarDataHora(p.cancelado_em) : null,
    cancelamento_justificativa: p.cancelamento_justificativa,
  }));

  return (
    <div data-tela-fixa>
      <CabecalhoPagina naBarraSuperior titulo="Planos">
        {podeEditar && existeAlgum > 0 && <NovoPlano />}
      </CabecalhoPagina>
      <AbasCadastros atual="/planos" />

      {existeAlgum === 0 ? (
        <EstadoVazio
          titulo="Nenhum plano cadastrado"
          descricao="Cadastre os planos vendidos pela consultoria. Sem plano cadastrado não é possível registrar vendas nem contratos."
        >
          {podeEditar && <NovoPlano rotulo="Cadastrar primeiro plano" />}
        </EstadoVazio>
      ) : (
        <>
          <FiltrosListagem caminho="/planos" params={params} situacao={situacao} busca={busca} rotuloBusca="Buscar plano por nome" />

          {planos.length === 0 ? (
            <EstadoVazio
              titulo="Nenhum plano encontrado"
              descricao={busca ? `Nenhum plano ${ROTULO_SITUACAO[situacao].toLowerCase()} com "${busca}" no nome.` : `Não há planos na situação "${ROTULO_SITUACAO[situacao]}".`}
            >
              <Button variant="outline" asChild>
                <Link href="/planos">Limpar filtros</Link>
              </Button>
            </EstadoVazio>
          ) : (
            <ListaPlanos planos={planos} ordem={ordem} direcao={direcao} params={params} podeEditar={podeEditar} />
          )}

          <Paginacao
            caminho="/planos"
            params={params}
            atual={pag.atual}
            totalPaginas={pag.totalPaginas}
            total={pag.total}
            rotuloItens={["plano", "planos"]}
          />
        </>
      )}
    </div>
  );
}
