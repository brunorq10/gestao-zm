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
import { formatarDataHora } from "@/lib/formatacao";
import type { Prisma } from "@/lib/generated/prisma/client";
import { opcao, pagina, paginacao, texto, type ParametrosBusca } from "@/lib/listagem";
import { ListaFormas } from "./lista-formas";
import { NovaForma } from "./nova-forma";
import { DIRECOES, ORDENS, type FormaPagamentoLinha } from "./tipos";

export const metadata: Metadata = { title: "Formas de pagamento — Método ZM" };

const CAMINHO = "/formas-pagamento";

export default async function PaginaFormasPagamento({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  const usuario = await exigirUsuario();
  const podeEditar = pode(usuario.perfil, "configurar_cadastros");

  const sp = await searchParams;
  const busca = texto(sp, "busca");
  const situacao = opcao(sp, "situacao", SITUACOES, "ativos");
  const ordem = opcao(sp, "ordem", ORDENS, "ordem");
  const direcao = opcao(sp, "direcao", DIRECOES, "asc");
  const params = {
    busca,
    situacao: situacao === "ativos" ? undefined : situacao,
    ordem: ordem === "ordem" ? undefined : ordem,
    direcao: direcao === "asc" ? undefined : direcao,
  };

  const where: Prisma.FormaPagamentoWhereInput = {
    ...filtroSituacao(situacao),
    ...(busca ? { nome: { contains: busca, mode: "insensitive" } } : {}),
  };

  const [total, existeAlguma] = await Promise.all([db.formaPagamento.count({ where }), db.formaPagamento.count({ take: 1 })]);
  const pag = paginacao(pagina(sp), total);
  const registros = await db.formaPagamento.findMany({
    where,
    orderBy: [{ [ordem]: direcao }, { id: "asc" }],
    skip: pag.skip,
    take: pag.take,
  });

  const formas: FormaPagamentoLinha[] = registros.map((f) => ({
    id: f.id,
    codigo: f.codigo,
    nome: f.nome,
    quitacao_na_origem: f.quitacao_na_origem,
    ativo: f.ativo,
    cancelado_em: f.cancelado_em ? formatarDataHora(f.cancelado_em) : null,
    cancelamento_justificativa: f.cancelamento_justificativa,
  }));

  return (
    <div data-tela-fixa>
      <CabecalhoPagina naBarraSuperior titulo="Formas de pagamento">
        {podeEditar && existeAlguma > 0 && <NovaForma />}
      </CabecalhoPagina>
      <AbasCadastros atual="/formas-pagamento" />

      {existeAlguma === 0 ? (
        <EstadoVazio
          titulo="Nenhuma forma de pagamento cadastrada"
          descricao="Cadastre as formas de pagamento aceitas. Sem elas não é possível registrar a condição de pagamento de uma venda."
        >
          {podeEditar && <NovaForma rotulo="Cadastrar primeira forma" />}
        </EstadoVazio>
      ) : (
        <>
          <FiltrosListagem caminho={CAMINHO} params={params} situacao={situacao} busca={busca} rotuloBusca="Buscar forma de pagamento por nome" />

          {formas.length === 0 ? (
            <EstadoVazio
              titulo="Nenhuma forma de pagamento encontrada"
              descricao={
                busca
                  ? `Nenhuma forma de pagamento com "${busca}" no nome entre as ${ROTULO_SITUACAO[situacao].toLowerCase()}.`
                  : `Não há formas de pagamento na situação "${ROTULO_SITUACAO[situacao]}".`
              }
            >
              <Button variant="outline" asChild>
                <Link href={CAMINHO}>Limpar filtros</Link>
              </Button>
            </EstadoVazio>
          ) : (
            <ListaFormas formas={formas} ordem={ordem} direcao={direcao} params={params} podeEditar={podeEditar} />
          )}

          <Paginacao
            caminho={CAMINHO}
            params={params}
            atual={pag.atual}
            totalPaginas={pag.totalPaginas}
            total={pag.total}
            rotuloItens={["forma de pagamento", "formas de pagamento"]}
          />
        </>
      )}
    </div>
  );
}
