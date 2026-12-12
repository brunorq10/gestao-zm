import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Decimal from "decimal.js";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { Paginacao } from "@/components/estrutura/paginacao";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarDiaCalendario, formatarMoeda, hojeEmSaoPaulo } from "@/lib/formatacao";
import { hrefCom, ITENS_POR_PAGINA, opcao, pagina, type ParametrosBusca } from "@/lib/listagem";
import { dataDoPagamento } from "@/lib/regras/despesas";
import { fluxoAnual } from "@/lib/regras/fluxo";
import { comRetorno } from "@/lib/retorno";
import { AbasFinanceiro } from "../../../abas";
import { recebidoDaParcela } from "../../../calculo";
import { LinhaParcela } from "../../../linha-parcela";
import { garantirLancamentosFixos } from "../../../saidas/gerar";
import { INCLUSAO_PARCELA, montarParcela } from "../../../situacao";

export const metadata: Metadata = { title: "Lançamentos do mês — Método ZM" };

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const ABAS = ["recebimentos", "parcelas", "vendas", "saidas"] as const;
const TIPO = {
  baixa: { rotulo: "Baixa", cor: "positivo" },
  estorno: { rotulo: "Estorno", cor: "critico" },
  estorno_operadora: { rotulo: "Estorno da operadora", cor: "critico" },
} as const;

// Lançamentos de um mês do fluxo de caixa: o que explica cada coluna da
// linha — recebimentos (pela data), parcelas (pelo vencimento) e vendas
// (pelo fechamento) e, desde 04/12/2026, saídas pagas (pela data do pagamento).
export default async function LancamentosDoMes({ params, searchParams }: { params: Promise<{ ano: string; mes: string }>; searchParams: Promise<ParametrosBusca> }) {
  await exigirPermissao("gerir_financeiro");
  const p = await params;
  const ano = Number(p.ano);
  const mes = Number(p.mes);
  if (!Number.isInteger(ano) || ano < 2000 || ano > 2100 || !Number.isInteger(mes) || mes < 1 || mes > 12) notFound();
  const sp = await searchParams;
  const aba = opcao(sp, "aba", ABAS, "recebimentos");
  const caminho = `/financeiro/fluxo/${ano}/${mes}`;
  const params_ = { aba: aba === "recebimentos" ? undefined : aba };
  const hoje = hojeEmSaoPaulo();
  const periodo = { gte: new Date(Date.UTC(ano, mes - 1, 1)), lt: new Date(Date.UTC(ano, mes, 1)) };
  const anterior = mes === 1 ? { ano: ano - 1, mes: 12 } : { ano, mes: mes - 1 };
  const proximo = mes === 12 ? { ano: ano + 1, mes: 1 } : { ano, mes: mes + 1 };

  const ondeRecebimento = { cancelado_em: null, data: periodo, parcela: { cancelado_em: null, contrato: { cancelado_em: null } } };
  const ondeParcela = { cancelado_em: null, vencimento: periodo, contrato: { cancelado_em: null } };
  const ondeVenda = { cancelado_em: null, data_fechamento: periodo };

  // Resumo do mês: mesma conta da tabela anual.
  await garantirLancamentosFixos(hoje);
  const [recResumo, parcResumo, vendResumo, despesasMes] = await Promise.all([
    db.recebimento.findMany({ where: ondeRecebimento, select: { data: true, tipo: true, valor: true, valor_encargos: true, valor_liquido: true } }),
    db.parcela.findMany({ where: ondeParcela, select: { vencimento: true, valor: true, recebimentos: { where: { cancelado_em: null }, select: { tipo: true, valor: true } } } }),
    db.contrato.findMany({ where: ondeVenda, select: { data_fechamento: true, valor_vendido: true } }),
    db.despesa.findMany({
      where: { cancelado_em: null, OR: [{ pago_em: periodo }, { pago_em: null, pagamento_automatico: true, vencimento: periodo }] },
      orderBy: [{ vencimento: "asc" }, { id: "asc" }],
      include: { categoria: { select: { nome: true } } },
    }),
  ]);
  // Saídas do mês: pagas nele (a automática conta no vencimento, se já chegou).
  const saidasMes = despesasMes
    .map((x) => ({ x, pagamento: dataDoPagamento({ vencimento: x.vencimento, pagamentoAutomatico: x.pagamento_automatico, pagoEm: x.pago_em }, hoje) }))
    .filter((d) => d.pagamento && d.pagamento >= periodo.gte && d.pagamento < periodo.lt)
    .sort((a, b) => a.pagamento!.getTime() - b.pagamento!.getTime());
  const totalSaidas = saidasMes.reduce((t, d) => t.plus(d.x.valor.toFixed(2)), new Decimal(0));
  const resumo = fluxoAnual({
    ano,
    hoje,
    vendas: vendResumo.map((v) => ({ fechamento: v.data_fechamento, valor: v.valor_vendido.toFixed(2) })),
    recebimentos: recResumo.map((r) => ({ data: r.data, tipo: r.tipo, valor: r.valor.toFixed(2), encargos: r.valor_encargos.toFixed(2), liquido: r.valor_liquido ? r.valor_liquido.toFixed(2) : null })),
    parcelas: parcResumo.map((x) => ({
      vencimento: x.vencimento,
      valor: x.valor.toFixed(2),
      saldo: Decimal.max(0, new Decimal(x.valor.toFixed(2)).minus(recebidoDaParcela(x.recebimentos))).toFixed(2),
    })),
  }).meses[mes - 1]!;
  const contagem = { recebimentos: recResumo.length, parcelas: parcResumo.length, vendas: vendResumo.length, saidas: saidasMes.length };

  const total = contagem[aba];
  const totalPaginas = Math.max(1, Math.ceil(total / ITENS_POR_PAGINA));
  const atual = Math.min(pagina(sp), totalPaginas);
  const janela = { skip: (atual - 1) * ITENS_POR_PAGINA, take: ITENS_POR_PAGINA };
  const aqui = hrefCom(caminho, params_, { pagina: atual > 1 ? atual : undefined });

  const [recebimentos, parcelas, vendas, formas] = await Promise.all([
    aba === "recebimentos"
      ? db.recebimento.findMany({
          where: ondeRecebimento,
          orderBy: [{ data: "asc" }, { id: "asc" }],
          ...janela,
          include: {
            forma_pagamento: { select: { nome: true } },
            criador: { select: { nome: true } },
            parcela: {
              select: {
                tipo: true,
                numero: true,
                total: true,
                contrato_id: true,
                contrato: { select: { plano_nome: true, aluna: { select: { nome: true } } } },
                condicao_pagamento: { select: { forma_pagamento: { select: { nome: true } } } },
              },
            },
          },
        })
      : [],
    aba === "parcelas" ? db.parcela.findMany({ where: ondeParcela, orderBy: [{ vencimento: "asc" }, { id: "asc" }], ...janela, include: INCLUSAO_PARCELA }) : [],
    aba === "vendas"
      ? db.contrato.findMany({ where: ondeVenda, orderBy: [{ data_fechamento: "asc" }, { id: "asc" }], ...janela, select: { id: true, plano_nome: true, valor_vendido: true, data_fechamento: true, aluna: { select: { nome: true } } } })
      : [],
    aba === "parcelas" ? db.formaPagamento.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { ordem: "asc" }, select: { id: true, nome: true } }) : [],
  ]);

  const rotuloAba = { recebimentos: "Recebimentos", parcelas: "Parcelas com vencimento no mês", vendas: "Vendas fechadas", saidas: "Saídas pagas" };
  const numero = (v: Decimal, cor = "") => <span className={`tabular-nums ${v.isZero() ? "text-texto-terciario" : cor}`}>{v.isZero() ? "—" : formatarMoeda(v)}</span>;

  return (
    <>
      <Button variant="ghost" asChild className="mb-2 w-fit px-2">
        <Link href={`/financeiro/fluxo?anos=${ano}`}>
          <ChevronLeft /> Fluxo de caixa de {ano}
        </Link>
      </Button>
      <AbasFinanceiro atual="/financeiro/fluxo" />
      {/* Navegar entre os meses sem voltar ao fluxo (pedido de 04/12/2026); mantém a aba. */}
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" asChild>
          <Link href={hrefCom(`/financeiro/fluxo/${anterior.ano}/${anterior.mes}`, params_, {})} aria-label={`Mês anterior: ${MESES[anterior.mes - 1]} de ${anterior.ano}`} title={`${MESES[anterior.mes - 1]} de ${anterior.ano}`}>
            <ChevronLeft />
          </Link>
        </Button>
        <h1 className="min-w-56 text-center text-2xl font-semibold tracking-tight">
          {MESES[mes - 1]} de {ano}
        </h1>
        <Button variant="outline" size="icon" asChild>
          <Link href={hrefCom(`/financeiro/fluxo/${proximo.ano}/${proximo.mes}`, params_, {})} aria-label={`Próximo mês: ${MESES[proximo.mes - 1]} de ${proximo.ano}`} title={`${MESES[proximo.mes - 1]} de ${proximo.ano}`}>
            <ChevronRight />
          </Link>
        </Button>
        {(ano !== hoje.getUTCFullYear() || mes !== hoje.getUTCMonth() + 1) && (
          <Button variant="ghost" asChild>
            <Link href={hrefCom(`/financeiro/fluxo/${hoje.getUTCFullYear()}/${hoje.getUTCMonth() + 1}`, params_, {})}>Mês atual</Link>
          </Button>
        )}
      </div>
      <p className="mb-4 text-sm text-muted-foreground">Todos os lançamentos do mês que compõem a linha do fluxo de caixa.</p>

      <dl className="mb-4 grid grid-cols-2 gap-3 rounded-xl border bg-card shadow-xs p-4 text-sm sm:grid-cols-4 lg:grid-cols-8" aria-label="Resumo do mês">
        {(
          [
            ["Vendido", numero(resumo.vendido)],
            ["Previsto receber", numero(resumo.esperado)],
            ["Recebido", numero(resumo.recebidoBruto)],
            ["Taxas", numero(resumo.taxas)],
            ["Líquido", numero(resumo.liquido, "text-status-entregue")],
            ["A conferir", numero(resumo.aConferir, "text-status-semana7")],
            ["Saídas", numero(totalSaidas, "text-status-atrasada")],
            ["Saldo", (() => { const v = resumo.liquido.plus(resumo.aConferir).minus(totalSaidas); return numero(v, v.isNegative() ? "text-status-atrasada" : "text-status-entregue"); })()],
          ] as const
        ).map(([rotulo, valor]) => (
          <div key={rotulo}>
            <dt className="text-xs text-muted-foreground">{rotulo}</dt>
            <dd className="font-medium">{valor}</dd>
          </div>
        ))}
      </dl>

      <nav aria-label="Lançamentos" className="mb-4 flex flex-wrap gap-1 rounded-lg bg-secondary p-1 ring-1 ring-border ring-inset">
        {ABAS.map((a) => (
          <Link
            key={a}
            href={hrefCom(caminho, params_, { aba: a === "recebimentos" ? undefined : a, pagina: undefined })}
            aria-current={a === aba ? "page" : undefined}
            className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:shadow-sm aria-[current=page]:text-foreground sm:flex-none"
          >
            {rotuloAba[a]} <span className="tabular-nums">({contagem[a]})</span>
          </Link>
        ))}
      </nav>

      {total === 0 ? (
        <EstadoVazio
          titulo={`Nenhum lançamento em ${rotuloAba[aba].toLowerCase()}`}
          descricao={
            aba === "recebimentos"
              ? "Nenhuma baixa ou estorno com data neste mês."
              : aba === "parcelas"
                ? "Nenhuma parcela vence neste mês."
                : aba === "vendas"
                  ? "Nenhuma venda foi fechada neste mês."
                  : "Nenhuma despesa paga neste mês. Lance as saídas em Financeiro › Saídas."
          }
        />
      ) : aba === "recebimentos" ? (
        <ul className="flex flex-col gap-2">
          {recebimentos.map((r) => {
            const t = TIPO[r.tipo];
            const parcela = r.parcela;
            const rotulo =
              parcela.tipo === "cobranca_estorno"
                ? "Cobrança de estorno"
                : parcela.tipo === "entrada_unica"
                  ? `${parcela.condicao_pagamento.forma_pagamento.nome} · entrada única`
                  : `${parcela.condicao_pagamento.forma_pagamento.nome} · ${parcela.numero}/${parcela.total}`;
            const sinal = r.tipo === "baixa" ? "" : "− ";
            return (
              <li key={r.id} className="flex flex-col gap-2 rounded-xl border bg-card shadow-xs p-4 md:flex-row md:items-center" data-recebimento={r.tipo}>
                <div className="w-24 shrink-0 tabular-nums">{formatarDiaCalendario(r.data)}</div>
                <div className="min-w-0 flex-1">
                  <Link href={comRetorno(`/contratos/${parcela.contrato_id}`, aqui)} className="font-medium hover:underline">
                    {parcela.contrato.aluna.nome}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {parcela.contrato.plano_nome} · {rotulo} · pago em {r.forma_pagamento.nome}
                    {r.automatico ? " · quitação na origem" : ` · por ${r.criador.nome}`}
                  </p>
                  {r.justificativa && <p className="mt-1 text-sm text-muted-foreground">Motivo: {r.justificativa}</p>}
                </div>
                <Badge variant={t.cor} className="w-fit shrink-0">
                  {t.rotulo}
                </Badge>
                <dl className="grid shrink-0 grid-cols-3 gap-3 text-sm md:w-72">
                  <div>
                    <dt className="text-xs text-muted-foreground">Valor</dt>
                    <dd className="tabular-nums">
                      {sinal}
                      {formatarMoeda(r.valor)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Encargos</dt>
                    <dd className="tabular-nums">{new Decimal(r.valor_encargos.toFixed(2)).isZero() ? "—" : `${sinal}${formatarMoeda(r.valor_encargos)}`}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Líquido</dt>
                    <dd className="tabular-nums">{r.valor_liquido ? `${sinal}${formatarMoeda(r.valor_liquido)}` : <span className="text-status-semana7">a conferir</span>}</dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      ) : aba === "parcelas" ? (
        <ul className="flex flex-col gap-2">
          {parcelas.map((x) => {
            const v = montarParcela(x, hoje);
            return <LinhaParcela key={v.id} parcela={v} formas={formas} href={comRetorno(`/contratos/${v.contratoId}`, aqui)} />;
          })}
        </ul>
      ) : aba === "saidas" ? (
        <ul className="flex flex-col gap-2">
          {saidasMes.slice(janela.skip, janela.skip + janela.take).map(({ x, pagamento }) => (
            <li key={x.id} className="flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-xs sm:flex-row sm:items-center" data-saida={x.id}>
              <div className="w-24 shrink-0 tabular-nums">{formatarDiaCalendario(pagamento!)}</div>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{x.descricao}</p>
                <p className="text-sm text-muted-foreground">
                  {x.categoria.nome} · {x.pagamento_automatico ? "automático no vencimento" : "pagamento manual"}
                  {x.despesa_fixa_id ? " · despesa fixa" : ""}
                </p>
              </div>
              <span className="tabular-nums">{formatarMoeda(x.valor)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col gap-2">
          {vendas.map((v) => (
            <li key={v.id} className="flex flex-col gap-2 rounded-xl border bg-card shadow-xs p-4 sm:flex-row sm:items-center" data-venda={v.id}>
              <div className="w-24 shrink-0 tabular-nums">{formatarDiaCalendario(v.data_fechamento)}</div>
              <div className="min-w-0 flex-1">
                <Link href={comRetorno(`/contratos/${v.id}`, aqui)} className="font-medium hover:underline">
                  {v.aluna.nome}
                </Link>
                <p className="text-sm text-muted-foreground">{v.plano_nome}</p>
              </div>
              <div className="text-sm">
                <span className="text-xs text-muted-foreground">Valor vendido </span>
                <span className="tabular-nums">{formatarMoeda(v.valor_vendido)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Paginacao caminho={caminho} params={params_} atual={atual} totalPaginas={totalPaginas} total={total} rotuloItens={["lançamento", "lançamentos"]} />
    </>
  );
}
