import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import Decimal from "decimal.js";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { LimiteLinhas } from "@/components/estrutura/limite-linhas";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarMoeda, hojeEmSaoPaulo } from "@/lib/formatacao";
import type { ParametrosBusca } from "@/lib/listagem";
import { fluxoAnual, type MesFluxo } from "@/lib/regras/fluxo";
import { saidasPorMes } from "@/lib/regras/despesas";
import { anosNaUrl, intervalosDosAnos, lerAnos, rotuloAnos } from "@/lib/regras/periodo-anos";
import { hrefCom } from "@/lib/listagem";
import { SeletorAnos } from "@/components/indicadores/componentes";
import { AbasFinanceiro } from "../abas";
import { garantirLancamentosFixos } from "../saidas/gerar";
import { recebidoDaParcela } from "../calculo";
import { GraficoFluxo, type PontoFluxo } from "./grafico-fluxo";

export const metadata: Metadata = { title: "Fluxo de caixa — Método ZM" };

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_LONGOS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

// Fluxo de caixa anual: entradas (decisão de 29/09/2026) e, desde 04/12/2026,
// as saídas (despesas pagas). Entradas do gráfico e do saldo = líquido na
// conta (o recebido ainda sem líquido conferido entra pelo bruto até a
// conferência). Saídas = despesas pagas, pela data do pagamento.
export default async function FluxoDeCaixa({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  await exigirPermissao("gerir_financeiro");
  const hoje = hojeEmSaoPaulo();
  const anoAtual = hoje.getUTCFullYear();

  // Anos com algum dado (vendas e vencimentos), sempre incluindo o atual.
  const [limVendas, limParcelas] = await Promise.all([
    db.contrato.aggregate({ where: { cancelado_em: null }, _min: { data_fechamento: true } }),
    db.parcela.aggregate({ where: { cancelado_em: null, contrato: { cancelado_em: null } }, _min: { vencimento: true }, _max: { vencimento: true } }),
  ]);
  const primeiroAno = Math.min(anoAtual, limVendas._min.data_fechamento?.getUTCFullYear() ?? anoAtual, limParcelas._min.vencimento?.getUTCFullYear() ?? anoAtual);
  const ultimoAno = Math.max(anoAtual, limParcelas._max.vencimento?.getUTCFullYear() ?? anoAtual);
  // Um ou mais anos, somados (04/12/2026).
  const anos = lerAnos(await searchParams, primeiroAno, ultimoAno, anoAtual);
  const varios = anos.length > 1;
  const periodos = intervalosDosAnos(anos);
  const em = (campo: string) => periodos.map((p) => ({ [campo]: p }));
  await garantirLancamentosFixos(hoje);
  const [vendas, recebimentos, parcelas, despesas] = await Promise.all([
    db.contrato.findMany({ where: { cancelado_em: null, OR: em("data_fechamento") }, select: { data_fechamento: true, valor_vendido: true } }),
    db.recebimento.findMany({
      where: { cancelado_em: null, OR: em("data"), parcela: { cancelado_em: null, contrato: { cancelado_em: null } } },
      select: { data: true, tipo: true, valor: true, valor_encargos: true, valor_liquido: true },
    }),
    db.parcela.findMany({
      where: { cancelado_em: null, OR: em("vencimento"), contrato: { cancelado_em: null } },
      select: { vencimento: true, valor: true, recebimentos: { where: { cancelado_em: null }, select: { tipo: true, valor: true } } },
    }),
    db.despesa.findMany({
      where: { cancelado_em: null, OR: [...em("vencimento"), ...em("pago_em")] },
      select: { vencimento: true, pagamento_automatico: true, pago_em: true, valor: true },
    }),
  ]);
  const despesasCalc = despesas.map((d) => ({ vencimento: d.vencimento, pagamentoAutomatico: d.pagamento_automatico, pagoEm: d.pago_em, valor: d.valor.toFixed(2) }));
  const porAno = anos.map((ano) => ({
    ano,
    fluxo: fluxoAnual({
      ano,
      hoje,
      vendas: vendas.map((v) => ({ fechamento: v.data_fechamento, valor: v.valor_vendido.toFixed(2) })),
      recebimentos: recebimentos.map((r) => ({
        data: r.data,
        tipo: r.tipo,
        valor: r.valor.toFixed(2),
        encargos: r.valor_encargos.toFixed(2),
        liquido: r.valor_liquido ? r.valor_liquido.toFixed(2) : null,
      })),
      parcelas: parcelas.map((p) => ({
        vencimento: p.vencimento,
        valor: p.valor.toFixed(2),
        saldo: Decimal.max(0, new Decimal(p.valor.toFixed(2)).minus(recebidoDaParcela(p.recebimentos))).toFixed(2),
      })),
    }),
    saidas: saidasPorMes(ano, despesasCalc, hoje),
  }));
  const linhas = porAno.flatMap(({ ano, fluxo, saidas }) => fluxo.meses.map((m, i) => ({ ano, m, saidas: saidas.meses[i]!.pago })));
  const somar = <K extends string>(lista: Array<Record<K, Decimal>>, chaves: readonly K[]) =>
    Object.fromEntries(chaves.map((k) => [k, lista.reduce((t, x) => t.plus(x[k]), new Decimal(0))])) as Record<K, Decimal>;
  const total = somar(
    porAno.map((x) => x.fluxo.total),
    ["vendido", "recebidoBruto", "liquido", "aConferir", "taxas", "esperado", "aReceber", "vencido"] as const,
  );
  const saidas = { total: somar(porAno.map((x) => x.saidas.total), ["pago", "aPagar"] as const) };
  const periodoTexto = rotuloAnos(anos);
  const doPeriodo = varios ? "no período" : "no ano";

  const mesAtual = hoje.getUTCMonth() + 1;
  const altura = (v: Decimal) => Number(v.toFixed(2)); // só para desenhar a barra
  const pontos: PontoFluxo[] = linhas.map(({ ano, m, saidas: sai }) => {
    const e = entradasDo(m);
    return { mes: varios ? `${MESES[m.mes - 1]}/${String(ano).slice(2)}` : MESES[m.mes - 1]!, entradas: altura(e), saidas: altura(sai), texto: { entradas: formatarMoeda(e), saidas: formatarMoeda(sai), saldo: formatarMoeda(e.minus(sai)) } };
  });
  const entradasAno = entradasDo(total);
  const saldoAno = entradasAno.minus(saidas.total.pago);
  const semDados = total.vendido.isZero() && total.recebidoBruto.isZero() && total.esperado.isZero() && saidas.total.pago.isZero() && saidas.total.aPagar.isZero();

  return (
    <>
      <CabecalhoPagina naBarraSuperior titulo="Financeiro" />
      <AbasFinanceiro atual="/financeiro/fluxo" />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Fluxo de caixa de {periodoTexto}</h2>
          <p className="text-sm text-muted-foreground">
            Entradas e saídas pela data do pagamento; previsto receber, a receber e vencido pelo vencimento das parcelas.
          </p>
        </div>

      </div>

      <SeletorAnos
        anos={anos}
        disponiveis={Array.from({ length: ultimoAno - primeiroAno + 1 }, (_, k) => primeiroAno + k)}
        mes={null}
        comMeses={false}
        padrao={anoAtual}
        link={(as) => hrefCom("/financeiro/fluxo", {}, { anos: anosNaUrl(as, anoAtual) })}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {/* Pedido de 04/12/2026: cartões sem explicação; Saídas e Saldo no fim.
            Saldo = Entradas no ano − Saídas no ano (os dois cartões ao lado). */}
        <Indicador titulo={`Vendido ${doPeriodo}`} valor={formatarMoeda(total.vendido)} />
        <Indicador titulo={`Entradas ${doPeriodo}`} valor={formatarMoeda(entradasAno)} cor="text-status-entregue" />
        <Indicador titulo={`A receber ${doPeriodo}`} valor={formatarMoeda(total.aReceber)} />
        <Indicador
          titulo="Vencido em aberto"
          valor={formatarMoeda(total.vencido)}
          cor={total.vencido.isZero() ? "" : "text-status-atrasada"}
          href={total.vencido.isZero() ? undefined : "/financeiro?filtro=vencidas"}
        />
        <Indicador titulo={`Saídas ${doPeriodo}`} valor={formatarMoeda(saidas.total.pago)} cor={saidas.total.pago.isZero() ? "" : "text-status-atrasada"} href="/financeiro/saidas" />
        <Indicador titulo="Saldo" valor={formatarMoeda(saldoAno)} cor={corSaldo(saldoAno)} />
      </div>

      {semDados ? (
        <div className="rounded-xl border bg-card shadow-xs p-6 text-center">
          <p className="font-medium">Nenhum movimento em {periodoTexto}</p>
          <p className="mt-1 text-sm text-muted-foreground">O fluxo nasce das vendas, das baixas e das saídas registradas. Escolha outro ano acima.</p>
        </div>
      ) : (
        <>
          <section aria-labelledby="grafico" className="mb-4 rounded-xl border bg-card shadow-xs p-4">
            <h3 id="grafico" className="mb-3 text-sm font-semibold">
              Entradas × saídas por mês
            </h3>
            <GraficoFluxo pontos={pontos} />
          </section>

          <section aria-labelledby="tabela-fluxo" className="rounded-xl border bg-card shadow-xs">
            <h3 id="tabela-fluxo" className="px-4 pt-4 text-sm font-semibold">
              Mês a mês <span className="font-normal text-texto-terciario">— clique no mês para ver os lançamentos</span>
            </h3>
            <LimiteLinhas linhas={5} className="mx-2 mt-2 mb-2 overflow-x-auto">
              <table className="w-full min-w-[640px] table-fixed text-sm">
                <colgroup>
                  <col className="w-40" />
                  <col span={5} />
                </colgroup>
                {/* Cabeçalho e total fixos e diferenciados (pedido de 30/11/2026). */}
                <thead className="[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-secondary [&_th]:font-semibold [&_th]:text-foreground/70 [&_th]:shadow-[inset_0_-2px_0_var(--border)]">
                  <tr className="text-right text-xs">
                    <th className="px-2 py-2 text-left font-medium">Mês</th>
                    <th className="px-2 py-2 font-medium">Vendido</th>
                    <th className="px-2 py-2 font-medium">Previsto receber</th>
                    <th className="px-2 py-2 font-medium">Entradas</th>
                    <th className="px-2 py-2 font-medium">Saídas</th>
                    <th className="px-2 py-2 font-medium">Saldo</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {linhas.map(({ ano, m, saidas: sai }) => (
                    <LinhaMes
                      key={`${ano}-${m.mes}`}
                      m={m}
                      saidas={sai}
                      rotulo={`${MESES_LONGOS[m.mes - 1]}${varios ? `/${ano}` : ""}`}
                      atual={ano === anoAtual && m.mes === mesAtual}
                      href={`/financeiro/fluxo/${ano}/${m.mes}`}
                    />
                  ))}
                </tbody>
                {/* Total fixo embaixo, com a mesma formatação do cabeçalho. */}
                <tfoot className="[&_td]:sticky [&_td]:bottom-0 [&_td]:z-10 [&_td]:bg-secondary [&_td]:shadow-[inset_0_2px_0_var(--border)] [&_th]:sticky [&_th]:bottom-0 [&_th]:z-10 [&_th]:bg-secondary [&_th]:shadow-[inset_0_2px_0_var(--border)]">
                  <LinhaMes m={{ mes: 0, ...total }} saidas={saidas.total.pago} rotulo={`Total ${periodoTexto}`} total />
                </tfoot>
              </table>
            </LimiteLinhas>
          </section>
        </>
      )}
    </>
  );
}

function Indicador({ titulo, valor, cor = "", href }: { titulo: string; valor: string; cor?: string; href?: string }) {
  const conteudo = (
    <>
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={`mt-1.5 text-xl font-semibold tracking-tight tabular-nums 2xl:text-2xl ${cor}`}>{valor}</p>
    </>
  );
  return href ? (
    <Link href={href} className="rounded-xl border bg-card shadow-xs p-4 transition-colors hover:bg-accent">
      {conteudo}
    </Link>
  ) : (
    <div className="rounded-xl border bg-card shadow-xs p-4">{conteudo}</div>
  );
}

/** Saldo: verde se positivo, vermelho se negativo (pedido de 04/12/2026). */
const corSaldo = (v: Decimal) => (v.isNegative() ? "text-status-atrasada" : v.isZero() ? "" : "text-status-entregue");
/** Entradas = líquido na conta (o ainda sem líquido conferido, pelo bruto). */
const entradasDo = (m: { liquido: Decimal; aConferir: Decimal }) => m.liquido.plus(m.aConferir);

/**
 * Previsto receber = parcelas com vencimento no mês; entradas = líquido na conta
 * (mesma base do cartão e do saldo — decisão de 04/12/2026); saídas = despesas pagas.
 */
function LinhaMes({ m, saidas, rotulo, atual = false, total = false, href }: { m: MesFluxo; saidas: Decimal; rotulo: string; atual?: boolean; total?: boolean; href?: string }) {
  const c = (v: Decimal, classe = "") => <td className={`px-2 py-2 text-right ${v.isZero() ? "text-texto-terciario" : classe}`}>{v.isZero() ? "—" : formatarMoeda(v)}</td>;
  return (
    <tr className={total ? "font-semibold" : `border-b last:border-0 ${atual ? "bg-primary/10" : ""}`} aria-current={atual ? "date" : undefined} data-mes={total ? "total" : m.mes}>
      <th scope="row" className={`px-2 py-2 text-left ${total ? "font-semibold" : "font-normal"}`}>
        {href ? (
          <Link href={href} className="inline-flex min-h-11 items-center gap-1 underline-offset-4 hover:underline" aria-label={`Lançamentos de ${rotulo}`}>
            {rotulo}
            <ChevronRight className="size-3.5 text-texto-terciario" aria-hidden />
          </Link>
        ) : (
          rotulo
        )}
        {atual && <span className="ml-2 text-xs text-primary">mês atual</span>}
      </th>
      {c(m.vendido)}
      {c(m.esperado)}
      {c(entradasDo(m), "text-status-entregue")}
      {c(saidas, "text-status-atrasada")}
      {c(entradasDo(m).minus(saidas), corSaldo(entradasDo(m).minus(saidas)))}
    </tr>
  );
}
