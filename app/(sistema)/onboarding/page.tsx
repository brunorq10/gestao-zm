import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ChevronRight, Circle, Search } from "lucide-react";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { BolinhaPrazo, LegendaLinhaDoTempo, Marco, Trilho, type CorMarco, type Prazo, type TipoMarco } from "@/components/estrutura/linha-do-tempo";
import { Paginacao } from "@/components/estrutura/paginacao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarDiaCalendario, hojeEmSaoPaulo } from "@/lib/formatacao";
import { hrefCom, ITENS_POR_PAGINA, opcao, pagina, texto, type ParametrosBusca } from "@/lib/listagem";
import { ITENS_ONBOARDING } from "@/lib/regras/onboarding";
import { comRetorno } from "@/lib/retorno";
import { montarSituacao, resumoSituacao, ROTULO_ITEM_CURTO, type SituacaoVisao } from "./situacao";

export const metadata: Metadata = { title: "Onboarding — Método ZM" };

const CAMINHO = "/onboarding";
const FILTROS = ["todos", "pendencias", "prontos"] as const;
const ROTULO_FILTRO: Record<(typeof FILTROS)[number], string> = {
  todos: "Todos",
  pendencias: "Pendências (15+ dias)",
  prontos: "Prontos para entregar",
};

// Fila de onboarding (RN-38, RN-42): quem ainda não recebeu o treino
// inicial, o que está travando e há quanto tempo.
export default async function PaginaOnboarding({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  await exigirPermissao("gerir_onboarding");
  const sp = await searchParams;
  const busca = texto(sp, "busca");
  const filtro = opcao(sp, "filtro", FILTROS, "todos");
  const params = { busca, filtro: filtro === "todos" ? undefined : filtro };

  const hoje = hojeEmSaoPaulo();
  const contratos = await db.contrato.findMany({
    where: {
      // Suspenso antes do treino inicial continua no quadro, marcado (RN-68).
      OR: [{ estado: "em_onboarding" }, { estado: "suspenso_inadimplencia", data_primeiro_treino: null }],
      cancelado_em: null,
      aluna: { cancelado_em: null, ...(busca ? { nome: { contains: busca, mode: "insensitive" } } : {}) },
    },
    select: {
      id: true,
      plano_nome: true,
      estado: true,
      data_fechamento: true,
      data_primeiro_treino: true,
      aluna: { select: { nome: true } },
      onboarding: true,
    },
  });

  // A ordem depende da situação calculada (dias úteis): calcula, ordena e
  // pagina aqui. Só entram contratos em onboarding — poucos por vez.
  const todos = contratos
    .filter((c) => c.onboarding)
    .map((c) => {
      const situacao = montarSituacao({ ...c, onboarding: c.onboarding! }, hoje);
      return { c, situacao, resumo: resumoSituacao(situacao) };
    })
    .sort(
      (a, b) =>
        a.situacao.prioridade - b.situacao.prioridade ||
        b.situacao.diasParado - a.situacao.diasParado ||
        a.c.data_fechamento.getTime() - b.c.data_fechamento.getTime(),
    );
  const contagem = {
    todos: todos.length,
    pendencias: todos.filter((x) => x.situacao.pendenciaAtiva).length,
    prontos: todos.filter((x) => x.situacao.itemTravando === null).length,
  };
  const filtrados = todos.filter((x) =>
    filtro === "pendencias" ? x.situacao.pendenciaAtiva : filtro === "prontos" ? x.situacao.itemTravando === null : true,
  );
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / ITENS_POR_PAGINA));
  const atual = Math.min(pagina(sp), totalPaginas);
  const linhas = filtrados.slice((atual - 1) * ITENS_POR_PAGINA, atual * ITENS_POR_PAGINA);
  // A ficha do contrato volta para esta fila, no mesmo filtro e página.
  const retorno = hrefCom(CAMINHO, params, { pagina: atual > 1 ? atual : undefined });
  const ficha = (id: number) => comRetorno(`/contratos/${id}`, retorno);

  return (
    <div data-tela-fixa>
      <CabecalhoPagina naBarraSuperior titulo="Onboarding" />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label="Filtro" className="flex flex-wrap gap-1 rounded-lg bg-secondary p-1 ring-1 ring-border ring-inset">
          {FILTROS.map((f) => (
            <Link
              key={f}
              href={hrefCom(CAMINHO, params, { filtro: f === "todos" ? undefined : f, pagina: undefined })}
              aria-current={f === filtro ? "page" : undefined}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:shadow-sm aria-[current=page]:text-foreground sm:flex-none"
            >
              {ROTULO_FILTRO[f]}
              <span className={`tabular-nums ${f === "pendencias" && contagem.pendencias > 0 ? "text-status-atrasada" : ""}`}>({contagem[f]})</span>
            </Link>
          ))}
        </nav>
        <form action={CAMINHO} className="flex gap-2 lg:w-80">
          {params.filtro && <input type="hidden" name="filtro" value={params.filtro} />}
          <Input name="busca" type="search" defaultValue={busca} placeholder="Nome do aluno" aria-label="Buscar aluno" />
          <Button type="submit" variant="outline" size="icon" aria-label="Buscar">
            <Search />
          </Button>
        </form>
      </div>

      {linhas.length === 0 ? (
        <EstadoVazio
          titulo={todos.length === 0 && !busca ? "Nenhum aluno em onboarding" : "Nada nesta seleção"}
          descricao={
            todos.length === 0 && !busca
              ? "Quando uma venda é registrada, o checklist de onboarding do aluno aparece aqui até a entrega do treino inicial."
              : "Nenhum onboarding atende a este filtro ou busca."
          }
        >
          {(busca || filtro !== "todos") && (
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
                  <th className="sticky left-0 z-[3] min-w-60 border-b px-4 py-2.5 font-medium">Aluno</th>
                  {[...ITENS_ONBOARDING.map((i) => ROTULO_ITEM_CURTO[i]), "Treino inicial"].map((r) => (
                    <th key={r} className="min-w-28 border-b px-1 py-2.5 text-center font-medium whitespace-nowrap">
                      {r}
                    </th>
                  ))}
                  <th className="border-b px-4 py-2.5 font-medium">Situação</th>
                  <th className="w-10 border-b" />
                </tr>
              </thead>
              <tbody>
                {linhas.map(({ c, situacao, resumo }) => {
                  const etapas = etapasDoOnboarding(situacao);
                  return (
                    <tr key={c.id} className="group" data-aluna={c.aluna.nome}>
                      <td className="sticky left-0 z-[1] border-b bg-card px-4 py-3 align-top transition-colors group-last:border-0 group-hover:bg-accent">
                        <CabecaAluna nome={c.aluna.nome} plano={c.plano_nome} fechamento={formatarDiaCalendario(c.data_fechamento)} suspensa={c.estado === "suspenso_inadimplencia"} situacao={situacao} resumo={resumo.texto} href={ficha(c.id)} />
                      </td>
                      {etapas.map((e, i) => (
                        <td key={e.chave} className="border-b px-0 py-3 align-top transition-colors group-last:border-0 group-hover:bg-accent">
                          <div className="flex flex-col items-center gap-1.5" data-etapa={e.chave} data-tipo={e.tipo} title={e.dica}>
                            <Trilho tipo={e.tipo} cor={e.cor} primeira={i === 0} ultima={i === etapas.length - 1} esquerdaCheia={e.tipo === "feito" && etapas[i - 1]?.tipo === "feito"} direitaCheia={e.tipo === "feito" && etapas[i + 1]?.tipo === "feito"} />
                            <DatasEtapa etapa={e} alinhar="centro" />
                          </div>
                        </td>
                      ))}
                      <td className="border-b px-4 py-3 align-top transition-colors group-last:border-0 group-hover:bg-accent">
                        <SituacaoChecklist concluido={situacao.itemTravando === null} detalhe={resumo.texto} />
                      </td>
                      <td className="border-b align-middle transition-colors group-last:border-0 group-hover:bg-accent">
                        <Link href={ficha(c.id)} aria-label={`Abrir onboarding de ${c.aluna.nome}`} className="flex min-h-11 items-center justify-center">
                          <ChevronRight className="size-4 text-texto-terciario" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <LegendaLinhaDoTempo prazos={["No prazo", "Pronto para entregar", "Atrasado (15+ dias ou prazo vencido)"]} marcos={{ feito: "Concluído", proximo: "Próximo passo", futuro: "A fazer" }} />

          <ul className="flex flex-col gap-2 lg:hidden">
            {linhas.map(({ c, situacao, resumo }) => (
              <li key={c.id} className="overflow-hidden rounded-xl border bg-card shadow-xs">
                <div className="flex items-start gap-2 py-3 pr-2 pl-4">
                  <div className="min-w-0 flex-1">
                    <CabecaAluna nome={c.aluna.nome} plano={c.plano_nome} fechamento={formatarDiaCalendario(c.data_fechamento)} suspensa={c.estado === "suspenso_inadimplencia"} situacao={situacao} resumo={resumo.texto} href={ficha(c.id)} />
                    <div className="mt-1 pl-[18px]">
                      <SituacaoChecklist concluido={situacao.itemTravando === null} detalhe={resumo.texto} />
                    </div>
                  </div>
                  <Link href={ficha(c.id)} aria-label={`Abrir onboarding de ${c.aluna.nome}`} className="flex min-h-11 min-w-11 items-center justify-center">
                    <ChevronRight className="size-4 text-texto-terciario" />
                  </Link>
                </div>
                <ol className="flex flex-col divide-y border-t" aria-label="Checklist">
                  {etapasDoOnboarding(situacao).map((e) => (
                    <li key={e.chave} className="flex items-center justify-between gap-3 px-4 py-2" title={e.dica}>
                      <span className="flex items-center gap-2 text-sm">
                        <Marco tipo={e.tipo} cor={e.cor} />
                        <span className="whitespace-nowrap">{e.rotulo}</span>
                      </span>
                      <DatasEtapa etapa={e} alinhar="direita" />
                    </li>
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
        total={filtrados.length}
        rotuloItens={["aluno em onboarding", "alunos em onboarding"]}
        semContagem
      />
    </div>
  );
}

// Mesmo desenho da fila de trocas (pedido de 30/11/2026): bolinha de prazo
// antes do nome e o checklist como linha do tempo, terminando no treino inicial.

/** Verde: no prazo · âmbar: checklist completo, pronto para entregar · vermelho: 15+ dias (RN-42) ou prazo vencido (RN-37). */
function prazoDoOnboarding(s: SituacaoVisao): { prazo: Prazo; rotulo: string } {
  if (s.pendenciaAtiva || s.atrasoDiasUteis > 0) return { prazo: "atrasado", rotulo: "Atrasado" };
  if (s.itemTravando === null) return { prazo: "pendente", rotulo: "Pronto para entregar" };
  return { prazo: "no_prazo", rotulo: "No prazo" };
}

function CabecaAluna({ nome, plano, fechamento, suspensa, situacao, resumo, href }: { nome: string; plano: string; fechamento: string; suspensa: boolean; situacao: SituacaoVisao; resumo: string; href: string }) {
  const p = prazoDoOnboarding(situacao);
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-2">
        <BolinhaPrazo prazo={p.prazo} rotulo={p.rotulo} detalhe={resumo} />
        <Link href={href} className="font-medium hover:underline">
          {nome}
        </Link>
      </div>
      <p className="pl-[18px] text-xs text-muted-foreground">{plano}</p>
      <p className="pl-[18px] text-xs text-texto-terciario tabular-nums">
        Fechado em {fechamento}
        {suspensa && <span className="font-medium text-status-atrasada"> · suspensa por inadimplência</span>}
      </p>
    </div>
  );
}

type Etapa = { chave: string; rotulo: string; tipo: TipoMarco; cor?: CorMarco; data: string | null; prevista?: string | null; dica: string };

/** Os quatro itens do checklist (RN-36) e, por último, a entrega do treino inicial com o prazo (RN-37). */
function etapasDoOnboarding(s: SituacaoVisao): Etapa[] {
  const cor: CorMarco = prazoDoOnboarding(s).prazo === "atrasado" ? "critico" : "atencao";
  const itens: Etapa[] = s.itens.map((i) => ({
    chave: i.item,
    rotulo: i.rotuloCurto,
    tipo: i.data ? "feito" : i.rotulo === s.itemTravando ? "proximo" : "futuro",
    cor,
    data: i.data,
    dica: `${i.rotulo}: ${i.data ? `concluído em ${i.data}` : i.rotulo === s.itemTravando ? `aguardando há ${s.diasParado} ${s.diasParado === 1 ? "dia" : "dias"}` : "pendente"}`,
  }));
  const pronto = s.itemTravando === null;
  return [
    ...itens,
    {
      chave: "treino_inicial",
      rotulo: "Treino inicial",
      tipo: pronto ? "proximo" : "futuro",
      cor,
      data: null,
      prevista: s.prazo,
      dica: s.prazo ? `Entrega do treino inicial: prazo ${s.prazo} (7 dias úteis após o checklist)` : "O prazo de 7 dias úteis começa quando os quatro itens estiverem concluídos",
    },
  ];
}

/** Itens: a data em que foi feito (ou "Pendente"). Treino inicial: prazo e entrega. */
function DatasEtapa({ etapa, alinhar }: { etapa: Etapa; alinhar: "centro" | "direita" }) {
  if (etapa.chave !== "treino_inicial") {
    return (
      <span className={`text-xs tabular-nums ${etapa.data ? "font-medium text-foreground" : etapa.tipo === "proximo" ? "text-muted-foreground" : "text-texto-terciario"}`}>
        {etapa.data ?? "Pendente"}
      </span>
    );
  }
  return (
    <dl className={`grid grid-cols-[auto_auto] items-baseline gap-x-1.5 text-xs tabular-nums ${alinhar === "centro" ? "justify-center" : "justify-end"}`}>
      <dt className="text-[11px] text-texto-terciario">Prazo</dt>
      <dd className="text-left text-muted-foreground">{etapa.prevista ?? "—"}</dd>
      <dt className="text-[11px] text-texto-terciario">Real.</dt>
      <dd className="text-left text-texto-terciario">—</dd>
    </dl>
  );
}

// Situação na fila (pedido de 30/11/2026): só "Em progresso" ou "Concluído"
// (os quatro itens do checklist feitos). O detalhe — o que trava, há quanto
// tempo, o prazo — fica no title e na ficha do contrato.
function SituacaoChecklist({ concluido, detalhe }: { concluido: boolean; detalhe: string }) {
  const Icone = concluido ? CheckCircle2 : Circle;
  return (
    <span title={detalhe} className={`inline-flex items-center gap-1.5 text-sm whitespace-nowrap ${concluido ? "font-medium" : "text-muted-foreground"}`}>
      <Icone className={`size-4 shrink-0 ${concluido ? "text-status-entregue" : ""}`} aria-hidden />
      {concluido ? "Concluído" : "Em progresso"}
      <span className="sr-only">: {detalhe}</span>
    </span>
  );
}
