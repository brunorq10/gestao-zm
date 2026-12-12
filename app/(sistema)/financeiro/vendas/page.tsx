import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Download } from "lucide-react";
import Decimal from "decimal.js";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { LimiteLinhas } from "@/components/estrutura/limite-linhas";
import { PontoSituacao, type CorSituacao } from "@/components/estrutura/linha-do-tempo";
import { Paginacao } from "@/components/estrutura/paginacao";
import { Button } from "@/components/ui/button";
import { exigirPermissao } from "@/lib/auth/sessao";
import { formatarDiaCalendario, formatarMoeda } from "@/lib/formatacao";
import { hrefCom, ITENS_POR_PAGINA, pagina, type ParametrosBusca } from "@/lib/listagem";
import { vendasPorMes, type LinhaMes } from "@/lib/regras/vendas-por-mes";
import type { ResumoFinanceiro } from "@/lib/regras/resumo-financeiro";
import { comRetorno } from "@/lib/retorno";
import { MESES_LONGOS, pct, SeletorAnos } from "@/components/indicadores/componentes";
import { anosNaUrl, rotuloAnos } from "@/lib/regras/periodo-anos";
import { AbasFinanceiro } from "../abas";
import { carregarVendas, ROTULO_SITUACAO_VENDA } from "./dados";
import { FiltrosVendas } from "./filtros-vendas";

export const metadata: Metadata = { title: "Vendas — Método ZM" };

const CAMINHO = "/financeiro/vendas";
const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

const SITUACAO: Record<ResumoFinanceiro["situacao"], { cor: CorSituacao; rotulo: string }> = {
  quitado: { cor: "positivo", rotulo: ROTULO_SITUACAO_VENDA.quitado },
  em_dia: { cor: "neutro", rotulo: ROTULO_SITUACAO_VENDA.em_dia },
  em_atraso: { cor: "critico", rotulo: ROTULO_SITUACAO_VENDA.em_atraso },
  sem_parcelas: { cor: "vazio", rotulo: ROTULO_SITUACAO_VENDA.sem_parcelas },
};

// Controle de vendas (pedido de 30/11/2026): tudo o que foi vendido no
// período — por mês, por plano e por forma de pagamento — e cada venda com
// quem comprou, quando, como pagou e quanto já entrou. Mesmos cálculos dos
// Indicadores (lib/regras/indicadores-vendas) e do "Por aluna"
// (lib/regras/resumo-financeiro): os números batem entre as telas.
export default async function ControleDeVendas({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  await exigirPermissao("gerir_financeiro");
  const sp = await searchParams;
  // Consulta, filtros e cálculos em ./dados — os mesmos da exportação em CSV.
  const { anoAtual, primeiroAno, anos, mes, filtro, params, opcoesPlano, opcoesForma, filtradas, i } = await carregarVendas(sp);

  // Auditoria de 04/12/2026: cartões, tabela Por mês, linhas e CSV na mesma
  // base — as vendas da seleção (lib/regras/vendas-por-mes). Recebido = tudo o
  // que entrou destas vendas (principal + multa/juros − estornos), pela data do
  // pagamento; a receber = saldo das parcelas, pelo vencimento.
  const porMes = vendasPorMes(anos, filtradas.map((v) => v.porMes));
  const recebido = porMes.total.recebido;
  const falta = porMes.total.aReceber;
  const vencido = filtradas.reduce((s, v) => s.plus(v.financeiro.vencido), new Decimal(0));

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / ITENS_POR_PAGINA));
  const atual = Math.min(pagina(sp), totalPaginas);
  const linhas = filtradas.slice((atual - 1) * ITENS_POR_PAGINA, atual * ITENS_POR_PAGINA);
  const retorno = hrefCom(CAMINHO, params, { pagina: atual > 1 ? atual : undefined });
  const linkPeriodo = (as: number[], m: number | null) => hrefCom(CAMINHO, params, { anos: anosNaUrl(as, anoAtual), mes: as.length === 1 ? (m ?? undefined) : undefined, pagina: undefined });
  const disponiveis = Array.from({ length: anoAtual - primeiroAno + 1 }, (_, k) => primeiroAno + k);
  const com = (troca: Record<string, string | number | undefined>) => hrefCom(CAMINHO, params, { ...troca, pagina: undefined });
  const titulo = mes ? `${MESES_LONGOS[mes - 1]} de ${anos[0]}` : rotuloAnos(anos);

  return (
    <>
      <CabecalhoPagina naBarraSuperior titulo="Financeiro">
        <Button variant="outline" asChild>
          <a href={hrefCom(`${CAMINHO}/exportar`, params, {})} download>
            <Download /> Exportar
          </a>
        </Button>
      </CabecalhoPagina>
      <AbasFinanceiro atual="/financeiro/vendas" />

      <SeletorAnos anos={anos} disponiveis={disponiveis} mes={mes} link={linkPeriodo} padrao={anoAtual} />
      <FiltrosVendas caminho={CAMINHO} params={params} planos={opcoesPlano} formas={opcoesForma} />

      <h2 className="sr-only">Vendas de {titulo}</h2>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-5">
        <Cartao titulo={`Vendas · ${titulo}`} valor={String(i.quantidade)} detalhe={`${i.novas} ${i.novas === 1 ? "nova" : "novas"} · ${i.renovacoes} ${i.renovacoes === 1 ? "renovação" : "renovações"}`} />
        <Cartao titulo="Valor vendido" valor={formatarMoeda(i.vendido)} detalhe={`total a pagar pelos alunos: ${formatarMoeda(i.pagoAluna)}`} />
        <Cartao titulo="Ticket médio" valor={formatarMoeda(i.ticket)} detalhe="valor vendido ÷ vendas" />
        <Cartao titulo="Recebido" valor={formatarMoeda(recebido)} detalhe="com multa e juros, até hoje" cor="text-status-entregue" />
        <Cartao
          titulo="A receber"
          valor={formatarMoeda(falta)}
          detalhe={vencido.isZero() ? "nada vencido" : `${formatarMoeda(vencido)} vencido`}
          corDetalhe={vencido.isZero() ? "" : "font-medium text-status-atrasada"}
        />
      </div>

      {!mes && filtradas.length > 0 && <PorMes anos={anos} dados={porMes} link={(a, m) => hrefCom(CAMINHO, params, { anos: String(a), mes: m, pagina: undefined })} />}

      {filtradas.length > 0 && (
        <div className="mb-6 grid gap-3 lg:grid-cols-2">
          <Resumo titulo="Por plano" colunas={["Plano", "Vendas", "Valor"]}>
            {i.porPlano.map((g) => (
              <LinhaResumo key={g.nome} href={com({ plano: g.nome })} rotulo={g.nome} quantidade={g.quantidade} valor={formatarMoeda(g.valor)} participacao={g.participacao} ativo={filtro.plano === g.nome} />
            ))}
          </Resumo>
          <Resumo titulo="Por forma de pagamento" colunas={["Forma", "Usos", "Valor"]}>
            {i.porForma.map((g) => (
              <LinhaResumo key={g.nome} href={com({ forma: g.nome })} rotulo={g.nome} quantidade={g.quantidade} valor={formatarMoeda(g.valor)} participacao={g.participacao} ativo={filtro.forma === g.nome} />
            ))}
          </Resumo>
        </div>
      )}

      {linhas.length === 0 ? (
        <EstadoVazio titulo="Nenhuma venda" descricao={`Não há vendas em ${titulo.toLowerCase()} com estes filtros. Escolha outro período ou limpe os filtros.`} />
      ) : (
        <>
          <LimiteLinhas linhas={7} className="hidden overflow-clip rounded-xl border bg-card shadow-xs lg:block">
            <table className="w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-left">
                  {["Data", "Aluno", "Plano", "Tipo", "Pagamento", "Vendido", "Recebido", "Situação"].map((r) => (
                    <th key={r} className={`sticky top-0 z-10 border-b px-3 py-2.5 font-medium whitespace-nowrap first:pl-4 ${r === "Vendido" || r === "Recebido" ? "text-right" : ""}`}>
                      {r}
                    </th>
                  ))}
                  <th className="sticky top-0 z-10 w-10 border-b" />
                </tr>
              </thead>
              <tbody>
                {linhas.map(({ c, venda, financeiro, recebido: recebidoDaVenda }) => {
                  const href = comRetorno(`/contratos/${c.id}`, retorno);
                  const td = "border-b px-3 py-3 transition-colors group-last:border-0 group-hover:bg-accent first:pl-4";
                  const s = SITUACAO[financeiro.situacao];
                  return (
                    <tr key={c.id} className="group" data-venda={c.id}>
                      <td className={`${td} whitespace-nowrap tabular-nums`}>{formatarDiaCalendario(c.data_fechamento)}</td>
                      <td className={`${td} whitespace-nowrap`}>
                        <Link href={href} className="font-medium hover:underline">
                          {c.aluna.nome}
                        </Link>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>{venda.plano}</td>
                      <td className={`${td} whitespace-nowrap text-muted-foreground`}>{venda.renovacao ? "Renovação" : "Nova"}</td>
                      <td className={`${td} min-w-44`}>
                        <span className="flex flex-col gap-0.5 leading-snug">
                          {venda.partes.map((p, k) => (
                            <span key={k}>
                              {p.forma}
                              {p.parcelas > 1 && <span className="text-muted-foreground"> · {p.parcelas}x</span>}
                              {venda.partes.length > 1 && <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums"> · {formatarMoeda(new Decimal(p.valor))}</span>}
                            </span>
                          ))}
                        </span>
                      </td>
                      <td className={`${td} text-right whitespace-nowrap tabular-nums font-medium`}>{formatarMoeda(new Decimal(venda.vendido))}</td>
                      <td className={`${td} text-right whitespace-nowrap tabular-nums`}>{formatarMoeda(recebidoDaVenda)}</td>
                      <td className={`${td} whitespace-nowrap`}>
                        <PontoSituacao cor={s.cor}>{s.rotulo}</PontoSituacao>
                        {financeiro.situacao === "em_atraso" && <span className="block pl-4 text-xs text-status-atrasada">há {dias(financeiro.diasAtraso)}</span>}
                      </td>
                      <td className="border-b transition-colors group-last:border-0 group-hover:bg-accent">
                        <Link href={href} aria-label={`Abrir venda de ${c.aluna.nome}`} className="flex min-h-11 items-center justify-center">
                          <ChevronRight className="size-4 text-texto-terciario" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </LimiteLinhas>

          <ul className="flex flex-col gap-2 lg:hidden">
            {linhas.map(({ c, venda, financeiro }) => {
              const s = SITUACAO[financeiro.situacao];
              return (
                <li key={c.id}>
                  <Link href={comRetorno(`/contratos/${c.id}`, retorno)} className="flex min-h-11 items-center gap-3 rounded-xl border bg-card p-4 shadow-xs transition-colors hover:bg-accent">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-medium">{c.aluna.nome}</p>
                        <p className="text-sm font-medium tabular-nums">{formatarMoeda(new Decimal(venda.vendido))}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatarDiaCalendario(c.data_fechamento)} · {venda.plano} · {venda.renovacao ? "renovação" : "nova"}
                      </p>
                      <p className="text-xs text-muted-foreground">{venda.partes.map((p) => `${p.forma}${p.parcelas > 1 ? ` ${p.parcelas}x` : ""}`).join(" + ")}</p>
                      <div className="mt-1.5">
                        <PontoSituacao cor={s.cor}>{s.rotulo}</PontoSituacao>
                      </div>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-texto-terciario" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <Paginacao caminho={CAMINHO} params={params} atual={atual} totalPaginas={totalPaginas} total={filtradas.length} rotuloItens={["venda", "vendas"]} />
    </>
  );
}

function Cartao({ titulo, valor, detalhe, cor = "", corDetalhe = "" }: { titulo: string; valor: string; detalhe: string; cor?: string; corDetalhe?: string }) {
  return (
    <div className="min-w-0 rounded-xl border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
      <p className="truncate text-xs text-muted-foreground">{titulo}</p>
      <p className={`mt-0.5 text-base font-semibold tracking-tight whitespace-nowrap tabular-nums sm:text-xl ${cor}`}>{valor}</p>
      <p className={`truncate text-xs text-texto-terciario ${corDetalhe}`}>{detalhe}</p>
    </div>
  );
}

function Resumo({ titulo, colunas, children }: { titulo: string; colunas: [string, string, string]; children: React.ReactNode }) {
  return (
    <section className="overflow-clip rounded-xl border bg-card shadow-xs">
      <h3 className="px-4 pt-3 pb-2 text-sm font-semibold">{titulo}</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left">
            <th className="px-4 py-1.5 font-medium">{colunas[0]}</th>
            <th className="px-2 py-1.5 text-right font-medium">{colunas[1]}</th>
            <th className="px-4 py-1.5 text-right font-medium">{colunas[2]}</th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </section>
  );
}

/** Linha clicável: filtra a tela por aquele mês, plano ou forma. */
function LinhaResumo({ href, rotulo, quantidade, valor, participacao, ativo = false }: { href: string; rotulo: string; quantidade: number; valor: string; participacao?: number; ativo?: boolean }) {
  return (
    <tr className={`border-t ${ativo ? "bg-primary/5" : "hover:bg-accent"}`}>
      <td className="px-4 py-1.5">
        <Link href={href} scroll={false} className={`hover:underline ${ativo ? "font-medium text-primary" : ""}`}>
          {rotulo}
        </Link>
      </td>
      <td className="px-2 py-1.5 text-right tabular-nums text-muted-foreground">{quantidade}</td>
      <td className="px-4 py-1.5 text-right whitespace-nowrap tabular-nums" title={participacao !== undefined ? `${pct.format(participacao)}% do valor vendido` : undefined}>
        {valor}
      </td>
    </tr>
  );
}

const temMovimento = (m: LinhaMes) => m.quantidade > 0 || !m.recebido.isZero() || !m.aReceber.isZero();

/** Vendido × recebido mês a mês das vendas da seleção; o total é igual aos cartões. */
function PorMes({ anos, dados, link }: { anos: number[]; dados: ReturnType<typeof vendasPorMes>; link: (ano: number, mes: number) => string }) {
  const varios = anos.length > 1;
  const ticket = (valor: Decimal, n: number) => (n === 0 ? "—" : formatarMoeda(valor.dividedBy(n).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)));
  const num = "px-4 py-1.5 text-right whitespace-nowrap tabular-nums";
  const linhas: Array<{ chave: string; rotulo: React.ReactNode; m: LinhaMes }> = [
    ...(temMovimento(dados.antes) ? [{ chave: "antes", rotulo: <span className="text-muted-foreground">Antes de {anos[0]}</span>, m: dados.antes }] : []),
    ...dados.meses.flatMap((m) =>
      temMovimento(m)
        ? [
            {
              chave: `${m.ano}-${m.mes}`,
              rotulo: (
                <Link href={link(m.ano, m.mes)} scroll={false} className="hover:underline">
                  {MESES_LONGOS[m.mes - 1]}
                  {varios ? `/${m.ano}` : ""}
                </Link>
              ),
              m,
            },
          ]
        : [],
    ),
    ...(temMovimento(dados.entre) ? [{ chave: "entre", rotulo: <span className="text-muted-foreground">Anos não escolhidos</span>, m: dados.entre }] : []),
    ...(temMovimento(dados.depois) ? [{ chave: "depois", rotulo: <span className="text-muted-foreground">Depois de {anos[anos.length - 1]}</span>, m: dados.depois }] : []),
  ];
  return (
    <section className="mb-3 overflow-clip rounded-xl border bg-card shadow-xs" data-por-mes>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 pt-3 pb-2">
        <h3 className="text-sm font-semibold">Por mês — vendido × recebido</h3>
        <p className="text-xs text-texto-terciario">Das vendas desta seleção. Recebido: pela data do pagamento, com multa e juros. A receber: saldo das parcelas, pelo vencimento.</p>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left">
            <th className="px-4 py-1.5 font-medium">Mês</th>
            <th className="px-4 py-1.5 text-right font-medium">Vendas</th>
            <th className="px-4 py-1.5 text-right font-medium">Vendido</th>
            <th className="px-4 py-1.5 text-right font-medium">Ticket médio</th>
            <th className="px-4 py-1.5 text-right font-medium">A receber</th>
            <th className="px-4 py-1.5 text-right font-medium">Recebido</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map(({ chave, rotulo, m }) => (
            <tr key={chave} className="border-t hover:bg-accent">
              <td className="px-4 py-1.5">{rotulo}</td>
              <td className={`${num} text-muted-foreground`}>{m.quantidade}</td>
              <td className={num}>{formatarMoeda(m.vendido)}</td>
              <td className={num}>{ticket(m.vendido, m.quantidade)}</td>
              <ColunaAReceber aReceber={m.aReceber} classe={num} />
              <td className={`${num} text-status-entregue`}>{formatarMoeda(m.recebido)}</td>
            </tr>
          ))}
          <tr className="border-t bg-muted/60 font-semibold">
            <td className="px-4 py-2">Total</td>
            <td className={num}>{dados.total.quantidade}</td>
            <td className={num}>{formatarMoeda(dados.total.vendido)}</td>
            <td className={num}>{ticket(dados.total.vendido, dados.total.quantidade)}</td>
            <ColunaAReceber aReceber={dados.total.aReceber} classe={num} />
            <td className={`${num} text-status-entregue`}>{formatarMoeda(dados.total.recebido)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}

/** Saldo em aberto das parcelas que vencem no mês (a vencer + vencido). */
function ColunaAReceber({ aReceber, classe }: { aReceber: Decimal; classe: string }) {
  return <td className={`${classe} ${aReceber.isZero() ? "text-texto-terciario" : ""}`}>{aReceber.isZero() ? "—" : formatarMoeda(aReceber)}</td>;
}
