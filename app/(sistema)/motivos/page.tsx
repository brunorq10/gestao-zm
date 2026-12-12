import type { Metadata } from "next";
import Link from "next/link";
import { FiltrosListagem } from "@/components/cadastro/filtros-listagem";
import { AbasTela } from "@/components/estrutura/abas-tela";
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
import { hrefCom, opcao, pagina, paginacao, texto, type ParametrosBusca } from "@/lib/listagem";
import { ListaMotivos } from "./lista-motivos";
import { NovoMotivo } from "./novo-motivo";
import { CONFIG_TIPO, DIRECOES, ORDENS, TIPOS, type MotivoLinha } from "./tipos";

export const metadata: Metadata = { title: "Motivos — Método ZM" };

const CAMINHO = "/motivos";

export default async function PaginaMotivos({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  const usuario = await exigirUsuario();
  const podeEditar = pode(usuario.perfil, "configurar_cadastros");

  const sp = await searchParams;
  const tipo = opcao(sp, "tipo", TIPOS, "saida");
  const busca = texto(sp, "busca");
  const situacao = opcao(sp, "situacao", SITUACOES, "ativos");
  const ordem = opcao(sp, "ordem", ORDENS, "ordem");
  const direcao = opcao(sp, "direcao", DIRECOES, "asc");
  const params = {
    tipo: tipo === "saida" ? undefined : tipo,
    busca,
    situacao: situacao === "ativos" ? undefined : situacao,
    ordem: ordem === "ordem" ? undefined : ordem,
    direcao: direcao === "asc" ? undefined : direcao,
  };

  // As duas tabelas têm colunas idênticas; o tipo de uma serve para as duas.
  const tabela = (tipo === "saida" ? db.motivoSaida : tipo === "nao_fechamento" ? db.motivoNaoFechamento : tipo === "origem" ? db.origemLead : tipo === "objecao" ? db.objecao : db.categoriaDespesa) as typeof db.motivoSaida;
  const where: Prisma.MotivoSaidaWhereInput = {
    ...filtroSituacao(situacao),
    ...(busca ? { nome: { contains: busca, mode: "insensitive" } } : {}),
  };

  const [total, existeAlgum] = await Promise.all([tabela.count({ where }), tabela.count({ take: 1 })]);
  const pag = paginacao(pagina(sp), total);
  const registros = await tabela.findMany({ where, orderBy: [{ [ordem]: direcao }, { id: "asc" }], skip: pag.skip, take: pag.take });

  const motivos: MotivoLinha[] = registros.map((m) => ({
    id: m.id,
    codigo: m.codigo,
    nome: m.nome,
    exige_justificativa: m.exige_justificativa,
    ativo: m.ativo,
    cancelado_em: m.cancelado_em ? formatarDataHora(m.cancelado_em) : null,
    cancelamento_justificativa: m.cancelamento_justificativa,
  }));

  return (
    <div data-tela-fixa>
      <CabecalhoPagina naBarraSuperior titulo="Motivos">
        {podeEditar && existeAlgum > 0 && <NovoMotivo key={tipo} tipo={tipo} />}
      </CabecalhoPagina>
      <AbasCadastros atual="/motivos" />

      <AbasTela abas={TIPOS.map((t) => ({ chave: t, rotulo: CONFIG_TIPO[t].aba, href: hrefCom(CAMINHO, {}, { tipo: t === "saida" ? undefined : t }) }))} atual={tipo} rotulo="Lista de motivos" naPagina />

      {existeAlgum === 0 ? (
        <EstadoVazio
          titulo="Nenhum motivo cadastrado"
          descricao="Cadastre os motivos desta lista. Motivo em lista fechada é o que permite agrupar e medir, em vez de texto livre."
        >
          {podeEditar && <NovoMotivo tipo={tipo} rotulo="Cadastrar primeiro motivo" />}
        </EstadoVazio>
      ) : (
        <>
          <FiltrosListagem caminho={CAMINHO} params={params} situacao={situacao} busca={busca} rotuloBusca="Buscar motivo por nome" />

          {motivos.length === 0 ? (
            <EstadoVazio
              titulo="Nenhum motivo encontrado"
              descricao={
                busca
                  ? `Nenhum motivo com "${busca}" no nome entre os ${ROTULO_SITUACAO[situacao].toLowerCase()}.`
                  : `Não há motivos na situação "${ROTULO_SITUACAO[situacao]}".`
              }
            >
              <Button variant="outline" asChild>
                <Link href={hrefCom(CAMINHO, {}, { tipo: params.tipo })}>Limpar filtros</Link>
              </Button>
            </EstadoVazio>
          ) : (
            <ListaMotivos tipo={tipo} motivos={motivos} ordem={ordem} direcao={direcao} params={params} podeEditar={podeEditar} />
          )}

          <Paginacao
            caminho={CAMINHO}
            params={params}
            atual={pag.atual}
            totalPaginas={pag.totalPaginas}
            total={pag.total}
            rotuloItens={["motivo", "motivos"]}
          />
        </>
      )}
    </div>
  );
}
