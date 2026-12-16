import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Dumbbell } from "lucide-react";
import { AvisoCancelado, DadosFicha } from "@/components/cadastro/ficha-cadastro";
import { AbasTela } from "@/components/estrutura/abas-tela";
import { PontoSituacao, type CorSituacao } from "@/components/estrutura/linha-do-tempo";
import { MaisAcoes } from "@/components/estrutura/mais-acoes";
import { Button } from "@/components/ui/button";
import { pode } from "@/lib/auth/permissoes";
import { exigirUsuario } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarDataHora, formatarDiaCalendario, formatarMoeda, hojeEmSaoPaulo } from "@/lib/formatacao";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { diferencaPagoVendido, somarValorPagoAluna, valorVendido } from "@/lib/regras/valores";
import { COR_ESTADO, ROTULO_ESTADO } from "@/lib/estado-contrato";
import { ChecklistOnboarding } from "../../onboarding/checklist";
import { montarSituacao, resumoSituacao } from "../../onboarding/situacao";
import { lerRetorno, rotuloRetorno } from "@/lib/retorno";
import { montarFases } from "../../trocas/situacao";
import { AcoesSuspensao } from "../../financeiro/acoes-suspensao";
import { liquidoRecebido } from "../../financeiro/calculo";
import { LinhaParcela } from "../../financeiro/linha-parcela";
import { INCLUSAO_PARCELA, montarParcela } from "../../financeiro/situacao";
import Decimal from "decimal.js";
import { AcoesFichaContrato } from "./acoes-ficha";
import { AcoesAbandono } from "./acoes-abandono";
import { HistoricoTreinos } from "./historico-treinos";
import { EncerrarContrato } from "./encerrar";
import { CancelarProrrogacao, ProrrogarVigencia } from "./prorrogar";
import { DIAS_POR_MES, diasDoIntervalo, fimDaVigencia } from "@/lib/regras/fases";
import { situacaoVigencia } from "@/lib/regras/vigencia";
import { hrefCom } from "@/lib/listagem";

export const metadata: Metadata = { title: "Contrato — Método ZM" };

// Ficha do contrato: os três valores (RN-24 a RN-26), os dois relógios
// (RN-27 a RN-29), as fases de treino (RN-45 a RN-58), o onboarding, as
// condições congeladas (RN-05) e o pagamento.
export default async function FichaContrato({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ voltar?: string | string[]; aba?: string | string[] }>;
}) {
  const usuario = await exigirUsuario();
  const podeEditar = pode(usuario.perfil, "registrar_venda");
  const podeOnboarding = pode(usuario.perfil, "gerir_onboarding");
  const podeFases = pode(usuario.perfil, "gerir_fases");
  const podeFinanceiro = pode(usuario.perfil, "gerir_financeiro");
  const podeAlunas = pode(usuario.perfil, "gerir_alunas");

  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const contrato = await db.contrato.findUnique({
    where: { id },
    include: {
      aluna: { select: { id: true, nome: true } },
      onboarding: true,
      // Só para o resumo; as fases ficam em Trocas de treino.
      fases: { where: { cancelado_em: null } },
      previsao_original: { where: { cancelado_em: null }, select: { numero: true, inicio_previsto: true } },
      parcelas: { where: { cancelado_em: null }, orderBy: [{ vencimento: "asc" }, { id: "asc" }], include: INCLUSAO_PARCELA },
      suspensoes: { where: { cancelado_em: null }, orderBy: { id: "desc" }, include: { criador: { select: { nome: true } } } },
      pausas: { where: { cancelado_em: null }, orderBy: { id: "desc" }, include: { criador: { select: { nome: true } } } },
      prorrogacoes: { orderBy: { id: "desc" }, include: { criador: { select: { nome: true } } } },
      abandonos: { where: { cancelado_em: null }, orderBy: { id: "desc" }, include: { criador: { select: { nome: true } } } },
      // RN-33: renovação e contrato anterior; RN-34: motivo do encerramento.
      renovacoes: { where: { cancelado_em: null }, select: { id: true, plano_nome: true, data_primeiro_treino: true } },
      contrato_anterior: { select: { id: true, plano_nome: true } },
      motivo_saida: { select: { nome: true } },
      condicoes_pagamento: {
        where: { cancelado_em: null },
        orderBy: { ordem: "asc" },
        include: { forma_pagamento: { select: { nome: true } } },
      },
    },
  });
  if (!contrato) notFound();

  const cancelado = contrato.cancelado_em !== null;
  const vendido = valorVendido(contrato.valor_vendido.toFixed(2));
  const pago = somarValorPagoAluna(contrato.condicoes_pagamento.map((c) => ({ valor: c.valor.toFixed(2) })));
  const diferenca = diferencaPagoVendido(pago, vendido);
  const titulo = `${contrato.plano_nome} — ${contrato.aluna.nome}`;
  const hoje = hojeEmSaoPaulo();
  const situacao = contrato.onboarding ? montarSituacao({ ...contrato, onboarding: contrato.onboarding }, hoje) : null;
  const fases =
    contrato.data_primeiro_treino && contrato.fases.length > 0
      ? montarFases(
          {
            ...contrato,
            data_primeiro_treino: contrato.data_primeiro_treino,
            pausaAberta: contrato.pausas.find((p) => p.retorno === null)?.inicio ?? null,
            fases: contrato.fases.map((f) => ({ ...f, ajustes: [], avaliacoes: [] })),
          },
          hoje,
        )
      : null;
  // Financeiro do contrato (RN-26, RN-63 a RN-70).
  const parcelas = contrato.parcelas.map((p) => montarParcela(p, hoje));
  const liquido = liquidoRecebido(contrato.parcelas.flatMap((p) => p.recebimentos));
  const aConferir = parcelas.some((p) => p.aConferir);
  const maiorAtraso = Math.max(0, ...parcelas.map((p) => p.diasAtraso));
  const vencido = parcelas.filter((p) => p.estado === "vencida").reduce((t, p) => t.plus(p.saldoValor), new Decimal(0));
  const suspensaoAberta = contrato.suspensoes.find((x) => x.fim === null) ?? null;
  const formas = podeFinanceiro
    ? await db.formaPagamento.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { ordem: "asc" }, select: { id: true, nome: true } })
    : [];
  // Vigência, renovação e encerramento (RN-28, RN-32 a RN-34, RN-09).
  const fimVig = contrato.data_primeiro_treino ? fimDaVigencia(contrato.data_primeiro_treino, contrato.duracao_meses, contrato.dias_pausados + contrato.dias_prorrogados) : null;
  const renovacao = contrato.renovacoes[0] ?? null;
  const podeRenovar = podeEditar && !cancelado && contrato.estado === "ativo" && !renovacao;
  const podeEncerrar = podeEditar && !cancelado && fimVig !== null && hoje >= fimVig && ["ativo", "suspenso_inadimplencia", "abandonado"].includes(contrato.estado);
  const motivos = podeEncerrar
    ? await db.motivoSaida.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { ordem: "asc" }, select: { id: true, nome: true, exige_justificativa: true } })
    : [];
  // RN-85: abandono é marcação manual e reversível (decisão de 30/09/2026).
  const abandonoAberto = contrato.abandonos.find((x) => x.fim === null) ?? null;
  const podeMarcarAbandono = podeAlunas && !cancelado && ["ativo", "em_onboarding", "suspenso_inadimplencia"].includes(contrato.estado);
  // Volta para onde veio (ex.: fila de onboarding); sem origem, para a ficha da aluna.
  const retorno = lerRetorno((await searchParams).voltar);

  // Redesenho de 30/11/2026: cabeçalho-resumo (vigência, treino, financeiro)
  // e abas; ações raras no menu "Mais ações". Nenhuma regra mudou.
  const sp = await searchParams;
  const abaPedida = Array.isArray(sp.aba) ? sp.aba[0] : sp.aba;
  const abas = [
    { chave: "financeiro", rotulo: "Financeiro" },
    ...(situacao ? [{ chave: "onboarding", rotulo: "Onboarding" }] : []),
    ...(fases ? [{ chave: "treinos", rotulo: "Histórico de treinos" }] : []),
    { chave: "detalhes", rotulo: "Detalhes do contrato" },
  ];
  const abaPadrao = contrato.estado === "em_onboarding" && situacao ? "onboarding" : "financeiro";
  const aba = abas.some((a) => a.chave === abaPedida) ? abaPedida! : abaPadrao;
  const linkAba = (chave: string) => hrefCom(`/contratos/${id}`, { voltar: retorno ?? undefined }, { aba: chave === abaPadrao ? undefined : chave });

  const vig = contrato.data_primeiro_treino ? situacaoVigencia(contrato.data_primeiro_treino, contrato.duracao_meses, hoje, contrato.dias_pausados + contrato.dias_prorrogados) : null;
  const devido = contrato.parcelas.reduce((t, p) => t.plus(p.valor.toFixed(2)), new Decimal(0));
  const falta = parcelas.reduce((t, p) => t.plus(p.saldoValor), new Decimal(0));
  const recebido = devido.minus(falta);
  const quitadas = parcelas.filter((p) => p.estado === "paga").length;
  // Multa e juros recebidos (auditoria de 04/12/2026): fora do "Já pago" (principal).
  const encargosRecebidos = contrato.parcelas
    .flatMap((p) => p.recebimentos)
    .reduce((t, r) => (r.tipo === "baixa" ? t.plus(r.valor_encargos.toFixed(2)) : t.minus(r.valor_encargos.toFixed(2))), new Decimal(0));
  const proxima = parcelas.find((p) => p.estado === "a_vencer" || p.estado === "vencendo") ?? null;
  const fase = fases?.fases[0] ?? null;
  const resumoTreino = !fase
    ? null
    : fase.estado === "atrasada"
      ? `troca atrasada há ${fase.diasAtraso} ${fase.diasAtraso === 1 ? "dia" : "dias"}`
      : fase.estado === "ultima"
        ? "última fase: hora da renovação"
        : fase.estado === "em_andamento"
          ? `dia ${fase.dia} · semana 7 em ${fase.semana7}`
          : `troca em ${fase.trocaPrevista}`;
  const situacaoFinanceira: { cor: CorSituacao; rotulo: string } =
    parcelas.length === 0
      ? { cor: "vazio", rotulo: "Sem parcelas" }
      : maiorAtraso > 0
        ? { cor: "critico", rotulo: `Em atraso há ${maiorAtraso} ${maiorAtraso === 1 ? "dia" : "dias"}` }
        : falta.isZero()
          ? { cor: "positivo", rotulo: "Quitado" }
          : { cor: "neutro", rotulo: "Em dia" };
  const pausaAberta = contrato.pausas.find((p) => p.retorno === null) ?? null;
  // Prorrogação manual da vigência (10/12/2026).
  const podeProrrogar = podeEditar && !cancelado && fimVig !== null && ["ativo", "pausado", "suspenso_inadimplencia", "abandonado"].includes(contrato.estado);
  const temMaisAcoes = podeEditar || podeMarcarAbandono || (podeAlunas && contrato.estado === "abandonado" && abandonoAberto !== null);

  return (
    <div className="flex flex-col gap-5 max-md:pb-24">
      <Button variant="ghost" asChild className="w-fit px-2">
        <Link href={retorno ?? `/alunas/${contrato.aluna.id}`}>
          <ChevronLeft /> {retorno ? rotuloRetorno(retorno) : contrato.aluna.nome}
        </Link>
      </Button>

      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-semibold tracking-wider text-primary uppercase">Contrato</p>
          <h1 className="text-2xl font-semibold tracking-tight break-words">{contrato.plano_nome}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <Link href={`/alunas/${contrato.aluna.id}`} className="font-medium text-primary hover:underline">
              {contrato.aluna.nome}
            </Link>
            {cancelado ? (
              <PontoSituacao cor="inativo">Registro cancelado</PontoSituacao>
            ) : (
              <PontoSituacao cor={COR_ESTADO[contrato.estado]}>{ROTULO_ESTADO[contrato.estado]}</PontoSituacao>
            )}
            <span className="text-muted-foreground tabular-nums">Fechado em {formatarDiaCalendario(contrato.data_fechamento)}</span>
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <AcoesFichaContrato contrato={{ id, titulo, cancelado }} podeEditar={podeEditar} posicao="topo" retorno={retorno} />
          {temMaisAcoes && (
            <MaisAcoes>
              {podeAlunas && contrato.estado === "abandonado" && abandonoAberto && <AcoesAbandono contratoId={id} tipo="voltar" comoItemDeMenu />}
              {podeMarcarAbandono && <AcoesAbandono contratoId={id} tipo="marcar" comoItemDeMenu />}
              {podeProrrogar && <ProrrogarVigencia contratoId={id} fimAtual={diaCalendarioParaTexto(fimVig!)} comoItemDeMenu />}
              <AcoesFichaContrato contrato={{ id, titulo, cancelado }} podeEditar={podeEditar} posicao="menu" />
            </MaisAcoes>
          )}
        </div>
      </div>

      {cancelado && <AvisoCancelado quando={formatarDataHora(contrato.cancelado_em!)} justificativa={contrato.cancelamento_justificativa} />}

      {/* Avisos de estado, curtos */}
      {suspensaoAberta && (
        <p role="status" id="aviso-suspensao" className="rounded-lg border border-status-atrasada/40 bg-status-atrasada/10 px-3 py-2 text-sm text-status-atrasada">
          Suspenso por inadimplência desde {formatarDiaCalendario(suspensaoAberta.inicio)}: {suspensaoAberta.justificativa}. Trocas bloqueadas até a reativação; vigência e
          fases seguem correndo.
        </p>
      )}
      {abandonoAberto && (
        <p role="status" className="rounded-lg border border-status-semana7/40 bg-status-semana7/10 px-3 py-2 text-sm text-status-semana7" data-abandono>
          Em abandono desde {formatarDiaCalendario(abandonoAberto.inicio)}: {abandonoAberto.justificativa}. O contrato segue válido e as parcelas continuam; as trocas estão fora
          da fila. Para registrar a volta, use Mais ações.
        </p>
      )}
      {pausaAberta && (
        <p role="status" id="aviso-pausa-contrato" className="rounded-lg border bg-muted px-3 py-2 text-sm text-muted-foreground">
          Em pausa médica desde {formatarDiaCalendario(pausaAberta.inicio)}: vigência e fases congeladas até o retorno.
        </p>
      )}

      {/* Resumo: vigência, treino e financeiro */}
      <div className="grid gap-3 lg:grid-cols-3">
        <section aria-labelledby="vigencia" className="flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-xs" data-vigencia-contrato>
          <h2 id="vigencia" className="text-sm font-semibold">
            Vigência
          </h2>
          {vig && fimVig ? (
            <>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">
                  Mês {vig.mesAtual} de {vig.duracaoMeses}
                </span>
                <span className="tabular-nums text-muted-foreground">{vig.percentual.toLocaleString("pt-BR")}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${vig.percentual}% da vigência decorrida`}>
                <div className={`h-full rounded-full ${vig.janela === "encerrada" ? "bg-status-atrasada" : vig.janela === "ate_30" ? "bg-status-semana7" : "bg-primary"}`} style={{ width: `${vig.percentual}%` }} />
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                {formatarDiaCalendario(contrato.data_primeiro_treino!)} a {formatarDiaCalendario(fimVig)}
                {vig.janela === "encerrada" ? " · encerrada" : ` · faltam ${vig.diasRestantes} ${vig.diasRestantes === 1 ? "dia" : "dias"}`}
                {contrato.dias_pausados > 0 && ` · +${contrato.dias_pausados} ${contrato.dias_pausados === 1 ? "dia" : "dias"} de pausa`}
                {contrato.dias_prorrogados > 0 && ` · +${contrato.dias_prorrogados} ${contrato.dias_prorrogados === 1 ? "dia" : "dias"} de prorrogação`}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Começa na entrega do treino inicial.</p>
          )}
          {contrato.estado === "encerrado" && contrato.data_encerramento && (
            <p id="encerramento" className="text-sm">
              Encerrado em <span className="tabular-nums">{formatarDiaCalendario(contrato.data_encerramento)}</span> · {contrato.motivo_saida?.nome}
              {contrato.motivo_saida_justificativa ? ` — ${contrato.motivo_saida_justificativa}` : ""}
            </p>
          )}
          {renovacao && (
            <p className="text-sm">
              Renovado por{" "}
              <Link href={`/contratos/${renovacao.id}`} className="text-primary hover:underline">
                {renovacao.plano_nome}
              </Link>
            </p>
          )}
          {contrato.contrato_anterior && (
            <p className="text-sm">
              Renovação de{" "}
              <Link href={`/contratos/${contrato.contrato_anterior.id}`} className="text-primary hover:underline">
                {contrato.contrato_anterior.plano_nome}
              </Link>
            </p>
          )}
          {(podeRenovar || podeEncerrar) && (
            <div className="mt-auto flex flex-col gap-2 pt-1 sm:flex-row">
              {podeRenovar && (
                <Button asChild variant="outline">
                  <Link href={`/contratos/${id}/renovar`}>Registrar renovação</Link>
                </Button>
              )}
              {podeEncerrar && <EncerrarContrato contratoId={id} motivos={motivos} fimVigencia={diaCalendarioParaTexto(fimVig!)} hoje={diaCalendarioParaTexto(hoje)} />}
            </div>
          )}
          {podeEditar && !cancelado && fimVig && !podeEncerrar && (contrato.estado === "ativo" || contrato.estado === "suspenso_inadimplencia") && (
            <p className="text-xs text-texto-terciario">Encerrar sem renovar a partir de {formatarDiaCalendario(fimVig)}; antes disso, a saída é rescisão.</p>
          )}
        </section>

        <section aria-labelledby="trocas-resumo" className="flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-xs">
          <h2 id="trocas-resumo" className="text-sm font-semibold">
            Treino
          </h2>
          {fases && fase ? (
            <>
              <p className="text-sm font-medium">
                Fase {fase.numero} de {fases.fasesPrevistas}
              </p>
              <p className="text-sm" title={fase.resumo}>
                <PontoSituacao cor={fase.cor}>{fase.rotulo}</PontoSituacao>
                <span className="block pl-4 text-xs text-muted-foreground">{resumoTreino}</span>
              </p>
              {podeFases && !cancelado && (
                <Button asChild className="mt-auto w-full sm:w-fit">
                  <Link href={`/trocas/${id}`}>
                    <Dumbbell /> Abrir trocas de treino
                  </Link>
                </Button>
              )}
            </>
          ) : situacao ? (
            <>
              <p className="text-sm">
                <PontoSituacao cor={situacao.itemTravando === null ? "positivo" : "neutro"}>
                  Onboarding {situacao.itemTravando === null ? "concluído" : "em progresso"}
                </PontoSituacao>
              </p>
              <p className="text-xs text-muted-foreground">{resumoSituacao(situacao).texto}</p>
              <Button asChild variant="outline" className="mt-auto w-full sm:w-fit">
                <Link href={linkAba("onboarding")}>Ver checklist</Link>
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Sem fases registradas.</p>
          )}
        </section>

        <section aria-labelledby="financeiro-resumo" className="flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-xs">
          <h2 id="financeiro-resumo" className="text-sm font-semibold">
            Financeiro
          </h2>
          <PontoSituacao cor={situacaoFinanceira.cor}>{situacaoFinanceira.rotulo}</PontoSituacao>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm tabular-nums">
            <div>
              <dt className="text-xs text-muted-foreground">Vendido</dt>
              <dd id="valor-vendido" className="font-medium">{formatarMoeda(vendido)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Já pago</dt>
              <dd className="font-medium text-status-entregue">{formatarMoeda(recebido)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Falta pagar</dt>
              <dd className="font-medium">{formatarMoeda(falta)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Vencido</dt>
              <dd className={`font-medium ${vencido.isZero() ? "" : "text-status-atrasada"}`}>{vencido.isZero() ? "—" : formatarMoeda(vencido)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <div>
        <AbasTela abas={abas.map((a) => ({ ...a, href: linkAba(a.chave) }))} atual={aba} rotulo="Partes do contrato" naPagina />

        {aba === "financeiro" && (
          <section aria-labelledby="financeiro" className="flex flex-col gap-3" data-aba="financeiro">
            <h2 id="financeiro" className="sr-only">
              Financeiro
            </h2>
            {/* 30/11/2026: "Total a pagar" é o combinado na condição de pagamento
                (RN-25), não o já pago — o já pago e o que falta têm cartão próprio. */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border bg-card p-3 shadow-xs">
                <p className="text-xs text-muted-foreground">Valor vendido</p>
                <p className="text-lg font-semibold tabular-nums">{formatarMoeda(vendido)}</p>
                <p className="text-xs text-texto-terciario">Padrão do plano: {formatarMoeda(contrato.plano_valor_padrao)}. Base da rescisão.</p>
                {contrato.valor_vendido_justificativa && <p className="mt-1.5 rounded-md bg-muted px-2 py-1 text-xs">{contrato.valor_vendido_justificativa}</p>}
              </div>
              <div className="rounded-xl border bg-card p-3 shadow-xs">
                <p className="text-xs text-muted-foreground">Total a pagar pelo aluno</p>
                <p id="valor-pago" className="text-lg font-semibold tabular-nums">{formatarMoeda(pago)}</p>
                <p className="text-xs text-texto-terciario">
                  Combinado na condição de pagamento;{" "}
                  {diferenca.isZero()
                    ? "igual ao valor vendido."
                    : diferenca.isPositive()
                      ? `${formatarMoeda(diferenca)} acima do vendido (taxas ou juros).`
                      : `${formatarMoeda(diferenca.abs())} abaixo do vendido.`}
                </p>
              </div>
              <div className="rounded-xl border bg-card p-3 shadow-xs">
                <p className="text-xs text-muted-foreground">Já pago</p>
                <p id="valor-ja-pago" className="text-lg font-semibold text-status-entregue tabular-nums">{formatarMoeda(recebido)}</p>
                <p className="text-xs text-texto-terciario">
                  {quitadas} de {parcelas.length} {parcelas.length === 1 ? "parcela quitada" : "parcelas quitadas"} · líquido na conta:{" "}
                  <span id="valor-liquido" className="tabular-nums">{formatarMoeda(liquido)}</span>
                  {aConferir ? " (há entrada a conferir)" : ""}
                  {!encargosRecebidos.isZero() && ` · + ${formatarMoeda(encargosRecebidos)} de multa e juros`}
                </p>
              </div>
              <div className="rounded-xl border bg-card p-3 shadow-xs">
                <p className="text-xs text-muted-foreground">Falta pagar</p>
                <p id="valor-falta" className={`text-lg font-semibold tabular-nums ${vencido.isZero() ? "" : "text-status-atrasada"}`}>{formatarMoeda(falta)}</p>
                <p className="text-xs text-texto-terciario">
                  {falta.isZero() ? (
                    "Tudo quitado."
                  ) : (
                    <>
                      {!vencido.isZero() && <span className="text-status-atrasada">{formatarMoeda(vencido)} vencido · </span>}
                      {proxima && <>Próximo vencimento: <span className="tabular-nums">{proxima.vencimento}</span></>}
                    </>
                  )}
                </p>
              </div>
            </div>
            {!cancelado && (
              <>
                {(podeFinanceiro && contrato.estado === "suspenso_inadimplencia") || (podeFinanceiro && (contrato.estado === "ativo" || contrato.estado === "em_onboarding") && maiorAtraso > 10) ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-atrasada/40 bg-status-atrasada/10 px-3 py-2">
                    <p className="text-sm text-status-atrasada" id="aviso-atraso">
                      {formatarMoeda(vencido)} vencido, há até {maiorAtraso} {maiorAtraso === 1 ? "dia" : "dias"}.
                    </p>
                    {contrato.estado === "suspenso_inadimplencia" ? (
                      <AcoesSuspensao contratoId={id} tipo="reativar" emAberto={vencido.isZero() ? null : formatarMoeda(vencido)} />
                    ) : (
                      <AcoesSuspensao contratoId={id} tipo="suspender" emAberto={null} />
                    )}
                  </div>
                ) : null}
                {parcelas.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma parcela: as parcelas nascem das partes do pagamento da venda.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {parcelas.map((p) => (
                      <LinhaParcela key={p.id} parcela={p} formas={formas} href={`/alunas/${contrato.aluna.id}`} />
                    ))}
                  </ul>
                )}
                {contrato.suspensoes.length > 0 && (
                  <div>
                    <h3 className="mb-1 text-xs text-muted-foreground">Suspensões</h3>
                    <ul className="flex flex-col divide-y rounded-lg border text-sm" data-suspensoes>
                      {contrato.suspensoes.map((x) => (
                        <li key={x.id} className="px-3 py-2">
                          <p>
                            <span className="tabular-nums">{formatarDiaCalendario(x.inicio)}</span>
                            {x.fim ? <> a <span className="tabular-nums">{formatarDiaCalendario(x.fim)}</span></> : " — em aberto"} · por {x.criador.nome}
                          </p>
                          <p className="text-muted-foreground">Motivo: {x.justificativa}</p>
                          {x.justificativa_fim && <p className="text-muted-foreground">Reativação: {x.justificativa_fim}</p>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {aba === "treinos" && <HistoricoTreinos fases={fases} />}

        {aba === "onboarding" && situacao && (
          <div data-aba="onboarding">
            <ChecklistOnboarding
              contratoId={id}
              situacao={situacao}
              resumo={resumoSituacao(situacao)}
              podeEditar={podeOnboarding && !cancelado && contrato.estado === "em_onboarding"}
              fotosExigidas={contrato.fotos_exigidas_onboarding}
              incluiCall={contrato.inclui_call_entrega}
              hoje={diaCalendarioParaTexto(hoje)}
              fechamento={diaCalendarioParaTexto(contrato.data_fechamento)}
            />
          </div>
        )}

        {aba === "detalhes" && (
          <div className="grid gap-3 lg:grid-cols-2" data-aba="detalhes">
            <section aria-labelledby="datas" className="rounded-xl border bg-card p-4 shadow-xs">
              <h2 id="datas" className="mb-3 text-sm font-semibold">
                Datas
              </h2>
              <DadosFicha
                itens={[
                  { rotulo: "Fechamento", valor: <span className="tabular-nums">{formatarDiaCalendario(contrato.data_fechamento)}</span> },
                  {
                    rotulo: "1º pagamento (relógio financeiro)",
                    valor: contrato.data_primeiro_pagamento ? (
                      <span className="tabular-nums">{formatarDiaCalendario(contrato.data_primeiro_pagamento)}</span>
                    ) : (
                      <PontoSituacao cor="atencao">Pendente</PontoSituacao>
                    ),
                  },
                  {
                    rotulo: "1º treino (relógio de vigência)",
                    valor: contrato.data_primeiro_treino ? (
                      <span className="tabular-nums">{formatarDiaCalendario(contrato.data_primeiro_treino)}</span>
                    ) : (
                      <span className="text-muted-foreground">Aguardando a entrega do treino inicial</span>
                    ),
                    largo: true,
                  },
                ]}
              />
            </section>

            <section aria-labelledby="plano" className="rounded-xl border bg-card p-4 shadow-xs">
              <h2 id="plano" className="mb-3 text-sm font-semibold">
                Condições do plano (congeladas na venda)
              </h2>
              <DadosFicha
                itens={[
                  { rotulo: "Duração", valor: `${contrato.duracao_meses} meses (${contrato.duracao_meses * DIAS_POR_MES} dias)` },
                  { rotulo: "Troca de treino", valor: `a cada ${contrato.intervalo_troca_semanas} semanas (${diasDoIntervalo(contrato.intervalo_troca_semanas)} dias)` },
                  { rotulo: "Avaliações posturais", valor: String(contrato.avaliacoes_posturais_incluidas) },
                  { rotulo: "Fotos no onboarding", valor: String(contrato.fotos_exigidas_onboarding) },
                  { rotulo: "Inclui dieta", valor: contrato.inclui_dieta ? "Sim" : "Não" },
                  { rotulo: "Call de entrega", valor: contrato.inclui_call_entrega ? "Sim" : "Não" },
                ]}
              />
            </section>

            <section aria-labelledby="pagamento" className="flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-xs lg:col-span-2">
              <h2 id="pagamento" className="text-sm font-semibold">
                Condição de pagamento
              </h2>
              {contrato.condicoes_pagamento.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {cancelado ? "Sem partes ativas (registro cancelado)." : "Nenhuma parte de pagamento registrada. Use Editar venda para incluir."}
                </p>
              ) : (
                <ol className="flex flex-col divide-y rounded-lg border">
                  {contrato.condicoes_pagamento.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
                      <span className="min-w-0">
                        <span className="font-medium">{c.forma_pagamento.nome}</span>
                        <span className="text-muted-foreground tabular-nums">
                          {" "}
                          · {formatarMoeda(c.valor)} ·{" "}
                          {c.quantidade_parcelas === 1
                            ? `à vista, em ${formatarDiaCalendario(c.data_primeiro_vencimento)}`
                            : `${c.quantidade_parcelas} parcelas, a 1ª em ${formatarDiaCalendario(c.data_primeiro_vencimento)}`}
                        </span>
                      </span>
                      <span className="text-xs text-texto-terciario" title="Congelado na venda">
                        {c.quitacao_na_origem ? "Entrada única" : "Parcelas mensais"}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {contrato.prorrogacoes.length > 0 && (
              <section aria-labelledby="prorrogacoes" className="flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-xs lg:col-span-2">
                <h2 id="prorrogacoes" className="text-sm font-semibold">
                  Prorrogações da vigência
                </h2>
                <ul className="flex flex-col divide-y rounded-lg border text-sm" data-prorrogacoes>
                  {contrato.prorrogacoes.map((x) => (
                    <li key={x.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2">
                      <div className={x.cancelado_em ? "text-muted-foreground line-through" : ""}>
                        <p>
                          +{x.dias} {x.dias === 1 ? "dia" : "dias"} · {formatarDataHora(x.criado_em)} · por {x.criador.nome}
                        </p>
                        <p className="text-muted-foreground">Motivo: {x.justificativa}</p>
                      </div>
                      {x.cancelado_em ? (
                        <p className="text-xs text-muted-foreground">Cancelada: {x.cancelamento_justificativa}</p>
                      ) : (
                        podeEditar && !cancelado && <CancelarProrrogacao id={x.id} dias={x.dias} />
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {contrato.abandonos.length > 0 && (
              <section aria-labelledby="abandono" className="flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-xs lg:col-span-2">
                <h2 id="abandono" className="text-sm font-semibold">
                  Abandonos
                </h2>
                <ul className="flex flex-col divide-y rounded-lg border text-sm" data-abandonos>
                  {contrato.abandonos.map((x) => (
                    <li key={x.id} className="px-3 py-2">
                      <p>
                        <span className="tabular-nums">{formatarDiaCalendario(x.inicio)}</span>
                        {x.fim ? <> a <span className="tabular-nums">{formatarDiaCalendario(x.fim)}</span></> : " — em aberto"} · por {x.criador.nome}
                      </p>
                      <p className="text-muted-foreground">Motivo: {x.justificativa}</p>
                      {x.justificativa_fim && <p className="text-muted-foreground">Volta: {x.justificativa_fim}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
