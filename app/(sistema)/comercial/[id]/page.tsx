import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, MessageCircle } from "lucide-react";
import { AvisoCancelado } from "@/components/cadastro/ficha-cadastro";
import { PontoSituacao, type CorSituacao } from "@/components/estrutura/linha-do-tempo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { pode } from "@/lib/auth/permissoes";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarDataHora, formatarDiaCalendario, formatarMoeda, hojeEmSaoPaulo } from "@/lib/formatacao";
import { nomePais } from "@/lib/paises";
import { diasCorridosEntre } from "@/lib/regras/dias-uteis";
import { proximoFollowUp } from "@/lib/regras/follow-up";
import { linkWhatsapp } from "@/lib/regras/whatsapp";
import { lerRetorno, rotuloRetorno } from "@/lib/retorno";
import { AcoesLead } from "../acoes-lead";
import { montarLead, ROTULO_TEMPERATURA } from "../situacao";

export const metadata: Metadata = { title: "Lead — Método ZM" };

const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;
const iso = (d: Date) => d.toISOString().slice(0, 10);

// Ficha do lead (RN-13 a RN-20), reorganizada em 11/12/2026: próximo passo,
// etapas do follow-up (previsto × feito) e linha do tempo à esquerda; dados
// do lead e da call à direita. WhatsApp no topo.
export default async function FichaLead({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ voltar?: string | string[] }> }) {
  const usuario = await exigirPermissao("gerir_comercial");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const lead = await db.lead.findUnique({
    where: { id },
    include: {
      origem: { select: { nome: true } },
      motivo_nao_fechamento: { select: { nome: true } },
      aluna: { select: { id: true, nome: true } },
      contrato: { select: { id: true, plano_nome: true } },
      call_plano: { select: { nome: true } },
      objecoes: { where: { cancelado_em: null }, orderBy: { objecao: { ordem: "asc" } }, select: { objecao: { select: { id: true, nome: true } } } },
      interacoes: { where: { cancelado_em: null }, orderBy: [{ data: "asc" }, { id: "asc" }], include: { criador: { select: { nome: true } } } },
    },
  });
  if (!lead) notFound();
  const hoje = hojeEmSaoPaulo();
  const v = montarLead(lead, hoje);
  const cancelado = lead.cancelado_em !== null;
  const [alunas, motivos, planos, objecoes] = await Promise.all([
    db.aluna.findMany({ where: { cancelado_em: null }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
    db.motivoNaoFechamento.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { ordem: "asc" }, select: { id: true, nome: true, exige_justificativa: true } }),
    db.plano.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { nome: "asc" }, select: { id: true, nome: true, valor_padrao: true } }),
    db.objecao.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { ordem: "asc" }, select: { id: true, nome: true } }),
  ]);
  const retorno = lerRetorno((await searchParams).voltar) ?? "/comercial";
  const semMoeda = (t: string) => t.replace(/^R\$\s?/, "");

  // Follow-up: contatos feitos desde o início, com o previsto de cada um.
  const noFollowup = v.etapa === "follow_up";
  const inicioFollowup = lead.followup_inicio;
  const contatosFollowup = inicioFollowup ? lead.interacoes.filter((i) => i.data >= inicioFollowup) : [];
  let sugerido: string | null = null;
  if (noFollowup) {
    const inicio = lead.estado === "follow_up" && inicioFollowup ? inicioFollowup : hoje;
    sugerido = iso(proximoFollowUp(inicio, (lead.estado === "follow_up" ? contatosFollowup.length : 0) + 1, hoje));
  }

  const props = {
    leadId: id,
    nome: lead.nome,
    etapa: v.etapa,
    cancelado,
    alunaVinculada: lead.aluna,
    alunas,
    motivos,
    motivoAtual: lead.motivo_nao_fechamento_id,
    planos: planos.map((p) => ({ id: p.id, nome: p.nome, valor: semMoeda(formatarMoeda(p.valor_padrao)) })),
    objecoes,
    call: {
      data: lead.call_realizada_em ? iso(lead.call_realizada_em) : null,
      plano_id: lead.call_plano_id ? String(lead.call_plano_id) : "",
      valor: lead.call_valor_oferecido ? semMoeda(formatarMoeda(lead.call_valor_oferecido)) : "",
      temperatura: lead.call_temperatura ?? "",
      objecoes: lead.objecoes.map((o) => String(o.objecao.id)),
      anotacoes: lead.call_anotacoes ?? "",
    },
    proximoSugerido: sugerido,
    podeCadastrarAluna: pode(usuario.perfil, "gerir_alunas"),
  };

  // O que fazer agora, em uma frase.
  const passo: Record<typeof v.etapa, string> = {
    novo: "Agende a call ou, se o lead decidiu direto pelo WhatsApp, registre o resultado.",
    call_agendada: `Call marcada para ${lead.call_agendada_para ? formatarDataHora(lead.call_agendada_para) : "—"}. Depois dela, registre a call.`,
    call_realizada: "Call feita: registre o resultado — Ganho ou Não fechou.",
    follow_up:
      v.prazo?.prazo === "atrasado"
        ? `Contato de follow-up atrasado ${dias(v.prazo.dias)} (previsto para ${v.proximo}).`
        : v.prazo?.prazo === "hoje"
          ? "Contato de follow-up para hoje."
          : `Próximo contato de follow-up em ${v.proximo}.`,
    fechou: `Ganho em ${v.desfecho}. O lead virou contrato e segue no onboarding.`,
    nao_fechou: `Perdido em ${v.desfecho}. Se o lead voltar a conversar, ele pode voltar ao follow-up.`,
  };

  // Linha do tempo: tudo o que aconteceu, em ordem.
  type Evento = { data: string; ordem: number; titulo: string; detalhe?: string; cor: CorSituacao };
  const eventos: Evento[] = [{ data: iso(lead.data_entrada), ordem: 0, titulo: "Entrou no funil", detalhe: v.origem, cor: "neutro" }];
  if (lead.call_agendada_para && !lead.call_realizada_em) eventos.push({ data: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(lead.call_agendada_para), ordem: 1, titulo: "Call agendada", detalhe: formatarDataHora(lead.call_agendada_para), cor: "atencao" });
  if (lead.call_realizada_em)
    eventos.push({
      data: iso(lead.call_realizada_em),
      ordem: 2,
      titulo: "Call realizada",
      detalhe: [lead.call_plano?.nome, lead.call_temperatura ? ROTULO_TEMPERATURA[lead.call_temperatura] : null].filter(Boolean).join(" · ") || undefined,
      cor: "neutro",
    });
  if (inicioFollowup) eventos.push({ data: iso(inicioFollowup), ordem: 3, titulo: "Entrou no follow-up", detalhe: lead.motivo_nao_fechamento?.nome, cor: "neutro" });
  for (const i of lead.interacoes) eventos.push({ data: iso(i.data), ordem: 4, titulo: "Contato", detalhe: i.descricao, cor: "neutro" });
  if (lead.estado === "fechou" && lead.desfecho_em) eventos.push({ data: iso(lead.desfecho_em), ordem: 5, titulo: "Ganho", detalhe: lead.contrato?.plano_nome, cor: "positivo" });
  if (lead.estado === "nao_fechou" && lead.desfecho_em) eventos.push({ data: iso(lead.desfecho_em), ordem: 5, titulo: "Perdido", detalhe: motivoTexto(lead), cor: "inativo" });
  eventos.sort((a, b) => a.data.localeCompare(b.data) || a.ordem - b.ordem);

  return (
    <div className="flex flex-col gap-6 max-md:pb-20">
      <div className="flex flex-col gap-3">
        <Button variant="ghost" asChild className="w-fit px-2">
          <Link href={retorno}>
            <ChevronLeft /> {rotuloRetorno(retorno)}
          </Link>
        </Button>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="mb-1.5 text-xs font-semibold tracking-wider text-primary uppercase">Lead</p>
            <h1 className="text-2xl font-semibold tracking-tight break-words">{lead.nome}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              {cancelado ? <Badge variant="inativo">Registro cancelado</Badge> : <PontoSituacao cor={v.cor}>{v.rotulo}</PontoSituacao>}
              <span className="text-sm text-muted-foreground" id="detalhe-lead">
                {v.detalhe}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button variant="outline" asChild>
              <a href={linkWhatsapp(lead.whatsapp)} target="_blank" rel="noreferrer" data-whatsapp>
                <MessageCircle /> WhatsApp
              </a>
            </Button>
            <AcoesLead parte="menu" {...props} />
          </div>
        </div>
      </div>

      {cancelado && <AvisoCancelado quando={formatarDataHora(lead.cancelado_em!)} justificativa={lead.cancelamento_justificativa} />}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          {!cancelado && (
            <Cartao titulo="Próximo passo" id="proximo-passo">
              <p className="mb-3 text-sm">{passo[v.etapa]}</p>
              {lead.estado === "fechou" && lead.contrato ? (
                <Button variant="outline" asChild>
                  <Link href={`/contratos/${lead.contrato.id}`}>Abrir o contrato</Link>
                </Button>
              ) : (
                <AcoesLead parte="passo" {...props} />
              )}
            </Cartao>
          )}

          {(noFollowup || contatosFollowup.length > 0) && (
            <Cartao
              titulo="Follow-up"
              id="follow-up"
              nota={
                noFollowup && v.followupAutomatico
                  ? `Entrou por falta de contato (${dias(v.diasSemContato)}). A cadência começa no primeiro contato registrado.`
                  : `Desde ${inicioFollowup ? formatarDiaCalendario(inicioFollowup) : "—"} · motivo: ${motivoTexto(lead)} · contatos em 3, 7, 15 e 30 dias e, depois, a cada 30.`
              }
            >
              <ol className="flex flex-col divide-y rounded-lg border text-sm" data-etapas-follow-up>
                {contatosFollowup.map((c, k) => {
                  const atraso = c.previsto_para ? diasCorridosEntre(c.previsto_para, c.data) : null;
                  return (
                    <li key={c.id} className="grid gap-1 px-3 py-2.5 sm:grid-cols-[3rem_1fr]" data-etapa="feita">
                      <span className="font-medium text-muted-foreground">{k + 1}º</span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <PontoSituacao cor="positivo">Feito em {formatarDiaCalendario(c.data)}</PontoSituacao>
                          <span className="text-xs text-muted-foreground">
                            {c.previsto_para
                              ? `previsto ${formatarDiaCalendario(c.previsto_para)}${atraso! > 0 ? ` · ${dias(atraso!)} depois` : atraso! < 0 ? ` · ${dias(-atraso!)} antes` : " · no dia"}`
                              : "sem data prevista"}
                          </span>
                        </div>
                        <p className="mt-0.5 whitespace-pre-wrap text-muted-foreground">{c.descricao}</p>
                      </div>
                    </li>
                  );
                })}
                {noFollowup && (
                  <li className="grid gap-1 px-3 py-2.5 sm:grid-cols-[3rem_1fr]" data-etapa="pendente">
                    <span className="font-medium text-muted-foreground">{(lead.estado === "follow_up" ? contatosFollowup.length : 0) + 1}º</span>
                    <PontoSituacao cor={v.cor}>
                      Previsto para {v.proximo}
                      {v.prazo?.prazo === "atrasado" ? ` · atrasado ${dias(v.prazo.dias)}` : v.prazo?.prazo === "hoje" ? " · hoje" : " · pendente"}
                    </PontoSituacao>
                  </li>
                )}
              </ol>
            </Cartao>
          )}

          <Cartao titulo="Linha do tempo" id="linha-do-tempo">
            <ol className="relative ml-1 flex flex-col gap-3 border-l pl-5 text-sm" data-linha-do-tempo>
              {eventos.map((e, k) => (
                <li key={k} className="relative">
                  <span aria-hidden className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border-2 border-card bg-border ring-1 ring-border" />
                  <p>
                    <span className="tabular-nums text-muted-foreground">{formatarDiaCalendario(new Date(`${e.data}T00:00:00Z`))}</span> ·{" "}
                    <PontoSituacao cor={e.cor}>{e.titulo}</PontoSituacao>
                  </p>
                  {e.detalhe && <p className="line-clamp-3 whitespace-pre-wrap text-muted-foreground">{e.detalhe}</p>}
                </li>
              ))}
            </ol>
          </Cartao>
        </div>

        <div className="flex flex-col gap-4">
          <Cartao titulo="Dados do lead" id="dados-lead">
            <dl className="grid gap-3 text-sm">
              <Dado rotulo="WhatsApp">
                <a href={linkWhatsapp(lead.whatsapp)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                  <MessageCircle className="size-4" aria-hidden /> {v.whatsapp}
                </a>
              </Dado>
              <Dado rotulo="E-mail">{lead.email ?? "—"}</Dado>
              <div className="grid grid-cols-2 gap-3">
                <Dado rotulo="Origem">{v.origem}</Dado>
                <Dado rotulo="País">{lead.pais ? nomePais(lead.pais) : "—"}</Dado>
              </div>
              <Dado rotulo="Entrada">{v.entrada}</Dado>
              {lead.aluna && (
                <Dado rotulo={lead.estado === "fechou" ? "Aluno" : "Cadastro anterior"}>
                  <Link href={`/alunas/${lead.aluna.id}`} className="text-primary hover:underline">
                    {lead.aluna.nome}
                  </Link>
                </Dado>
              )}
              {lead.contrato && (
                <Dado rotulo="Contrato gerado">
                  <Link href={`/contratos/${lead.contrato.id}`} className="text-primary hover:underline">
                    {lead.contrato.plano_nome}
                  </Link>
                </Dado>
              )}
              {lead.estado === "nao_fechou" && <Dado rotulo="Motivo da perda">{motivoTexto(lead)}</Dado>}
            </dl>
            {lead.observacoes && <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm whitespace-pre-wrap">{lead.observacoes}</p>}
          </Cartao>

          <Cartao titulo="Call" id="dados-call">
            {lead.call_realizada_em ? (
              <div data-call>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <Dado rotulo="Realizada em">{formatarDiaCalendario(lead.call_realizada_em)}</Dado>
                  <Dado rotulo="Temperatura">{lead.call_temperatura ? ROTULO_TEMPERATURA[lead.call_temperatura] : "—"}</Dado>
                  <Dado rotulo="Plano oferecido">{lead.call_plano?.nome ?? "—"}</Dado>
                  <Dado rotulo="Valor oferecido">{lead.call_valor_oferecido ? formatarMoeda(lead.call_valor_oferecido) : "—"}</Dado>
                  <div className="col-span-2">
                    <Dado rotulo="Objeções">{lead.objecoes.length ? lead.objecoes.map((o) => o.objecao.nome).join(" · ") : "—"}</Dado>
                  </div>
                </dl>
                {lead.call_anotacoes && <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm whitespace-pre-wrap">{lead.call_anotacoes}</p>}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {lead.call_agendada_para ? `Agendada para ${formatarDataHora(lead.call_agendada_para)}.` : "Nenhuma call ainda. A call é opcional."}
              </p>
            )}
          </Cartao>
        </div>
      </div>
    </div>
  );
}

function motivoTexto(l: { motivo_nao_fechamento: { nome: string } | null; motivo_nao_fechamento_detalhe: string | null }) {
  return `${l.motivo_nao_fechamento?.nome ?? "—"}${l.motivo_nao_fechamento_detalhe ? ` — ${l.motivo_nao_fechamento_detalhe}` : ""}`;
}

function Cartao({ titulo, id, nota, children }: { titulo: string; id: string; nota?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-xl border bg-card p-4 shadow-xs" data-secao={id}>
      <h2 id={id} className="text-sm font-semibold">
        {titulo}
      </h2>
      {nota && <p className="mt-0.5 text-xs text-muted-foreground">{nota}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Dado({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}
