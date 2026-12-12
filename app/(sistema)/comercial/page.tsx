import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Plus, Search } from "lucide-react";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { PontoSituacao } from "@/components/estrutura/linha-do-tempo";
import { Paginacao } from "@/components/estrutura/paginacao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pode } from "@/lib/auth/permissoes";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarMoeda, hojeEmSaoPaulo } from "@/lib/formatacao";
import { hrefCom, ITENS_POR_PAGINA, opcao, pagina, texto, type ParametrosBusca } from "@/lib/listagem";
import { linkWhatsapp } from "@/lib/regras/whatsapp";
import { comRetorno } from "@/lib/retorno";
import { AbasComercial } from "./abas";
import { COLUNAS, ROTULO_COLUNA, type CartaoLead, type Coluna } from "./colunas";
import { QuadroFunil } from "./quadro-funil";
import { montarLead, ROTULO_TEMPERATURA, type LeadVisao } from "./situacao";

export const metadata: Metadata = { title: "Comercial — Método ZM" };

const CAMINHO = "/comercial";
// Funil em quadro (11/12/2026): quatro colunas de etapas abertas; Ganhos e
// Perdidos ficam em listas à parte.
const VISOES = ["funil", "ganhos", "perdidos"] as const;
type Visao = (typeof VISOES)[number];
const VAZIO_COLUNA: Record<Coluna, string> = {
  novo: "Nenhum lead novo. Cadastre pelo botão Novo lead.",
  call_agendada: "Nenhuma call agendada.",
  call_realizada: "Nenhuma call esperando resultado.",
  follow_up: "Ninguém no follow-up. Lead que não fecha na call vem para cá.",
};
/** Cartões por coluna no quadro; o resto em "ver todos" (RN-96). */
const CARTOES_POR_COLUNA = 20;

// Ordem dentro de cada coluna: o que pede ação primeiro.
function ordenar(c: Coluna | "ganhos" | "perdidos", lista: LeadVisao[]) {
  const porNome = (a: LeadVisao, b: LeadVisao) => a.nome.localeCompare(b.nome, "pt-BR");
  const cmp: Record<typeof c, (a: LeadVisao, b: LeadVisao) => number> = {
    novo: (a, b) => b.entradaIso.localeCompare(a.entradaIso),
    call_agendada: (a, b) => (a.callIso ?? "").localeCompare(b.callIso ?? ""),
    call_realizada: (a, b) => (a.callRealizadaIso ?? "").localeCompare(b.callRealizadaIso ?? ""),
    follow_up: (a, b) => (a.proximoIso ?? "").localeCompare(b.proximoIso ?? ""),
    ganhos: (a, b) => (b.desfechoIso ?? "").localeCompare(a.desfechoIso ?? ""),
    perdidos: (a, b) => (b.desfechoIso ?? "").localeCompare(a.desfechoIso ?? ""),
  };
  return lista.sort((a, b) => cmp[c](a, b) || porNome(a, b));
}

// Comercial (RN-13 a RN-20; funil de 11/12/2026).
export default async function PaginaComercial({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  const usuario = await exigirPermissao("gerir_comercial");
  const sp = await searchParams;
  const busca = texto(sp, "busca");
  const visao = opcao(sp, "visao", VISOES, "funil");
  // No celular, uma coluna por vez; "todos" lista a coluna inteira, paginada.
  const coluna = opcao(sp, "etapa", COLUNAS, "novo");
  const todos = texto(sp, "todos") === "1";
  const params = { busca, visao: visao === "funil" ? undefined : visao };
  const hoje = hojeEmSaoPaulo();

  const leads = await db.lead.findMany({
    where: { cancelado_em: null, ...(busca ? { nome: { contains: busca, mode: "insensitive" } } : {}) },
    include: {
      origem: { select: { nome: true } },
      motivo_nao_fechamento: { select: { nome: true } },
      aluna: { select: { id: true, nome: true } },
      interacoes: { where: { cancelado_em: null }, select: { data: true } },
    },
  });
  const brutos = new Map(leads.map((l) => [l.id, l]));
  const vistos = leads.map((l) => montarLead(l, hoje));
  const porColuna = Object.fromEntries(COLUNAS.map((c) => [c, ordenar(c, vistos.filter((l) => l.etapa === c))])) as Record<Coluna, LeadVisao[]>;
  const ganhos = ordenar("ganhos", vistos.filter((l) => l.etapa === "fechou"));
  const perdidos = ordenar("perdidos", vistos.filter((l) => l.etapa === "nao_fechou"));
  const noFunil = COLUNAS.reduce((s, c) => s + porColuna[c].length, 0);
  const contagem: Record<Visao, number> = { funil: noFunil, ganhos: ganhos.length, perdidos: perdidos.length };

  // Lista paginada: Ganhos, Perdidos ou "ver todos" de uma coluna.
  const emLista = visao !== "funil" || todos;
  const listaCompleta = visao === "ganhos" ? ganhos : visao === "perdidos" ? perdidos : porColuna[coluna];
  const paramsLista = { ...params, ...(visao === "funil" ? { etapa: coluna, todos: "1" } : {}) };
  const totalPaginas = Math.max(1, Math.ceil(listaCompleta.length / ITENS_POR_PAGINA));
  const atual = Math.min(pagina(sp), totalPaginas);
  const linhas = listaCompleta.slice((atual - 1) * ITENS_POR_PAGINA, atual * ITENS_POR_PAGINA);
  const retorno = emLista
    ? hrefCom(CAMINHO, paramsLista, { pagina: atual > 1 ? atual : undefined })
    : hrefCom(CAMINHO, params, { etapa: coluna === "novo" ? undefined : coluna });
  const nenhumLead = leads.length === 0 && !busca;

  // Quadro: cartões e as listas das janelas abertas ao soltar um cartão.
  const quadro = emLista || nenhumLead ? null : await dadosDoQuadro();
  async function dadosDoQuadro() {
    const [motivos, planos, objecoes, alunas] = await Promise.all([
      db.motivoNaoFechamento.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { ordem: "asc" }, select: { id: true, nome: true, exige_justificativa: true } }),
      db.plano.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { nome: "asc" }, select: { id: true, nome: true, valor_padrao: true } }),
      db.objecao.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { ordem: "asc" }, select: { id: true, nome: true } }),
      db.aluna.findMany({ where: { cancelado_em: null }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
    ]);
    const cartao = (l: LeadVisao): CartaoLead => {
      const bruto = brutos.get(l.id)!;
      return {
        id: l.id,
        nome: l.nome,
        subtitulo: l.etapa === "follow_up" && l.motivo ? `${l.origem} · ${l.motivo}` : l.origem,
        linha: linhaCartao(l),
        detalhe: l.detalhe,
        cor: l.cor,
        prazo: l.prazo?.prazo ?? null,
        href: comRetorno(`/comercial/${l.id}`, retorno),
        whatsapp: linkWhatsapp(bruto.whatsapp),
        alunaVinculada: bruto.aluna,
        motivoId: bruto.motivo_nao_fechamento_id,
      };
    };
    return {
      colunas: Object.fromEntries(
        COLUNAS.map((c) => [
          c,
          {
            total: porColuna[c].length,
            cartoes: porColuna[c].slice(0, CARTOES_POR_COLUNA).map(cartao),
            verTodos: porColuna[c].length > CARTOES_POR_COLUNA ? hrefCom(CAMINHO, params, { etapa: c, todos: "1" }) : null,
            vazio: busca ? "Nenhum lead com este nome." : VAZIO_COLUNA[c],
          },
        ]),
      ) as Record<Coluna, { total: number; cartoes: CartaoLead[]; verTodos: string | null; vazio: string }>,
      motivos,
      planos: planos.map((pl) => ({ id: pl.id, nome: pl.nome, valor: formatarMoeda(pl.valor_padrao).replace(/^R$s?/, "") })),
      objecoes,
      alunas,
    };
  }

  return (
    <div data-tela-fixa>
      <CabecalhoPagina naBarraSuperior titulo="Comercial">
        <Button asChild>
          <Link href="/comercial/novo">
            <Plus /> Novo lead
          </Link>
        </Button>
      </CabecalhoPagina>
      <AbasComercial atual="/comercial" />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label="Funil, ganhos e perdidos" className="flex flex-wrap gap-1 rounded-lg bg-secondary p-1 ring-1 ring-border ring-inset">
          {VISOES.map((v) => (
            <Link
              key={v}
              href={hrefCom(CAMINHO, params, { visao: v === "funil" ? undefined : v, pagina: undefined })}
              aria-current={v === visao && !todos ? "page" : undefined}
              data-visao={v}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:shadow-sm aria-[current=page]:text-foreground sm:flex-none"
            >
              {v === "funil" ? "Funil" : v === "ganhos" ? "Ganhos" : "Perdidos"}
              <span className="tabular-nums">({contagem[v]})</span>
            </Link>
          ))}
        </nav>
        <form action={CAMINHO} className="flex gap-2 lg:w-80">
          {params.visao && <input type="hidden" name="visao" value={params.visao} />}
          <Input name="busca" type="search" defaultValue={busca} placeholder="Nome do lead" aria-label="Buscar lead" />
          <Button type="submit" variant="outline" size="icon" aria-label="Buscar">
            <Search />
          </Button>
        </form>
      </div>

      {nenhumLead ? (
        <EstadoVazio titulo="Nenhum lead ainda" descricao="Cadastre o primeiro lead com nome, WhatsApp e origem. O funil nasce daqui.">
          <Button asChild>
            <Link href="/comercial/novo">
              <Plus /> Novo lead
            </Link>
          </Button>
        </EstadoVazio>
      ) : emLista ? (
        <>
          {todos && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">
                {ROTULO_COLUNA[coluna]} <span className="font-normal text-muted-foreground">({listaCompleta.length})</span>
              </h2>
              <Button variant="outline" asChild>
                <Link href={hrefCom(CAMINHO, params, { etapa: coluna === "novo" ? undefined : coluna })}>Voltar ao quadro</Link>
              </Button>
            </div>
          )}
          {linhas.length === 0 ? (
            <EstadoVazio
              titulo={visao === "ganhos" ? "Nenhum ganho" : visao === "perdidos" ? "Nenhum perdido" : "Nada nesta etapa"}
              descricao={
                busca
                  ? "Nenhum lead atende a esta busca."
                  : visao === "ganhos"
                    ? "O lead vira Ganho quando a venda é registrada a partir dele."
                    : visao === "perdidos"
                      ? "O lead vira Perdido quando você o encerra no follow-up, com o motivo."
                      : VAZIO_COLUNA[coluna]
              }
            >
              {busca && (
                <Button variant="outline" asChild>
                  <Link href={CAMINHO}>Limpar busca</Link>
                </Button>
              )}
            </EstadoVazio>
          ) : (
            <ListaLeads linhas={linhas} retorno={retorno} visao={visao} />
          )}
          <Paginacao caminho={CAMINHO} params={paramsLista} atual={atual} totalPaginas={totalPaginas} total={listaCompleta.length} rotuloItens={["lead", "leads"]} semContagem />
        </>
      ) : (
        <>
          {/* Celular: uma coluna por vez, escolhida nestas abas. */}
          <nav aria-label="Etapa do funil" className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-secondary p-1 ring-1 ring-border ring-inset sm:grid-cols-4 lg:hidden">
            {COLUNAS.map((c) => (
              <Link
                key={c}
                href={hrefCom(CAMINHO, params, { etapa: c === "novo" ? undefined : c })}
                aria-current={c === coluna ? "page" : undefined}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-md px-2 text-sm whitespace-nowrap text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:shadow-sm"
              >
                {ROTULO_COLUNA[c]} <span className="tabular-nums">({porColuna[c].length})</span>
              </Link>
            ))}
          </nav>
          {quadro && <QuadroFunil {...quadro} colunaCelular={coluna} podeCadastrarAluna={pode(usuario.perfil, "gerir_alunas")} />}
        </>
      )}
    </div>
  );
}

// Call realizada: a temperatura; follow-up: o prazo; calls: o horário.
function linhaCartao(l: LeadVisao): string {
  if (l.etapa === "call_realizada") return [l.temperatura ? ROTULO_TEMPERATURA[l.temperatura] : null, "falta resultado"].filter(Boolean).join(" · ");
  if (l.etapa === "follow_up") {
    if (l.prazo?.prazo === "atrasado") return `Atrasado ${l.prazo.dias} ${l.prazo.dias === 1 ? "dia" : "dias"} · ${l.proximo}`;
    return l.prazo?.prazo === "hoje" ? "Contato hoje" : `Próximo contato ${l.proximo}`;
  }
  if (l.etapa === "call_agendada") return l.call?.texto ?? "";
  return `Entrou em ${l.entrada}`;
}

function ListaLeads({ linhas, retorno, visao }: { linhas: LeadVisao[]; retorno: string; visao: Visao }) {
  const colunaData = visao === "ganhos" ? "Ganho em" : visao === "perdidos" ? "Perdido em" : "Entrada";
  return (
    <>
      <div data-rolagem className="hidden overflow-x-auto rounded-xl border bg-card shadow-xs lg:block">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-left">
              {["Lead", "Origem", "WhatsApp", colunaData, "Situação"].map((r, i) => (
                <th key={r} className={`border-b px-3 py-2.5 font-medium whitespace-nowrap first:pl-4 ${i === 0 ? "sticky left-0 z-[3] min-w-40" : ""}`}>
                  {r}
                </th>
              ))}
              <th className="w-10 border-b" />
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => {
              const href = comRetorno(`/comercial/${l.id}`, retorno);
              const celula = "border-b px-3 py-3 whitespace-nowrap first:pl-4 transition-colors group-last:border-0 group-hover:bg-accent";
              return (
                <tr key={l.id} className="group" data-lead={l.nome}>
                  <td className={`${celula} sticky left-0 z-[1] bg-card`}>
                    <Link href={href} className="font-medium hover:underline">
                      {l.nome}
                    </Link>
                  </td>
                  <td className={celula}>{l.origem}</td>
                  <td className={`${celula} tabular-nums text-muted-foreground`}>{l.whatsapp}</td>
                  <td className={`${celula} tabular-nums`}>{visao === "funil" ? l.entrada : l.desfecho}</td>
                  <td className={celula}>
                    <PontoSituacao cor={l.cor}>{l.detalhe}</PontoSituacao>
                  </td>
                  <td className="border-b transition-colors group-last:border-0 group-hover:bg-accent">
                    <Link href={href} aria-label={`Abrir lead ${l.nome}`} className="flex min-h-11 items-center justify-center">
                      <ChevronRight className="size-4 text-texto-terciario" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col gap-2 lg:hidden">
        {linhas.map((l) => (
          <li key={l.id}>
            <Link
              href={comRetorno(`/comercial/${l.id}`, retorno)}
              data-lead={l.nome}
              className="flex min-h-11 items-center gap-3 rounded-xl border bg-card p-4 shadow-xs transition-colors hover:bg-accent"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">{l.nome}</p>
                <p className="text-sm text-muted-foreground">
                  {l.origem} · {l.whatsapp}
                </p>
                <div className="mt-1.5">
                  <PontoSituacao cor={l.cor}>{l.detalhe}</PontoSituacao>
                </div>
              </div>
              <ChevronRight className="size-4 shrink-0 text-texto-terciario" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
