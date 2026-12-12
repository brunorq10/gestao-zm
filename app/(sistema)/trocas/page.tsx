import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Search } from "lucide-react";
import { CabecalhoOrdenavel } from "@/components/cadastro/cabecalho-ordenavel";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { BolinhaPrazo, LegendaLinhaDoTempo, Marco, Trilho, type Prazo, type TipoMarco } from "@/components/estrutura/linha-do-tempo";
import { Paginacao } from "@/components/estrutura/paginacao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { hrefCom, ITENS_POR_PAGINA, opcao, pagina, texto, type ParametrosBusca } from "@/lib/listagem";
import type { EstadoFase } from "@/lib/regras/fases";
import { comRetorno } from "@/lib/retorno";
import { AbasTrocas } from "./abas";
import { PendenciasAluna } from "./pendencias-aluna";
import { pendenciasDaAluna } from "./pendencias";
import type { Pendencia } from "./pendencias";
import { montarFases, type CorFase, type FaseVisao, type FasesVisao } from "./situacao";

export const metadata: Metadata = { title: "Trocas de treino — Método ZM" };

const CAMINHO = "/trocas";
const FILTROS = ["todas", "atrasadas", "semana_7", "em_andamento", "ultima", "encerrada"] as const;
type Filtro = (typeof FILTROS)[number];
const ROTULO_FILTRO: Record<Filtro, string> = {
  todas: "Todas",
  atrasadas: "Atrasadas",
  semana_7: "Próximas de vencer",
  em_andamento: "Em andamento",
  ultima: "Última fase",
  encerrada: "Vigência encerrada",
};
const FILTRO_DO_ESTADO: Record<EstadoFase, Filtro> = {
  atrasada: "atrasadas",
  semana_7: "semana_7",
  material_recebido: "semana_7",
  em_montagem: "semana_7",
  em_andamento: "em_andamento",
  ultima: "ultima",
  entregue: "em_andamento", // não ocorre na fase atual
};
// Auditoria de 04/12/2026: última fase com a vigência já encerrada não é mais
// "momento da renovação" (RN-32) — vai para Vigência encerrada, como no Início.
const ORDENS = ["atraso", "nome"] as const;
const filtroDa = (f: FaseVisao): Filtro => (f.estado === "ultima" && f.vigenciaEncerrada ? "encerrada" : FILTRO_DO_ESTADO[f.estado]);

// RN-51: atrasadas no topo (por dias de atraso); depois quem troca primeiro.
const PRIORIDADE: Record<EstadoFase, number> = {
  atrasada: 0,
  em_montagem: 1,
  material_recebido: 1,
  semana_7: 1,
  ultima: 2,
  em_andamento: 3,
  entregue: 4,
};

// Paginação de 20 por página (ITENS_POR_PAGINA), com os botões sempre à vista (10/12/2026).
// Trocas de treino (RN-45 a RN-51, seção 18): toda aluna com treino em
// andamento, com a programação de todas as trocas — prevista na origem e
// realizada — e a próxima troca recalculada.
export default async function PaginaTrocas({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  await exigirPermissao("gerir_fases");
  const sp = await searchParams;
  const busca = texto(sp, "busca");
  const filtro = opcao(sp, "filtro", FILTROS, "todas");
  // Ordem (pedido de 11/12/2026): por padrão a mais atrasada no topo; o
  // cabeçalho "Aluno" ordena pelo nome (A–Z / Z–A).
  const ordem = opcao(sp, "ordem", ORDENS, "atraso");
  const direcao = opcao(sp, "direcao", ["asc", "desc"] as const, "asc");
  const params = {
    busca,
    filtro: filtro === "todas" ? undefined : filtro,
    ordem: ordem === "atraso" ? undefined : ordem,
    direcao: ordem === "atraso" ? undefined : direcao,
  };

  const hoje = hojeEmSaoPaulo();
  const contratos = await db.contrato.findMany({
    where: {
      // Suspensos continuam visíveis, marcados, com as ações bloqueadas (RN-68, RN-69).
      estado: { in: ["ativo", "suspenso_inadimplencia", "pausado"] },
      cancelado_em: null,
      data_primeiro_treino: { not: null },
      aluna: { cancelado_em: null, ...(busca ? { nome: { contains: busca, mode: "insensitive" } } : {}) },
    },
    select: {
      id: true,
      plano_nome: true,
      estado: true,
      dias_pausados: true,
      dias_prorrogados: true,
      pausas: { where: { retorno: null, cancelado_em: null }, select: { inicio: true, previsao_retorno: true } },
      data_primeiro_treino: true,
      duracao_meses: true,
      intervalo_troca_semanas: true,
      inclui_dieta: true,
      avaliacoes_posturais_incluidas: true,
      aluna: { select: { nome: true } },
      onboarding: { select: { cadastro_mfit_em: true, anamnese_em: true, fotos_em: true, contrato_assinado_em: true, data_call_entrega: true } },
      parcelas: {
        where: { cancelado_em: null },
        select: { valor: true, vencimento: true, recebimentos: { where: { cancelado_em: null }, select: { tipo: true, valor: true } } },
      },
      fases: { where: { cancelado_em: null } },
      previsao_original: { where: { cancelado_em: null }, select: { numero: true, inicio_previsto: true } },
    },
  });

  // A situação depende de cálculo (dias da fase): calcula, ordena e pagina
  // aqui. Carrega só contratos ativos — revisar se passar de algumas centenas.
  const todas = contratos
    .filter((c) => c.fases.length > 0)
    .map((c) => {
      const visao = montarFases(
        { ...c, data_primeiro_treino: c.data_primeiro_treino!, pausaAberta: c.pausas[0]?.inicio ?? null, fases: c.fases.map((f) => ({ ...f, ajustes: [], avaliacoes: [] })) },
        hoje,
      );
      const atual = visao.fases[0]!;
      const pendencias = pendenciasDaAluna({ ...c, pausa: c.pausas[0] ?? null }, atual, hoje);
      return { c, visao, atual, pendencias };
    })
    .sort((a, b) =>
      ordem === "nome"
        ? (direcao === "asc" ? 1 : -1) * a.c.aluna.nome.localeCompare(b.c.aluna.nome, "pt-BR", { sensitivity: "base" })
        : PRIORIDADE[a.atual.estado] - PRIORIDADE[b.atual.estado] ||
        b.atual.diasAtraso - a.atual.diasAtraso ||
        a.atual.trocaIso.localeCompare(b.atual.trocaIso),
    );
  const contagem = Object.fromEntries(FILTROS.map((f) => [f, f === "todas" ? todas.length : todas.filter((x) => filtroDa(x.atual) === f).length])) as Record<Filtro, number>;
  const filtradas = todas.filter((x) => filtro === "todas" || filtroDa(x.atual) === filtro);
  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / ITENS_POR_PAGINA));
  const atual = Math.min(pagina(sp), totalPaginas);
  const linhas = filtradas.slice((atual - 1) * ITENS_POR_PAGINA, atual * ITENS_POR_PAGINA);
  const colunas = Math.max(0, ...linhas.map((l) => programacao(l.visao).length));
  // As trocas da aluna voltam para esta tela, no mesmo filtro e página.
  const retorno = hrefCom(CAMINHO, params, { pagina: atual > 1 ? atual : undefined });
  const ficha = (id: number) => comRetorno(`/trocas/${id}`, retorno);

  return (
    <div data-tela-fixa>
      <CabecalhoPagina naBarraSuperior titulo="Trocas de treino" />
      <AbasTrocas atual="/trocas" />

      <div className="mb-3 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <nav aria-label="Filtro" className="flex min-w-0 flex-wrap gap-1 xl:flex-nowrap xl:overflow-x-auto rounded-lg bg-secondary p-1 ring-1 ring-border ring-inset">
          {FILTROS.map((f) => (
            <Link
              key={f}
              href={hrefCom(CAMINHO, params, { filtro: f === "todas" ? undefined : f, pagina: undefined })}
              aria-current={f === filtro ? "page" : undefined}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-sm whitespace-nowrap xl:gap-1 xl:px-1.5 2xl:px-3 text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:shadow-sm aria-[current=page]:text-foreground sm:flex-none"
            >
              {ROTULO_FILTRO[f]}
              <span className={`tabular-nums ${f === "atrasadas" && contagem.atrasadas > 0 ? "text-status-atrasada" : ""}`}>({contagem[f]})</span>
            </Link>
          ))}
        </nav>
        <form action={CAMINHO} className="flex shrink-0 xl:w-40 2xl:w-60">
          {params.filtro && <input type="hidden" name="filtro" value={params.filtro} />}
          {params.ordem && <input type="hidden" name="ordem" value={params.ordem} />}
          {params.direcao && <input type="hidden" name="direcao" value={params.direcao} />}
          {/* Lupa dentro do campo (busca com Enter): os filtros cabem numa linha (11/12/2026). */}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input name="busca" type="search" defaultValue={busca} placeholder="Buscar aluno" aria-label="Buscar aluno" className="pl-9" />
          </div>
          <button type="submit" className="sr-only">Buscar</button>
        </form>
      </div>

      {linhas.length === 0 ? (
        <EstadoVazio
          titulo={todas.length === 0 && !busca ? "Nenhum aluno com treino em andamento" : "Nada nesta seleção"}
          descricao={
            todas.length === 0 && !busca
              ? "Quando a entrega do treino inicial é registrada no Onboarding, o aluno aparece aqui com a programação de todas as trocas."
              : "Nenhum aluno atende a este filtro ou busca."
          }
        >
          {todas.length === 0 && !busca ? (
            <Button variant="outline" asChild>
              <Link href="/onboarding">Ir para o Onboarding</Link>
            </Button>
          ) : (
            <Button variant="outline" asChild>
              <Link href={CAMINHO}>Limpar filtros</Link>
            </Button>
          )}
        </EstadoVazio>
      ) : (
        <>
          <div data-rolagem className="hidden overflow-x-auto rounded-xl border bg-card shadow-xs lg:block">
            <table className="w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-left">
                  <th className="sticky left-0 z-[3] w-60 max-w-60 min-w-60 border-b bg-card px-4 py-0 font-medium">
                    <div className="flex items-center justify-between gap-2">
                      <CabecalhoOrdenavel caminho={CAMINHO} params={params} campo="nome" rotulo="Aluno" ordemAtual={ordem} direcao={direcao} />
                      {ordem !== "atraso" && <LinkMaisAtrasadas params={params} />}
                    </div>
                  </th>
                  {/* Botão de lançamento logo após o nome (pedido de 05/12/2026); fixo ao rolar. */}
                  <th className="sticky left-60 z-[3] w-14 border-b bg-card py-0">
                    <span className="sr-only">Lançar troca</span>
                  </th>
                  {Array.from({ length: colunas }, (_, i) => (
                    <th key={i} className="min-w-28 border-b px-1 py-2 text-center font-medium whitespace-nowrap">
                      Fase {i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {linhas.map(({ c, visao, atual: fase, pendencias }) => {
                  const prog = programacao(visao);
                  return (
                    <tr key={c.id} className="group" data-aluna={c.aluna.nome}>
                      <td className="sticky left-0 z-[1] w-60 max-w-60 min-w-60 border-b bg-card px-4 py-2 align-top transition-colors group-last:border-0 group-hover:bg-accent">
                        <CabecaAluna nome={c.aluna.nome} plano={c.plano_nome} estado={c.estado} fase={fase} pendencias={pendencias} href={ficha(c.id)} />
                      </td>
                      <td className="sticky left-60 z-[1] w-14 border-b bg-card px-1 py-2 align-top transition-colors group-last:border-0 group-hover:bg-accent">
                        <BotaoLancar href={ficha(c.id)} nome={c.aluna.nome} />
                      </td>
                      {Array.from({ length: colunas }, (_, i) => (
                        <td key={i} className="border-b px-0 py-2 align-top transition-colors group-last:border-0 group-hover:bg-accent">
                          {prog[i] && <CelulaFase celula={prog[i]} primeira={i === 0} ultima={i === prog.length - 1} seguinteIniciada={!!prog[i + 1]?.realizada} />}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mb-2 flex items-center justify-between gap-2 text-sm text-muted-foreground lg:hidden">
            <CabecalhoOrdenavel caminho={CAMINHO} params={params} campo="nome" rotulo="Nome" ordemAtual={ordem} direcao={direcao} />
            {ordem !== "atraso" ? <LinkMaisAtrasadas params={params} /> : <span>Mais atrasadas primeiro</span>}
          </div>
          <ul className="flex flex-col gap-2 lg:hidden">
            {linhas.map(({ c, visao, atual: fase, pendencias }) => (
              <li key={c.id} className="overflow-hidden rounded-xl border bg-card shadow-xs">
                <div className="flex items-start gap-2 py-3 pr-2 pl-4">
                  <div className="min-w-0 flex-1">
                    <CabecaAluna nome={c.aluna.nome} plano={c.plano_nome} estado={c.estado} fase={fase} pendencias={pendencias} href={ficha(c.id)} />
                  </div>
                  <BotaoLancar href={ficha(c.id)} nome={c.aluna.nome} />
                </div>
                <ol className="flex flex-col divide-y border-t" aria-label="Programação das trocas">
                  {programacao(visao).map((cel) => (
                    <LinhaCelula key={cel.numero} celula={cel} />
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        </>
      )}

      <Paginacao
        caminho={CAMINHO}
        params={params}
        atual={atual}
        totalPaginas={totalPaginas}
        total={filtradas.length}
        rotuloItens={["aluno com treino em andamento", "alunos com treino em andamento"]}
        semContagem
        sempreVisivel
        esquerda={linhas.length > 0 ? <LegendaLinhaDoTempo semMargem prazos={["No prazo", "Pendente", "Atrasada"]} marcos={{ feito: "Trocada", atual: "Fase atual", proximo: "Próxima troca", futuro: "Futura" }} /> : undefined}
      />
    </div>
  );
}

type Celula = {
  numero: number;
  /** Seção 18: data prevista na origem (nunca muda). */
  prevista: string | null;
  /** Data em que o treino foi de fato trocado (início real da fase). */
  realizada: string | null;
  /** Seção 18: troca real − prevista, em dias (positivo = depois do previsto). */
  desvio: number | null;
  /** Próxima troca recalculada (só a fase seguinte à atual). */
  recalculada: { data: string; cor: CorFase } | null;
  atual: boolean;
};

/** Uma célula por fase: prevista na origem × realizada (ou recalculada, para a próxima). */
function programacao(v: FasesVisao): Celula[] {
  const reais = new Map(v.fases.map((f) => [f.numero, f]));
  const atual: FaseVisao = v.fases[0]!;
  // Todas as fases do plano aparecem, mesmo sem a previsão gravada (aí a prevista fica "—").
  const doPlano = Array.from({ length: v.fasesDoPlano }, (_, i) => i + 1);
  const numeros = new Set([...doPlano, ...v.previsao.map((p) => p.numero), ...reais.keys()]);
  const previstas = new Map(v.previsao.map((p) => [p.numero, p.original]));
  const desvios = new Map(v.previsao.map((p) => [p.numero, p.desvio]));
  return [...numeros]
    .sort((a, b) => a - b)
    .map((numero) => ({
      numero,
      prevista: previstas.get(numero) ?? null,
      realizada: reais.get(numero)?.inicio ?? null,
      desvio: desvios.get(numero) ?? null,
      recalculada: numero === atual.numero + 1 && !atual.ultima ? { data: atual.trocaPrevista, cor: atual.cor } : null,
      atual: numero === atual.numero,
    }));
}

/**
 * Bolinha antes do nome (pedido de 30/11/2026): a troca está no prazo
 * (verde), pendente — troca chegando, Semana 7 em diante ou última fase
 * (âmbar) — ou atrasada (vermelho). Pausa médica: cinza.
 */
function prazoDaTroca(estadoContrato: string, fase: FaseVisao): { prazo: Prazo; rotulo: string } {
  if (estadoContrato === "pausado") return { prazo: "inativo", rotulo: "Pausa médica" };
  if (fase.estado === "atrasada") return { prazo: "atrasado", rotulo: "Troca atrasada" };
  if (fase.estado === "em_andamento") return { prazo: "no_prazo", rotulo: "Troca no prazo" };
  return { prazo: "pendente", rotulo: "Troca pendente" };
}

function CabecaAluna({ nome, plano, estado, fase, pendencias, href }: { nome: string; plano: string; estado: string; fase: FaseVisao; pendencias: Pendencia[]; href: string }) {
  const p = prazoDaTroca(estado, fase);
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-2">
        <BolinhaPrazo prazo={p.prazo} rotulo={p.rotulo} detalhe={fase.resumo} />
        <Link href={href} className="font-medium hover:underline">
          {nome}
        </Link>
      </div>
      <p className="pl-[18px] text-xs text-muted-foreground">
        {plano}
        {estado === "pausado" && " · pausa médica"}
      </p>
      <div className="pl-[18px]">
        <PendenciasAluna aluna={nome} pendencias={pendencias} />
      </div>
    </div>
  );
}

/** Abre a troca do aluno para lançar as etapas (fotos, anamnese, montagem, entrega). */
function BotaoLancar({ href, nome }: { href: string; nome: string }) {
  return (
    <Button variant="outline" size="icon" asChild className="size-11">
      <Link href={href} aria-label={`Lançar troca de ${nome}`} title="Lançar troca">
        <Pencil />
      </Link>
    </Button>
  );
}

function tipoCelula(c: Celula): TipoMarco {
  if (c.atual) return "atual";
  if (c.realizada) return "feito";
  if (c.recalculada) return "proximo";
  return "futuro";
}

/** Próxima troca: a data recalculada fica na dica (a célula mostra só prevista e realizada). */
const dicaCelula = (c: Celula) => (c.recalculada ? `Próxima troca, recalculada da última entrega: ${c.recalculada.data}` : undefined);

/** Duas linhas: prevista (original do contrato) e realizada. */
function Datas({ celula, alinhar }: { celula: Celula; alinhar: "centro" | "direita" }) {
  return (
    <dl className={`grid grid-cols-[auto_auto] items-baseline gap-x-1.5 text-xs tabular-nums ${alinhar === "centro" ? "justify-center" : "justify-end"}`}>
      <dt className="text-[11px] text-texto-terciario">Prev.</dt>
      <dd className="text-left text-muted-foreground">{celula.prevista ?? "—"}</dd>
      <dt className="text-[11px] text-texto-terciario">Real.</dt>
      <dd className={`text-left ${celula.realizada ? "font-medium text-foreground" : "text-texto-terciario"}`}>{celula.realizada ?? "—"}</dd>
    </dl>
  );
}

function CelulaFase({ celula, primeira, ultima, seguinteIniciada }: { celula: Celula; primeira: boolean; ultima: boolean; seguinteIniciada: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1.5" data-fase-celula={celula.numero} data-tipo={tipoCelula(celula)} title={dicaCelula(celula)}>
      <Trilho tipo={tipoCelula(celula)} cor={celula.recalculada?.cor} primeira={primeira} ultima={ultima} esquerdaCheia={!!celula.realizada} direitaCheia={seguinteIniciada} />
      <Datas celula={celula} alinhar="centro" />
    </div>
  );
}

function LinhaCelula({ celula }: { celula: Celula }) {
  return (
    <li className={`flex items-center justify-between gap-3 px-4 py-2 ${celula.atual ? "bg-primary/5" : ""}`} title={dicaCelula(celula)}>
      <span className="flex items-center gap-2 text-sm">
        <Marco tipo={tipoCelula(celula)} cor={celula.recalculada?.cor} />
        <span className={`whitespace-nowrap ${celula.atual ? "font-medium" : ""}`}>Fase {celula.numero}</span>
      </span>
      <Datas celula={celula} alinhar="direita" />
    </li>
  );
}

/** Volta à ordem padrão: a troca mais atrasada no topo. */
function LinkMaisAtrasadas({ params }: { params: Record<string, string | undefined> }) {
  return (
    <Link href={hrefCom(CAMINHO, params, { ordem: undefined, direcao: undefined, pagina: undefined })} className="inline-flex min-h-11 items-center text-xs font-normal whitespace-nowrap normal-case tracking-normal text-muted-foreground hover:text-foreground hover:underline">
      Mais atrasadas primeiro
    </Link>
  );
}
