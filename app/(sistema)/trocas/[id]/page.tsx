import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, FileText } from "lucide-react";
import { PontoSituacao } from "@/components/estrutura/linha-do-tempo";
import { MaisAcoes } from "@/components/estrutura/mais-acoes";
import { Button } from "@/components/ui/button";
import { pode } from "@/lib/auth/permissoes";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { COR_ESTADO, ROTULO_ESTADO } from "@/lib/estado-contrato";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { comRetorno, lerRetorno, rotuloRetorno } from "@/lib/retorno";
import { formatarDiaCalendario } from "@/lib/formatacao";
import { EncerrarContrato } from "../../contratos/[id]/encerrar";
import { fimDaVigencia } from "@/lib/regras/fases";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { ProrrogarVigencia } from "../../contratos/[id]/prorrogar";
import { AcoesPausa } from "../acoes-pausa";
import { FasesContrato } from "../fases-contrato";
import { HistoricoTrocas } from "../historico-trocas";
import { montarFases } from "../situacao";

export const metadata: Metadata = { title: "Trocas de treino — Método ZM" };

// Trocas de treino de uma aluna (RN-45 a RN-58, seção 18): as etapas da
// troca atual, as fases anteriores e a previsão original × realizada.
export default async function TrocasDaAluna({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ voltar?: string | string[] }>;
}) {
  const usuario = await exigirPermissao("gerir_fases");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const contrato = await db.contrato.findUnique({
    where: { id },
    include: {
      aluna: { select: { nome: true } },
      onboarding: { select: { fotos_em: true, data_call_entrega: true } },
      // RN-86: canceladas ficam só no histórico.
      fases: {
        where: { cancelado_em: null },
        include: {
          ajustes: { where: { cancelado_em: null }, orderBy: [{ data: "asc" }, { id: "asc" }] },
          avaliacoes: { where: { cancelado_em: null }, orderBy: [{ data: "asc" }, { id: "asc" }] },
        },
      },
      previsao_original: { where: { cancelado_em: null }, select: { numero: true, inicio_previsto: true } },
      renovacoes: { where: { cancelado_em: null }, select: { id: true } },
      pausas: { where: { cancelado_em: null }, orderBy: { id: "desc" }, include: { criador: { select: { nome: true } } } },
    },
  });
  if (!contrato) notFound();

  const cancelado = contrato.cancelado_em !== null;
  const fases =
    contrato.data_primeiro_treino && contrato.fases.length > 0
      ? montarFases(
          {
            ...contrato,
            data_primeiro_treino: contrato.data_primeiro_treino,
            pausaAberta: contrato.pausas.find((p) => p.retorno === null)?.inicio ?? null,
          },
          hojeEmSaoPaulo(),
        )
      : null;
  const retorno = lerRetorno((await searchParams).voltar) ?? "/trocas";
  const aqui = comRetorno(`/trocas/${id}`, retorno);
  // RN-32: na última fase, o atalho para a renovação (RN-33).
  const podeRenovar =
    pode(usuario.perfil, "registrar_venda") && !cancelado && contrato.estado === "ativo" && contrato.renovacoes.length === 0 && fases?.fases[0]?.ultima === true;
  const pausaAberta = contrato.pausas.find((p) => p.retorno === null) ?? null;
  // Finalizar contrato (pedido de 05/12/2026): na última fase, o contrato que
  // não renovou é encerrado e sai da fila de Trocas. RN-09: não renovação é no
  // fim do plano — o botão só libera a partir do fim da vigência (antes disso,
  // a saída é rescisão). Usa o mesmo encerramento da ficha do contrato (RN-34).
  const hoje = hojeEmSaoPaulo();
  const fimVig = contrato.data_primeiro_treino ? fimDaVigencia(contrato.data_primeiro_treino, contrato.duracao_meses, contrato.dias_pausados + contrato.dias_prorrogados) : null;
  const naUltima = fases?.fases[0]?.ultima === true;
  const podeFinalizar =
    pode(usuario.perfil, "registrar_venda") && !cancelado && naUltima && fimVig !== null && ["ativo", "suspenso_inadimplencia", "abandonado"].includes(contrato.estado) && contrato.renovacoes.length === 0;
  const finalizarLiberado = podeFinalizar && hoje >= fimVig!;
  // Fases do plano que não cabem até o fim (10/12/2026): prorrogação à vista.
  const podeProrrogar =
    pode(usuario.perfil, "registrar_venda") && !cancelado && fimVig !== null && ["ativo", "pausado", "suspenso_inadimplencia", "abandonado"].includes(contrato.estado);
  const naoCabem = !!fases && fases.fasesPrevistas < fases.fasesDoPlano && hoje < (fimVig ?? hoje);
  const motivos = finalizarLiberado
    ? await db.motivoSaida.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { ordem: "asc" }, select: { id: true, nome: true, exige_justificativa: true } })
    : [];
  const podePausar = pode(usuario.perfil, "gerir_fases") && !cancelado;
  const titulo = `${contrato.plano_nome} — ${contrato.aluna.nome}`;

  return (
    <div className="flex flex-col gap-6 max-md:pb-24">
      <div className="flex flex-col gap-4">
        <Button variant="ghost" asChild className="w-fit px-2">
          <Link href={retorno}>
            <ChevronLeft /> {rotuloRetorno(retorno)}
          </Link>
        </Button>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="mb-1.5 text-xs font-semibold tracking-wider text-primary uppercase">Trocas de treino</p>
            <h1 className="text-2xl font-semibold tracking-tight break-words">{contrato.aluna.nome}</h1>
            <p className="text-sm text-muted-foreground">{contrato.plano_nome}</p>
            <p className="mt-1">
              {cancelado ? (
                <PontoSituacao cor="inativo">Registro cancelado</PontoSituacao>
              ) : (
                <PontoSituacao cor={COR_ESTADO[contrato.estado]}>{ROTULO_ESTADO[contrato.estado]}</PontoSituacao>
              )}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            {podeRenovar && (
              <Button asChild>
                <Link href={comRetorno(`/contratos/${id}/renovar`, aqui)}>Registrar renovação</Link>
              </Button>
            )}
            {podeFinalizar &&
              (finalizarLiberado ? (
                <EncerrarContrato contratoId={id} motivos={motivos} fimVigencia={diaCalendarioParaTexto(fimVig!)} hoje={diaCalendarioParaTexto(hoje)} rotulo="Finalizar contrato" depois={retorno} />
              ) : (
                <span className="flex flex-col gap-1">
                  <Button variant="outline" disabled title={`Disponível a partir de ${formatarDiaCalendario(fimVig!)}, fim da vigência`}>
                    Finalizar contrato
                  </Button>
                  <span className="text-center text-xs text-muted-foreground">a partir de {formatarDiaCalendario(fimVig!)}</span>
                </span>
              ))}
            {podeProrrogar && naoCabem && <ProrrogarVigencia contratoId={id} fimAtual={diaCalendarioParaTexto(fimVig!)} />}
            <Button variant="outline" asChild>
              <Link href={comRetorno(`/contratos/${id}`, aqui)}>
                <FileText /> Ver contrato
              </Link>
            </Button>
            {/* Retorno da pausa é ação do dia: fica à vista. Pausar vai para Mais ações. */}
            {podePausar && contrato.estado === "pausado" && pausaAberta && (
              <AcoesPausa contratoId={id} tipo="retornar" inicioPausa={formatarDiaCalendario(pausaAberta.inicio)} />
            )}
            <HistoricoTrocas contratoId={id} titulo={titulo} />
            {podePausar && contrato.estado === "ativo" && fases && (
              <MaisAcoes>
                <AcoesPausa contratoId={id} tipo="pausar" comoItemDeMenu />
              </MaisAcoes>
            )}
          </div>
        </div>
      </div>

      {pausaAberta && (
        <div role="status" id="aviso-pausa" className="rounded-lg border px-3 py-2 text-sm text-muted-foreground">
          Em pausa médica desde {formatarDiaCalendario(pausaAberta.inicio)} (previsão de retorno {formatarDiaCalendario(pausaAberta.previsao_retorno)}): {pausaAberta.motivo}. O
          relógio da fase e a vigência estão congelados; as trocas ficam bloqueadas até o retorno.
        </div>
      )}

      {contrato.pausas.length > 0 && (
        <section aria-labelledby="pausas" className="rounded-xl border bg-card shadow-xs p-4">
          <h2 id="pausas" className="mb-2 text-sm font-semibold">
            Pausas médicas
          </h2>
          <ul className="flex flex-col divide-y rounded-lg border text-sm" data-pausas>
            {contrato.pausas.map((p) => (
              <li key={p.id} className="px-3 py-2">
                <p>
                  <span className="tabular-nums">{formatarDiaCalendario(p.inicio)}</span>
                  {p.retorno ? (
                    <>
                      {" "}a <span className="tabular-nums">{formatarDiaCalendario(p.retorno)}</span> · {p.dias} {p.dias === 1 ? "dia" : "dias"}
                    </>
                  ) : (
                    ` — em andamento (previsão ${formatarDiaCalendario(p.previsao_retorno)})`
                  )}{" "}
                  · autorizada por {p.criador.nome}
                </p>
                <p className="text-muted-foreground">Motivo: {p.motivo}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {contrato.estado === "suspenso_inadimplencia" && (
        <div role="status" id="aviso-suspensao" className="rounded-lg border border-status-atrasada/40 bg-status-atrasada/10 px-3 py-2 text-sm text-status-atrasada">
          Contrato suspenso por inadimplência: as trocas ficam bloqueadas até a reativação no Financeiro. Vigência e fases seguem correndo.
        </div>
      )}

      {fases && !cancelado ? (
        <FasesContrato visao={fases} podeEditar={pode(usuario.perfil, "gerir_fases") && contrato.estado === "ativo"} incluiCall={contrato.inclui_call_entrega} />
      ) : (
        <div className="rounded-xl border bg-card shadow-xs p-6 text-center">
          <p className="font-medium">{cancelado ? "Contrato cancelado" : "Treino inicial ainda não entregue"}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {cancelado
              ? "Contrato cancelado não tem trocas de treino."
              : "As trocas começam com a entrega do treino inicial, registrada no Onboarding."}
          </p>
          {!cancelado && (
            <Button variant="outline" asChild className="mt-4">
              <Link href={comRetorno(`/contratos/${id}`, "/onboarding")}>Ir para o onboarding do aluno</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
