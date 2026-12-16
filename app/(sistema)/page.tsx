import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ClipboardCheck, Dumbbell, Handshake, Wallet, type LucideIcon } from "lucide-react";
import { AbasTela } from "@/components/estrutura/abas-tela";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { Button } from "@/components/ui/button";
import { exigirUsuario, type UsuarioAtual } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import type { ParametrosBusca } from "@/lib/listagem";
import { diaCalendarioParaTexto, lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { somarDias } from "@/lib/regras/fases";
import { dataPorExtenso, DIAS_LINHA_DO_TEMPO, semanaCurta, textoDoPrazo, tituloDoInicio } from "@/lib/regras/inicio";
import { aFazerHoje, carregarDemandas, ORDEM_TEMAS, ROTULO_TEMA, type Cor, type Evento, type Quadro, type ResumoArea, type Tema } from "./_inicio/dados";
import { EsqueletoInicio } from "./_inicio/esqueleto-inicio";
import { PainelHoje, type ItemHoje } from "./_inicio/painel-hoje";
import { TrocasInicio } from "./_inicio/trocas-inicio";

const COR_NUMERO: Record<Cor, string> = { critico: "text-status-atrasada", atencao: "text-status-semana7", neutro: "text-foreground" };
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const br = (iso: string) => iso.split("-").reverse().join("/");
const brCurto = (iso: string) => br(iso).slice(0, 5);

// Tela inicial (BRD seções 13 e 14), em duas abas: Pendências (layout de
// 16/12/2026: resumo, "Fazer hoje", próximos dias, trocas e, no fim, os
// quadros de contratos, dinheiro e vendas) e Calendário.
export default async function Inicio({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  const usuario = await exigirUsuario();
  const sp = await searchParams;
  const aba = sp.aba === "calendario" ? "calendario" : "pendencias";
  return (
    <>
      <AbasTela
        abas={[
          { chave: "pendencias", rotulo: "Pendências", href: "/" },
          { chave: "calendario", rotulo: "Calendário", href: "/?aba=calendario" },
        ]}
        atual={aba}
        rotulo="Visões do início"
      />
      <Suspense key={aba} fallback={<EsqueletoInicio />}>
        <Conteudo usuario={usuario} aba={aba} mes={sp.mes} dia={sp.dia} />
      </Suspense>
    </>
  );
}

async function Conteudo({ usuario, aba, mes, dia }: { usuario: UsuarioAtual; aba: "pendencias" | "calendario"; mes: ParametrosBusca[string]; dia: ParametrosBusca[string] }) {
  const hoje = hojeEmSaoPaulo();
  const hojeIso = diaCalendarioParaTexto(hoje);
  const nome = usuario.nome.split(" ")[0]!;
  const [{ temas, eventos, resumo, filtrosTroca }, marcadas] = await Promise.all([
    carregarDemandas(usuario, hoje),
    db.demandaConcluida.findMany({ where: { dia: hoje, cancelado_em: null }, select: { chave: true } }),
  ]);
  const feitas = new Set(marcadas.map((m) => m.chave));
  // Já vem por data: as mais atrasadas primeiro, depois as de hoje.
  const deHoje = eventos.filter((e) => aFazerHoje(e, hojeIso) && e.acao);

  if (aba === "calendario") {
    return (
      <>
        <CabecalhoPagina titulo={tituloDoInicio(nome, deHoje.filter((e) => !feitas.has(e.chave)).length)} />
        <Calendario eventos={eventos} hojeIso={hojeIso} mesPedido={mes} diaPedido={dia} />
      </>
    );
  }

  const itens: ItemHoje[] = deHoje.map((e) => ({
    chave: e.chave,
    titulo: e.acao!.titulo,
    quem: e.nome,
    complemento: e.acao!.complemento,
    prazo: textoDoPrazo(e.data, hojeIso),
    atrasada: e.data < hojeIso,
    modulo: ROTULO_TEMA[e.tema],
    botao: e.acao!.botao,
    href: e.acao!.href ?? e.href,
    feita: feitas.has(e.chave),
  }));
  const proximos = eventos.filter((e) => e.acao && !e.feito && !e.informativo && e.data > hojeIso).slice(0, 3);
  const marcas = [0, 14, 28, DIAS_LINHA_DO_TEMPO].map((n) => diaCalendarioParaTexto(somarDias(hoje, n)));

  return (
    <div className="flex flex-col gap-6">
      <PainelHoje nome={nome} data={dataPorExtenso(hojeIso)} dia={hojeIso} itens={itens} resumo={<Resumo areas={resumo} />} proximos={<ProximosDias eventos={proximos} />} />
      {filtrosTroca.length > 0 && <TrocasInicio filtros={filtrosTroca} hojeIso={hojeIso} marcas={marcas} />}
      <Pendencias temas={temas} />
    </div>
  );
}

const ICONE_AREA: Record<ResumoArea["id"], LucideIcon> = { trocas: Dumbbell, financeiro: Wallet, onboarding: ClipboardCheck, comercial: Handshake };
const ORDEM_AREAS: ResumoArea["id"][] = ["trocas", "financeiro", "onboarding", "comercial"];

/** Faixa única com as áreas, separadas por linhas finas (o fundo da grade). */
function Resumo({ areas }: { areas: ResumoArea[] }) {
  return (
    <nav aria-label="Resumo por área" className="grid grid-cols-1 gap-px overflow-hidden rounded-[12px] border bg-border sm:grid-cols-2 xl:grid-cols-4">
      {ORDEM_AREAS.flatMap((id) => areas.filter((a) => a.id === id)).map((a) => {
        const Icone = ICONE_AREA[a.id];
        return (
          <Link key={a.id} href={a.href} data-area={a.id} className="min-w-0 bg-card px-5 py-4 transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
            <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <Icone aria-hidden="true" className="size-4" /> {a.titulo}
            </span>
            <span className="mt-2 flex items-baseline gap-2">
              <span className={`text-[28px] leading-none font-semibold tabular-nums ${COR_NUMERO[a.cor]}`}>{a.numero}</span>
              <span className="text-sm font-medium">{a.descricao}</span>
            </span>
            <span className={`mt-2 block text-[13px] ${a.detalheCritico ? "font-medium text-status-atrasada" : "text-muted-foreground"}`}>{a.detalhe}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function ProximosDias({ eventos }: { eventos: Evento[] }) {
  return (
    <section aria-labelledby="proximos-dias" className="min-w-0 rounded-[12px] border bg-card" data-proximos>
      <div className="flex items-center justify-between gap-3 px-5 pt-3 pb-1">
        <h2 id="proximos-dias" className="text-lg font-semibold">
          Próximos dias
        </h2>
        <Link href="/?aba=calendario" className="flex min-h-11 items-center rounded-md text-sm font-medium text-primary-suave-texto outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
          Ver calendário
        </Link>
      </div>
      {eventos.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-muted-foreground">Nenhum compromisso marcado.</p>
      ) : (
        <ul className="divide-y border-t">
          {eventos.map((e) => (
            <li key={e.chave}>
              <Link href={e.acao!.href ?? e.href} className="flex min-h-14 items-center gap-4 px-5 py-3 transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
                <span className="w-8 shrink-0 text-center">
                  <span className="block text-xs text-muted-foreground">{semanaCurta(e.data)}</span>
                  <span className="block text-lg leading-tight font-semibold tabular-nums">{e.data.slice(8)}</span>
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{e.acao!.futuro}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">
                    {e.nome}, {ROTULO_TEMA[e.tema]}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Quadros por tema, no fim da tela (decisão de 16/12/2026)

function Pendencias({ temas }: { temas: Tema[] }) {
  return (
    <div className="flex flex-col gap-6">
      {temas.map((t) => {
        // Ordem dos quadros: a definida em 30/11/2026 (não reordena por gravidade).
        const quadros = t.quadros;
        return (
          <section key={t.id} aria-labelledby={`tema-${t.id}`} data-tema={t.id} className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 border-b pb-2">
              <h2 id={`tema-${t.id}`} className="text-lg font-semibold">
                {t.titulo}
              </h2>
              <Link href={t.href} className="flex min-h-11 items-center gap-1 text-sm text-primary hover:underline">
                Abrir <ChevronRight className="size-4" />
              </Link>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {quadros.map((q) => (
                <QuadroPendencia key={q.id} q={q} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function LinhaEvento({ e, hojeIso, comTema = false }: { e: Evento; hojeIso: string; comTema?: boolean }) {
  const atrasado = !e.feito && e.vence && e.data < hojeIso;
  const cor = e.feito ? "text-status-entregue" : atrasado ? "text-status-atrasada" : e.data === hojeIso ? "text-status-semana7" : "text-muted-foreground";
  return (
    <li>
      <Link href={e.href} className="flex min-h-11 items-center gap-3 px-3 py-2 text-sm transition-colors hover:bg-accent" data-evento={e.chave}>
        <span className={`w-28 shrink-0 text-xs font-medium whitespace-nowrap ${cor}`}>
          {e.feito ? `Feito · ${brCurto(e.data)}` : atrasado ? `Atrasado · ${brCurto(e.data)}` : e.data === hojeIso ? "Hoje" : brCurto(e.data)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block">
            <span className="font-medium">{e.nome}</span>
            <span className="text-muted-foreground"> · {comTema ? `${ROTULO_TEMA[e.tema]}: ` : ""}{e.tipo}</span>
          </span>
          <span className="block text-xs text-muted-foreground">{e.detalhe}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-texto-terciario" />
      </Link>
    </li>
  );
}

function QuadroPendencia({ q }: { q: Quadro }) {
  const total = q.itens.length;
  const mostrados = q.itens.slice(0, 5);
  return (
    <section aria-labelledby={`q-${q.id}`} className="flex flex-col gap-3 rounded-[12px] border bg-card p-4" data-quadro={q.id}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={`q-${q.id}`} className="font-semibold">
            {q.titulo}
          </h3>
          {q.pergunta && <p className="text-xs text-texto-terciario">{q.pergunta}</p>}
        </div>
        <div className="text-right">
          <p className={`font-medium tabular-nums ${q.numero ? "text-xl" : "text-2xl"} ${total ? COR_NUMERO[q.cor] : "text-texto-terciario"}`} data-total>
            {q.numero ?? total}
          </p>
          {q.valor && total > 0 && <p className="text-xs tabular-nums text-muted-foreground">{q.valor}</p>}
        </div>
      </div>
      {total === 0 ? (
        <p className="text-sm text-muted-foreground">{q.vazio}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {mostrados.map((i) => (
            <li key={i.chave}>
              <Link href={i.href} className="flex min-h-11 items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-accent">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{i.nome}</span>
                  <span className="block text-xs text-muted-foreground">{i.detalhe}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-texto-terciario" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {total > 0 && (
        <Link href={q.href} className="mt-auto flex min-h-11 items-center justify-between text-sm text-primary hover:underline">
          {total > mostrados.length ? `Ver todos (${total})` : "Abrir a lista"}
          <ChevronRight className="size-4" />
        </Link>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Calendário do mês, com a agenda do dia escolhido

function Calendario({ eventos, hojeIso, mesPedido, diaPedido }: { eventos: Evento[]; hojeIso: string; mesPedido: string | string[] | undefined; diaPedido: string | string[] | undefined }) {
  const mesTexto = typeof mesPedido === "string" && /^\d{4}-\d{2}$/.test(mesPedido) ? mesPedido : hojeIso.slice(0, 7);
  const [ano, mes] = mesTexto.split("-").map(Number) as [number, number];
  const primeiro = new Date(Date.UTC(ano, mes - 1, 1));
  const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const diaTexto = typeof diaPedido === "string" && lerDiaCalendario(diaPedido) && diaPedido.startsWith(mesTexto) ? diaPedido : hojeIso.startsWith(mesTexto) ? hojeIso : `${mesTexto}-01`;
  const anterior = new Date(Date.UTC(ano, mes - 2, 1)).toISOString().slice(0, 7);
  const proximo = new Date(Date.UTC(ano, mes, 1)).toISOString().slice(0, 7);
  const link = (m: string, d?: string) => `/?aba=calendario&mes=${m}${d ? `&dia=${d}` : ""}`;

  const porDia = new Map<string, Evento[]>();
  for (const e of eventos) if (e.data.startsWith(mesTexto)) porDia.set(e.data, [...(porDia.get(e.data) ?? []), e]);
  const atrasadasAntes = eventos.filter((e) => e.vence && e.data < `${mesTexto}-01` && e.data < hojeIso).length;

  // Grade de semanas começando no domingo.
  const inicioGrade = primeiro.getUTCDay();
  const celulas: Array<string | null> = [
    ...Array.from({ length: inicioGrade }, () => null),
    ...Array.from({ length: ultimoDia }, (_, i) => `${mesTexto}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (celulas.length % 7) celulas.push(null);

  const doDia = (porDia.get(diaTexto) ?? []).sort((a, b) => ORDEM_TEMAS.indexOf(a.tema) - ORDEM_TEMAS.indexOf(b.tema));
  const hojeEmDia = diaTexto === hojeIso ? eventos.filter((e) => e.vence && e.data < hojeIso) : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" asChild>
            <Link href={link(anterior)} aria-label="Mês anterior">
              <ChevronLeft />
            </Link>
          </Button>
          <h2 className="min-w-44 text-center text-lg font-semibold" data-mes={mesTexto}>
            {MESES[mes - 1]} de {ano}
          </h2>
          <Button variant="outline" size="icon" asChild>
            <Link href={link(proximo)} aria-label="Próximo mês">
              <ChevronRight />
            </Link>
          </Button>
        </div>
        {!hojeIso.startsWith(mesTexto) && (
          <Button variant="ghost" asChild>
            <Link href="/?aba=calendario">Hoje</Link>
          </Button>
        )}
      </div>
      {atrasadasAntes > 0 && (
        <p className="text-sm text-status-atrasada">
          {atrasadasAntes} {atrasadasAntes === 1 ? "demanda atrasada" : "demandas atrasadas"} de meses anteriores — aparecem no dia de hoje.
        </p>
      )}

      <div className="rounded-xl border bg-card shadow-xs p-2" role="grid" aria-label={`${MESES[mes - 1]} de ${ano}`}>
        <div className="grid grid-cols-7 text-center text-xs text-muted-foreground" role="row">
          {SEMANA.map((s) => (
            <div key={s} role="columnheader" className="py-1">
              {s}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {celulas.map((d, i) => {
            if (!d) return <div key={`v${i}`} className="min-h-16 sm:min-h-24" />;
            const lista = porDia.get(d) ?? [];
            const atrasados = lista.filter((e) => !e.feito && e.vence && d < hojeIso).length;
            const selecionado = d === diaTexto;
            return (
              <Link
                key={d}
                href={link(mesTexto, d)}
                role="gridcell"
                aria-selected={selecionado}
                aria-label={`${br(d)}: ${lista.length} ${lista.length === 1 ? "demanda" : "demandas"}`}
                data-dia={d}
                className={`flex min-h-16 flex-col gap-1 rounded-lg border p-1 text-left transition-colors hover:bg-accent sm:min-h-24 sm:p-1.5 ${selecionado ? "border-primary bg-primary/10" : "border-transparent"} ${d === hojeIso ? "ring-1 ring-status-semana7" : ""}`}
              >
                <span className={`text-xs tabular-nums ${d === hojeIso ? "font-semibold text-status-semana7" : "text-muted-foreground"}`}>{Number(d.slice(8))}</span>
                {lista.length > 0 && (
                  <>
                    {/* Celular: só a contagem. Computador: até 2 demandas. */}
                    <span className={`text-xs font-medium tabular-nums sm:hidden ${atrasados ? "text-status-atrasada" : "text-primary"}`}>{lista.length}</span>
                    <span className="hidden flex-col gap-0.5 sm:flex">
                      {lista.slice(0, 2).map((e) => (
                        <span key={e.chave} className={`truncate rounded px-1 text-[11px] ${e.feito ? "bg-status-entregue/15 text-status-entregue" : e.vence && d < hojeIso ? "bg-status-atrasada/15 text-status-atrasada" : "bg-secondary text-foreground"}`}>
                          {e.tipo}: {e.nome}
                        </span>
                      ))}
                      {lista.length > 2 && <span className="text-[11px] text-muted-foreground">+{lista.length - 2}</span>}
                    </span>
                  </>
                )}
              </Link>
            );
          })}
        </div>
      </div>

      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span><span className="mr-1 inline-block size-2 rounded-full bg-status-atrasada" />Atrasado, ainda a fazer</span>
        <span><span className="mr-1 inline-block size-2 rounded-full bg-muted-foreground" />Previsto</span>
        <span><span className="mr-1 inline-block size-2 rounded-full bg-status-entregue" />Feito (troca entregue, parcela paga)</span>
      </p>

      <section aria-labelledby="agenda-dia" className="rounded-xl border bg-card shadow-xs p-4" data-agenda={diaTexto}>
        <h2 id="agenda-dia" className="mb-3 font-semibold">
          {diaTexto === hojeIso ? "Hoje" : "Agenda"} · {br(diaTexto)}
          <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">
            ({doDia.length + hojeEmDia.length} {doDia.length + hojeEmDia.length === 1 ? "demanda" : "demandas"})
          </span>
        </h2>
        {doDia.length + hojeEmDia.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma demanda neste dia.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {hojeEmDia.length > 0 && (
              <div>
                <h3 className="mb-1 text-xs font-semibold text-status-atrasada">Atrasadas, ainda a fazer</h3>
                <ul className="flex flex-col divide-y rounded-lg border">
                  {hojeEmDia.map((e) => (
                    <LinhaEvento key={e.chave} e={e} hojeIso={hojeIso} comTema />
                  ))}
                </ul>
              </div>
            )}
            {ORDEM_TEMAS.filter((t) => doDia.some((e) => e.tema === t)).map((t) => (
              <div key={t}>
                <h3 className="mb-1 text-xs font-semibold text-muted-foreground">{ROTULO_TEMA[t]}</h3>
                <ul className="flex flex-col divide-y rounded-lg border">
                  {doDia
                    .filter((e) => e.tema === t)
                    .map((e) => (
                      <LinhaEvento key={e.chave} e={e} hojeIso={hojeIso} />
                    ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
