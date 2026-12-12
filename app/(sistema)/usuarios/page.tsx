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
import { ListaUsuarios } from "./lista-usuarios";
import { NovoUsuario } from "./novo-usuario";
import { DIRECOES, ORDENS, type UsuarioLinha } from "./tipos";

export const metadata: Metadata = { title: "Usuários — Método ZM" };

const CAMINHO = "/usuarios";

export default async function PaginaUsuarios({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  const eu = await exigirUsuario();
  const podeEditar = pode(eu.perfil, "configurar_cadastros");

  const sp = await searchParams;
  const busca = texto(sp, "busca");
  const situacao = opcao(sp, "situacao", SITUACOES, "ativos");
  const ordem = opcao(sp, "ordem", ORDENS, "nome");
  const direcao = opcao(sp, "direcao", DIRECOES, "asc");
  const params = {
    busca,
    situacao: situacao === "ativos" ? undefined : situacao,
    ordem: ordem === "nome" ? undefined : ordem,
    direcao: direcao === "asc" ? undefined : direcao,
  };

  // A conta técnica "sistema" nunca aparece.
  const where: Prisma.UsuarioWhereInput = {
    perfil: { not: "sistema" },
    ...filtroSituacao(situacao),
    ...(busca
      ? { OR: [{ nome: { contains: busca, mode: "insensitive" } }, { email: { contains: busca.toLowerCase() } }] }
      : {}),
  };

  const total = await db.usuario.count({ where });
  const pag = paginacao(pagina(sp), total);
  const registros = await db.usuario.findMany({
    where,
    orderBy: [{ [ordem]: direcao }, { id: "asc" }],
    skip: pag.skip,
    take: pag.take,
    select: {
      id: true,
      nome: true,
      email: true,
      ativo: true,
      troca_senha_obrigatoria: true,
      cancelado_em: true,
      cancelamento_justificativa: true,
    },
  });

  // Último acesso bem-sucedido de cada usuário da página (RN-90).
  const ultimos = await db.registroAcesso.groupBy({
    by: ["usuario_id"],
    where: { usuario_id: { in: registros.map((u) => u.id) }, sucesso: true },
    _max: { data_hora: true },
  });
  const ultimoPorUsuario = new Map(ultimos.map((u) => [u.usuario_id, u._max.data_hora]));

  const usuarios: UsuarioLinha[] = registros.map((u) => {
    const ultimo = ultimoPorUsuario.get(u.id);
    return {
      id: u.id,
      nome: u.nome,
      email: u.email,
      ativo: u.ativo,
      troca_senha_obrigatoria: u.troca_senha_obrigatoria,
      ultimo_acesso: ultimo ? formatarDataHora(ultimo) : null,
      cancelado_em: u.cancelado_em ? formatarDataHora(u.cancelado_em) : null,
      cancelamento_justificativa: u.cancelamento_justificativa,
      eu: u.id === eu.id,
    };
  });

  return (
    <div data-tela-fixa>
      <CabecalhoPagina naBarraSuperior titulo="Usuários">
        {podeEditar && <NovoUsuario />}
      </CabecalhoPagina>
      <AbasCadastros atual="/usuarios" />

      <FiltrosListagem caminho={CAMINHO} params={params} situacao={situacao} busca={busca} rotuloBusca="Buscar usuário por nome ou e-mail" />

      {usuarios.length === 0 ? (
        <EstadoVazio
          titulo="Nenhum usuário encontrado"
          descricao={
            busca
              ? `Nenhum usuário com "${busca}" no nome ou e-mail entre os ${ROTULO_SITUACAO[situacao].toLowerCase()}.`
              : `Não há usuários na situação "${ROTULO_SITUACAO[situacao]}".`
          }
        >
          <Button variant="outline" asChild>
            <Link href={CAMINHO}>Limpar filtros</Link>
          </Button>
        </EstadoVazio>
      ) : (
        <ListaUsuarios usuarios={usuarios} ordem={ordem} direcao={direcao} params={params} podeEditar={podeEditar} />
      )}

      <Paginacao
        caminho={CAMINHO}
        params={params}
        atual={pag.atual}
        totalPaginas={pag.totalPaginas}
        total={pag.total}
        rotuloItens={["usuário", "usuários"]}
      />
    </div>
  );
}
