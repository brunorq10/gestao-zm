import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Decimal from "decimal.js";
import { ChevronLeft, ChevronRight, Dumbbell, FileText, Mail, MessageCircle, Plus } from "lucide-react";
import { AvisoCancelado } from "@/components/cadastro/ficha-cadastro";
import { AbasTela } from "@/components/estrutura/abas-tela";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { PontoSituacao, type CorSituacao } from "@/components/estrutura/linha-do-tempo";
import { MaisAcoes } from "@/components/estrutura/mais-acoes";
import { Button } from "@/components/ui/button";
import { pode } from "@/lib/auth/permissoes";
import { exigirUsuario } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarDataHora, formatarDiaCalendario, formatarMoeda, hojeEmSaoPaulo } from "@/lib/formatacao";
import { hrefCom, type ParametrosBusca } from "@/lib/listagem";
import { nomePais } from "@/lib/paises";
import { formatarCpf } from "@/lib/regras/cpf";
import { calcularIdade } from "@/lib/regras/dia-calendario";
import { situacaoVigencia } from "@/lib/regras/vigencia";
import { formatarWhatsapp, linkWhatsapp } from "@/lib/regras/whatsapp";
import { HistoricoTreinos } from "../../contratos/[id]/historico-treinos";
import { INCLUSAO_PARCELA, montarParcela } from "../../financeiro/situacao";
import { pendenciasDaAluna } from "../../trocas/pendencias";
import { montarFases } from "../../trocas/situacao";
import { COR_ESTADO, ROTULO_ESTADO, rotuloSexo } from "../tipos";
import { AcoesFichaAluna } from "./acoes-ficha";

export const metadata: Metadata = { title: "Ficha do aluno — Método ZM" };

const ABAS = [
  { chave: "treinos", rotulo: "Histórico de treinos" },
  { chave: "financeiro", rotulo: "Histórico financeiro" },
  { chave: "contratos", rotulo: "Contratos" },
] as const;
type Aba = (typeof ABAS)[number]["chave"];

const COR_PARCELA: Record<string, CorSituacao> = { positivo: "positivo", critico: "critico", atencao: "atencao", neutro: "neutro" };

// Ficha do aluno — reestruturada em 04/12/2026 (pedido do usuário):
// 1) visão geral do cadastro e o financeiro de todos os contratos;
// 2) plano vigente; 3) abas com histórico de treinos (prevista × realizada,
// por contrato), histórico financeiro (todas as parcelas) e contratos.
// Definições dos números: CLAUDE.md ("Definições únicas dos números").
export default async function FichaAluna({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<ParametrosBusca> }) {
  const usuario = await exigirUsuario();
  const podeEditar = pode(usuario.perfil, "gerir_alunas");
  const podeVenderPerfil = pode(usuario.perfil, "registrar_venda");
  const podeFases = pode(usuario.perfil, "gerir_fases");

  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const sp = await searchParams;
  const abaPedida = Array.isArray(sp.aba) ? sp.aba[0] : sp.aba;
  const aba: Aba = ABAS.some((a) => a.chave === abaPedida) ? (abaPedida as Aba) : "treinos";

  const aluna = await db.aluna.findUnique({
    where: { id },
    include: {
      contratos: {
        orderBy: [{ data_fechamento: "desc" }, { id: "desc" }],
        include: {
          onboarding: true,
          fases: { where: { cancelado_em: null } },
          previsao_original: { where: { cancelado_em: null }, select: { numero: true, inicio_previsto: true } },
          pausas: { where: { retorno: null, cancelado_em: null }, select: { inicio: true, previsao_retorno: true } },
          parcelas: { where: { cancelado_em: null }, orderBy: [{ vencimento: "asc" }, { id: "asc" }], include: INCLUSAO_PARCELA },
          condicoes_pagamento: { where: { cancelado_em: null }, orderBy: { ordem: "asc" }, include: { forma_pagamento: { select: { nome: true } } } },
        },
      },
    },
  });
  if (!aluna) notFound();

  const hoje = hojeEmSaoPaulo();
  const cancelada = aluna.cancelado_em !== null;
  const podeVender = podeVenderPerfil && !cancelada;
  const idade = calcularIdade(aluna.data_nascimento, hoje);
  const local = aluna.pais === "BR" ? `${aluna.cidade}/${aluna.estado}` : `${aluna.cidade}, ${aluna.estado} — ${nomePais(aluna.pais)}`;
  const dadosAcoes = { id: aluna.id, nome: aluna.nome, cancelada };

  // Contratos válidos (cancelado como registro fica só na aba Contratos).
  const validos = aluna.contratos.filter((c) => !c.cancelado_em);
  const atual = validos[0] ?? null;
  const fasesDe = (c: (typeof validos)[number]) =>
    c.data_primeiro_treino && c.fases.length > 0
      ? montarFases(
          {
            ...c,
            data_primeiro_treino: c.data_primeiro_treino,
            pausaAberta: c.pausas[0]?.inicio ?? null,
            fases: c.fases.map((f) => ({ ...f, ajustes: [], avaliacoes: [] })),
          },
          hoje,
        )
      : null;
  const fasesAtual = atual ? fasesDe(atual) : null;
  const fase = fasesAtual?.fases[0] ?? null;
  const vig = atual?.data_primeiro_treino ? situacaoVigencia(atual.data_primeiro_treino, atual.duracao_meses, atual.pausas[0]?.inicio ?? hoje, atual.dias_pausados + atual.dias_prorrogados) : null;

  // Financeiro de todos os contratos válidos.
  const parcelas = validos.flatMap((c) => c.parcelas.map((p) => ({ visao: montarParcela(p, hoje), valor: new Decimal(p.valor.toFixed(2)), contratoAtual: c.id === atual?.id })));
  parcelas.sort((a, b) => a.visao.vencimentoIso.localeCompare(b.visao.vencimentoIso));
  const totalVendido = validos.reduce((t, c) => t.plus(c.valor_vendido.toFixed(2)), new Decimal(0));
  const devido = parcelas.reduce((t, p) => t.plus(p.valor), new Decimal(0));
  const falta = parcelas.reduce((t, p) => t.plus(p.visao.saldoValor), new Decimal(0));
  const pago = devido.minus(falta);
  const vencidas = parcelas.filter((p) => p.visao.estado === "vencida");
  const vencido = vencidas.reduce((t, p) => t.plus(p.visao.saldoValor), new Decimal(0));
  const encargos = validos
    .flatMap((c) => c.parcelas.flatMap((p) => p.recebimentos))
    .reduce((t, r) => (r.tipo === "baixa" ? t.plus(r.valor_encargos.toFixed(2)) : t.minus(r.valor_encargos.toFixed(2))), new Decimal(0));
  const maiorAtraso = Math.max(0, ...vencidas.map((p) => p.visao.diasAtraso));

  const pendencias = atual && fase ? pendenciasDaAluna({ estado: atual.estado, onboarding: atual.onboarding, parcelas: atual.parcelas, pausa: atual.pausas[0] ?? null }, fase, hoje) : [];
  const desde = validos.length ? validos[validos.length - 1]!.data_fechamento : null;
  const linkAba = (chave: Aba) => hrefCom(`/alunas/${aluna.id}`, {}, { aba: chave === "treinos" ? undefined : chave });

  return (
    <div className="flex flex-col gap-5">
      <Button variant="ghost" asChild className="w-fit px-2">
        <Link href="/alunas">
          <ChevronLeft /> Alunos
        </Link>
      </Button>

      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-semibold tracking-wider text-primary uppercase">Aluno</p>
          <h1 className="text-2xl font-semibold tracking-tight break-words">{aluna.nome}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {cancelada ? (
              <PontoSituacao cor="inativo">Cadastro cancelado</PontoSituacao>
            ) : atual ? (
              <PontoSituacao cor={COR_ESTADO[atual.estado]}>{ROTULO_ESTADO[atual.estado]}</PontoSituacao>
            ) : (
              <PontoSituacao cor="vazio">Sem contrato</PontoSituacao>
            )}
            <span className="text-muted-foreground">
              {local} · {idade} {idade === 1 ? "ano" : "anos"}
            </span>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-row sm:items-start">
          {podeVender && (
            <Button variant="outline" asChild>
              <Link href={`/alunas/${aluna.id}/contratos/novo`}>
                <Plus /> Registrar venda
              </Link>
            </Button>
          )}
          <AcoesFichaAluna aluna={dadosAcoes} podeEditar={podeEditar} posicao="topo" />
          {podeEditar && (
            <MaisAcoes>
              <AcoesFichaAluna aluna={dadosAcoes} podeEditar={podeEditar} posicao="menu" />
            </MaisAcoes>
          )}
        </div>
      </div>

      {cancelada && <AvisoCancelado quando={formatarDataHora(aluna.cancelado_em!)} justificativa={aluna.cancelamento_justificativa} />}

      {/* 1. Visão geral: cadastro + financeiro de todos os contratos */}
      <section aria-labelledby="visao-geral" className="grid gap-4 xl:grid-cols-5">
        <h2 id="visao-geral" className="sr-only">
          Visão geral
        </h2>
        <div className="rounded-xl border bg-card p-4 shadow-xs xl:col-span-3" data-cadastro>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Cadastro</h3>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="min-h-11" asChild>
                <a href={linkWhatsapp(aluna.whatsapp)} target="_blank" rel="noopener noreferrer">
                  <MessageCircle /> WhatsApp
                </a>
              </Button>
              <Button variant="outline" size="sm" className="min-h-11" asChild>
                <a href={`mailto:${aluna.email}`}>
                  <Mail /> E-mail
                </a>
              </Button>
            </div>
          </div>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <Dado rotulo="CPF" valor={<span className="tabular-nums">{formatarCpf(aluna.cpf)}</span>} />
            <Dado rotulo="Nascimento" valor={<span className="tabular-nums">{`${formatarDiaCalendario(aluna.data_nascimento)} (${idade} ${idade === 1 ? "ano" : "anos"})`}</span>} />
            <Dado rotulo="Sexo" valor={aluna.sexo ? rotuloSexo(aluna.sexo) : <span className="text-texto-terciario">Não informado</span>} />
            <Dado rotulo="Cidade" valor={local} />
            <Dado rotulo="E-mail" valor={<span className="break-all">{aluna.email}</span>} />
            <Dado rotulo="WhatsApp" valor={<span className="tabular-nums">{formatarWhatsapp(aluna.whatsapp)}</span>} />
            <Dado rotulo="Aluno desde" valor={desde ? <span className="tabular-nums">{formatarDiaCalendario(desde)}</span> : "—"} />
            <Dado
              rotulo="Contratos"
              valor={(() => {
                const r = validos.filter((c) => c.contrato_anterior_id !== null).length;
                return `${validos.length}${r ? ` (${r} ${r === 1 ? "renovação" : "renovações"})` : ""}`;
              })()}
            />
          </dl>
        </div>
        <div className="grid grid-cols-2 gap-3 xl:col-span-2" data-financeiro-resumo>
          <Numero titulo="Total vendido" valor={formatarMoeda(totalVendido)} />
          <Numero titulo="Total pago" valor={formatarMoeda(pago)} cor="text-status-entregue" nota={encargos.isZero() ? undefined : `+ ${formatarMoeda(encargos)} de multa e juros`} />
          <Numero titulo="Falta pagar" valor={formatarMoeda(falta)} />
          <Numero
            titulo="Vencido"
            valor={formatarMoeda(vencido)}
            cor={vencido.isZero() ? "" : "text-status-atrasada"}
            nota={vencido.isZero() ? undefined : `${vencidas.length} ${vencidas.length === 1 ? "parcela" : "parcelas"} · há até ${maiorAtraso} ${maiorAtraso === 1 ? "dia" : "dias"}`}
          />
        </div>
      </section>

      {/* 2. Plano vigente */}
      {atual ? (
        <section aria-labelledby="plano-vigente" className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs" data-plano-vigente>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold tracking-wider text-primary uppercase">Plano vigente</p>
              <h2 id="plano-vigente" className="text-lg font-semibold">
                {atual.plano_nome}
              </h2>
              <p className="text-sm text-muted-foreground tabular-nums">
                Fechado em {formatarDiaCalendario(atual.data_fechamento)} · {formatarMoeda(atual.valor_vendido)} ·{" "}
                {atual.condicoes_pagamento.map((p) => `${p.forma_pagamento.nome}${p.quantidade_parcelas > 1 ? ` ${p.quantidade_parcelas}x` : ""}`).join(" + ")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {podeFases && fase && (
                <Button variant="outline" asChild>
                  <Link href={`/trocas/${atual.id}?voltar=/alunas/${aluna.id}`}>
                    <Dumbbell /> Trocas
                  </Link>
                </Button>
              )}
              <Button asChild>
                <Link href={`/contratos/${atual.id}?voltar=/alunas/${aluna.id}`}>
                  <FileText /> Abrir contrato
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Vigência</p>
              {vig ? (
                <>
                  <p className="text-sm font-medium">
                    Mês {vig.mesAtual} de {vig.duracaoMeses}
                  </p>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${vig.percentual}% da vigência decorrida`}>
                    <div className={`h-full rounded-full ${vig.janela === "encerrada" ? "bg-status-atrasada" : vig.janela === "ate_30" ? "bg-status-semana7" : "bg-primary"}`} style={{ width: `${vig.percentual}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                    {formatarDiaCalendario(atual.data_primeiro_treino!)} a {formatarDiaCalendario(vig.fim)}
                    {vig.janela === "encerrada" ? " · encerrada" : ` · faltam ${vig.diasRestantes} ${vig.diasRestantes === 1 ? "dia" : "dias"}`}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Começa na entrega do treino inicial.</p>
              )}
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Treino</p>
              {fase && fasesAtual ? (
                <>
                  <p className="text-sm font-medium">
                    Fase {fase.numero} de {fasesAtual.fasesPrevistas}
                  </p>
                  <p className="mt-1 text-sm" title={fase.resumo}>
                    <PontoSituacao cor={fase.cor}>{fase.rotulo}</PontoSituacao>
                  </p>
                  {!fase.ultima && <p className="mt-1 text-xs text-muted-foreground tabular-nums">Próxima troca em {fase.trocaPrevista}</p>}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">{atual.estado === "em_onboarding" ? "Em onboarding: aguardando o treino inicial." : "Sem fases."}</p>
              )}
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Financeiro deste contrato</p>
              {(() => {
                const doAtual = parcelas.filter((p) => p.contratoAtual);
                const deve = doAtual.reduce((t, p) => t.plus(p.valor), new Decimal(0));
                const resta = doAtual.reduce((t, p) => t.plus(p.visao.saldoValor), new Decimal(0));
                const venc = doAtual.filter((p) => p.visao.estado === "vencida").reduce((t, p) => t.plus(p.visao.saldoValor), new Decimal(0));
                const quitadas = doAtual.filter((p) => p.visao.estado === "paga").length;
                return (
                  <>
                    <p className="text-sm font-medium">
                      {quitadas} de {doAtual.length} {doAtual.length === 1 ? "parcela paga" : "parcelas pagas"}
                    </p>
                    <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 text-xs tabular-nums">
                      <dt className="text-muted-foreground">Pago</dt>
                      <dd className="text-right">{formatarMoeda(deve.minus(resta))}</dd>
                      <dt className="text-muted-foreground">Falta</dt>
                      <dd className="text-right">{formatarMoeda(resta)}</dd>
                      {!venc.isZero() && (
                        <>
                          <dt className="text-status-atrasada">Vencido</dt>
                          <dd className="text-right font-medium text-status-atrasada">{formatarMoeda(venc)}</dd>
                        </>
                      )}
                    </dl>
                  </>
                );
              })()}
            </div>
          </div>

          {fase &&
            (pendencias.length === 0 ? (
              <p className="text-sm text-texto-terciario">Sem pendência.</p>
            ) : (
              <div>
                <p className="mb-1.5 text-xs font-medium tracking-wide text-texto-terciario uppercase">Pendências ({pendencias.length})</p>
                <ul className="flex flex-col divide-y rounded-lg border text-sm" data-pendencias-aluno>
                  {pendencias.map((p, i) => (
                    <li key={i} className="px-3 py-2">
                      {p.texto}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </section>
      ) : (
        !cancelada && (
          <EstadoVazio titulo="Nenhum plano vigente" descricao="Cada venda gera um contrato. Registre a venda com o plano e a condição de pagamento.">
            {podeVender && (
              <Button asChild>
                <Link href={`/alunas/${aluna.id}/contratos/novo`}>
                  <Plus /> Registrar primeira venda
                </Link>
              </Button>
            )}
          </EstadoVazio>
        )
      )}

      {/* 3. Históricos */}
      <div>
        <AbasTela abas={ABAS.map((a) => ({ ...a, href: linkAba(a.chave) }))} atual={aba} rotulo="Históricos do aluno" naPagina />

        {aba === "treinos" &&
          (validos.length === 0 ? (
            <EstadoVazio titulo="Sem histórico de treinos" descricao="O histórico começa quando o treino inicial do primeiro contrato é entregue." />
          ) : (
            <div className="flex flex-col gap-6" data-aba-aluno="treinos">
              {validos.map((c) => (
                <div key={c.id} className="flex flex-col gap-2">
                  <h3 className="flex flex-wrap items-center gap-x-3 text-sm font-semibold">
                    <Link href={`/contratos/${c.id}?aba=treinos&voltar=/alunas/${aluna.id}`} className="hover:underline">
                      {c.plano_nome}
                    </Link>
                    <span className="font-normal text-muted-foreground tabular-nums">fechado em {formatarDiaCalendario(c.data_fechamento)}</span>
                    <PontoSituacao cor={COR_ESTADO[c.estado]}>{ROTULO_ESTADO[c.estado]}</PontoSituacao>
                  </h3>
                  <HistoricoTreinos fases={fasesDe(c)} />
                </div>
              ))}
            </div>
          ))}

        {aba === "financeiro" &&
          (parcelas.length === 0 ? (
            <EstadoVazio titulo="Sem histórico financeiro" descricao="As parcelas nascem da condição de pagamento registrada na venda." />
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card shadow-xs" data-aba-aluno="financeiro">
              <table className="w-full min-w-[52rem] text-sm">
                <thead className="bg-muted text-left text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Vencimento</th>
                    <th className="px-4 py-2.5">Plano · parcela</th>
                    <th className="px-4 py-2.5 text-right">Valor</th>
                    <th className="px-4 py-2.5 text-right">Pago</th>
                    <th className="px-4 py-2.5">Pago em</th>
                    <th className="px-4 py-2.5 text-right">Saldo</th>
                    <th className="px-4 py-2.5">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y tabular-nums">
                  {parcelas.map(({ visao: p, valor }) => {
                    const pagoParcela = valor.minus(p.saldoValor);
                    const datas = p.recebimentos.filter((r) => r.tipo === "baixa" && !r.estornado).map((r) => r.data);
                    return (
                      <tr key={p.id} data-parcela={p.id}>
                        <td className="px-4 py-2.5">{p.vencimento}</td>
                        <td className="px-4 py-2.5">
                          <Link href={`/contratos/${p.contratoId}?voltar=/alunas/${aluna.id}`} className="hover:underline">
                            {p.plano}
                          </Link>
                          <span className="block text-xs text-muted-foreground">{p.rotulo}</span>
                        </td>
                        <td className="px-4 py-2.5 text-right">{p.valor}</td>
                        <td className={`px-4 py-2.5 text-right ${pagoParcela.isZero() ? "text-texto-terciario" : "text-status-entregue"}`}>{pagoParcela.isZero() ? "—" : formatarMoeda(pagoParcela)}</td>
                        <td className="px-4 py-2.5">{datas.length ? datas.join(", ") : <span className="text-texto-terciario">—</span>}</td>
                        <td className="px-4 py-2.5 text-right">{new Decimal(p.saldoValor).isZero() ? <span className="text-texto-terciario">—</span> : p.saldo}</td>
                        <td className="px-4 py-2.5">
                          <PontoSituacao cor={COR_PARCELA[p.cor] ?? "neutro"}>{p.situacao.split(" — ")[0]}</PontoSituacao>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-secondary font-semibold tabular-nums">
                  <tr>
                    <td className="px-4 py-2.5" colSpan={2}>
                      Total · {parcelas.length} {parcelas.length === 1 ? "parcela" : "parcelas"}
                    </td>
                    <td className="px-4 py-2.5 text-right">{formatarMoeda(devido)}</td>
                    <td className="px-4 py-2.5 text-right text-status-entregue">{formatarMoeda(pago)}</td>
                    <td />
                    <td className="px-4 py-2.5 text-right">{formatarMoeda(falta)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          ))}

        {aba === "contratos" &&
          (aluna.contratos.length === 0 ? (
            <EstadoVazio titulo="Nenhum contrato registrado" descricao={cancelada ? "Cadastro cancelado: não recebe vendas." : "Cada venda gera um contrato."} />
          ) : (
            <ul className="flex flex-col divide-y rounded-xl border bg-card shadow-xs" data-aba-aluno="contratos">
              {aluna.contratos.map((c) => (
                <li key={c.id}>
                  <Link href={`/contratos/${c.id}?voltar=/alunas/${aluna.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-accent">
                    <span className="min-w-0">
                      <span className={`block font-medium ${c.cancelado_em ? "text-muted-foreground line-through" : ""}`}>
                        {c.plano_nome}
                        {c.contrato_anterior_id !== null && <span className="ml-2 text-xs font-normal text-muted-foreground">renovação</span>}
                      </span>
                      <span className="block text-xs text-muted-foreground tabular-nums">
                        Fechado em {formatarDiaCalendario(c.data_fechamento)} · {formatarMoeda(c.valor_vendido)}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      {c.cancelado_em ? <PontoSituacao cor="inativo">Registro cancelado</PontoSituacao> : <PontoSituacao cor={COR_ESTADO[c.estado]}>{ROTULO_ESTADO[c.estado]}</PontoSituacao>}
                      <ChevronRight className="size-4 text-texto-terciario" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ))}
      </div>
    </div>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="mt-0.5">{valor}</dd>
    </div>
  );
}

function Numero({ titulo, valor, cor = "", nota }: { titulo: string; valor: string; cor?: string; nota?: string }) {
  return (
    <div className="rounded-xl border bg-card p-3 shadow-xs sm:p-4">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={`mt-1 text-lg font-semibold tracking-tight tabular-nums sm:text-xl ${cor}`}>{valor}</p>
      {nota && <p className="mt-0.5 text-xs text-texto-terciario">{nota}</p>}
    </div>
  );
}
