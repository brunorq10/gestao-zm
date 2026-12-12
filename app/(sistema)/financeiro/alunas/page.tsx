import type { Metadata } from "next";
import Link from "next/link";
import { Download, Search } from "lucide-react";
import Decimal from "decimal.js";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { PontoSituacao, type CorSituacao } from "@/components/estrutura/linha-do-tempo";
import { Paginacao } from "@/components/estrutura/paginacao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { COR_ESTADO, ROTULO_ESTADO } from "@/lib/estado-contrato";
import { formatarMoeda, hojeEmSaoPaulo } from "@/lib/formatacao";
import { hrefCom, ITENS_POR_PAGINA, pagina, type ParametrosBusca } from "@/lib/listagem";
import type { ResumoFinanceiro } from "@/lib/regras/resumo-financeiro";
import { comRetorno } from "@/lib/retorno";
import { AbasFinanceiro } from "../abas";
import { AcoesParcela } from "../acoes-parcela";
import { INCLUSAO_PARCELA, montarParcela, type ParcelaVisao } from "../situacao";
import { carregarFinanceiroPorAluna, FILTROS, ROTULO_SITUACAO_ALUNA, type Filtro } from "./dados";
import { CartaoVenda, LinhaVenda, RolagemLimitada } from "./venda-expansivel";

export const metadata: Metadata = { title: "Financeiro por aluno — Método ZM" };

const CAMINHO = "/financeiro/alunas";
const ROTULO_FILTRO: Record<Filtro, string> = { todas: "Todas", em_atraso: "Em atraso", em_dia: "Em dia", quitadas: "Quitadas" };
const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

// Situação financeira de cada venda (RN-24 a RN-26, RN-66 a RN-70): vendido,
// devido, pago, falta, atraso, último pagamento, próximo vencimento, líquido.
export default async function FinanceiroPorAluna({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  await exigirPermissao("gerir_financeiro");
  const sp = await searchParams;
  // Consulta, filtros, cálculos e ordem em ./dados — os mesmos da exportação em CSV.
  const { busca, filtro, params, todas, contagem, filtradas } = await carregarFinanceiroPorAluna(sp);
  const soma = (campo: "falta" | "vencido" | "pago" | "liquido") => filtradas.reduce((s, x) => s.plus(x.r[campo]), new Decimal(0));
  const encargos = filtradas.reduce((s, x) => s.plus(x.encargos), new Decimal(0));
  const emAtraso = filtradas.filter((x) => x.r.situacao === "em_atraso").length;
  const vendido = filtradas.reduce((s, x) => s.plus(x.c.valor_vendido.toFixed(2)), new Decimal(0));

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / ITENS_POR_PAGINA));
  const atual = Math.min(pagina(sp), totalPaginas);
  const linhas = filtradas.slice((atual - 1) * ITENS_POR_PAGINA, atual * ITENS_POR_PAGINA);
  const retorno = hrefCom(CAMINHO, params, { pagina: atual > 1 ? atual : undefined });

  // Parcelas das vendas desta página (abrem ao clicar no nome, 11/12/2026).
  const hoje = hojeEmSaoPaulo();
  const [parcelas, formas] = await Promise.all([
    db.parcela.findMany({
      where: { cancelado_em: null, contrato_id: { in: linhas.map((x) => x.c.id) } },
      include: INCLUSAO_PARCELA,
      orderBy: [{ vencimento: "asc" }, { id: "asc" }],
    }),
    db.formaPagamento.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { ordem: "asc" }, select: { id: true, nome: true } }),
  ]);
  const porVenda = new Map<number, ParcelaVisao[]>();
  for (const x of parcelas) porVenda.set(x.contrato_id, [...(porVenda.get(x.contrato_id) ?? []), montarParcela(x, hoje)]);
  const detalhe = (contratoId: number) => <ParcelasDaVenda parcelas={porVenda.get(contratoId) ?? []} formas={formas} contrato={comRetorno(`/contratos/${contratoId}`, retorno)} />;

  return (
    // Sem data-tela-fixa: a tabela mantém 5 vendas visíveis mesmo em tela baixa
    // (a página rola se faltar espaço), pedido de 30/11/2026.
    <div>
      <CabecalhoPagina naBarraSuperior titulo="Financeiro">
        <Button variant="outline" asChild>
          <a href={hrefCom(`${CAMINHO}/exportar`, params, {})} download>
            <Download /> Exportar
          </a>
        </Button>
      </CabecalhoPagina>
      <AbasFinanceiro atual="/financeiro/alunas" />

      <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        <Indicador titulo="Vendido" valor={formatarMoeda(vendido)} detalhe={`${filtradas.length} ${filtradas.length === 1 ? "venda" : "vendas"} nesta seleção`} />
        <Indicador
          titulo="Pago"
          valor={formatarMoeda(soma("pago"))}
          detalhe={
            encargos.isZero()
              ? "parcelas pagas destas vendas, até hoje"
              : `parcelas pagas · + ${formatarMoeda(encargos)} de multa e juros = ${formatarMoeda(soma("pago").plus(encargos))} recebido`
          }
          cor="text-status-entregue"
        />
        <Indicador titulo="Falta receber" valor={formatarMoeda(soma("falta"))} detalhe="A vencer + vencido." />
        <Indicador titulo="Vencido" valor={formatarMoeda(soma("vencido"))} detalhe={`${emAtraso} ${emAtraso === 1 ? "venda" : "vendas"} em atraso nesta seleção`} cor={soma("vencido").isZero() ? "" : "text-status-atrasada"} />
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label="Filtro" className="flex flex-wrap gap-1 rounded-lg bg-secondary p-1 ring-1 ring-border ring-inset">
          {FILTROS.map((f) => (
            <Link
              key={f}
              href={hrefCom(CAMINHO, params, { filtro: f === "todas" ? undefined : f, pagina: undefined })}
              aria-current={f === filtro ? "page" : undefined}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:shadow-sm aria-[current=page]:text-foreground sm:flex-none"
            >
              {ROTULO_FILTRO[f]}
              <span className={`tabular-nums ${f === "em_atraso" && contagem.em_atraso > 0 ? "text-status-atrasada" : ""}`}>({contagem[f]})</span>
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
          titulo={todas.length === 0 && !busca ? "Nenhuma venda registrada" : "Nada nesta seleção"}
          descricao={todas.length === 0 && !busca ? "A situação financeira aparece aqui quando uma venda é registrada na ficha do aluno." : "Nenhuma venda atende a este filtro ou busca."}
        >
          {(busca || filtro !== "todas") && (
            <Button variant="outline" asChild>
              <Link href={CAMINHO}>Limpar filtros</Link>
            </Button>
          )}
        </EstadoVazio>
      ) : (
        <>
        {/* 7 vendas à vista; da oitava em diante, rola dentro da tabela (11/12/2026). */}
        <RolagemLimitada className="hidden overflow-auto rounded-xl border bg-card shadow-xs lg:block">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left">
                {COLUNAS.map((c, i) => (
                  <th key={c} className={`border-b px-3 py-2.5 font-medium whitespace-nowrap first:pl-4 ${i === 0 ? "sticky left-0 z-[3] min-w-40" : ""} ${NUMERICAS.has(c) ? "text-right" : ""}`}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {linhas.map(({ c, r }) => {
                const td = "border-b px-3 py-3 whitespace-nowrap transition-colors group-last:border-0 group-hover:bg-accent first:pl-4";
                const num = `${td} text-right tabular-nums`;
                const s = SITUACAO[r.situacao];
                return (
                  <LinhaVenda key={c.id} id={c.id} nome={c.aluna.nome} colunas={COLUNAS.length} detalhe={detalhe(c.id)}>
                    <td className={td}>{c.plano_nome}</td>
                    <td className={td}>
                      <PontoSituacao cor={COR_ESTADO[c.estado]}>{ROTULO_ESTADO[c.estado]}</PontoSituacao>
                    </td>
                    <td className={td}>
                      <PontoSituacao cor={s.cor}>{s.rotulo}</PontoSituacao>
                      {r.situacao === "em_atraso" && <span className="block pl-4 text-xs text-status-atrasada">há {dias(r.diasAtraso)}</span>}
                    </td>
                    <td className={num}>{formatarMoeda(c.valor_vendido)}</td>
                    <td className={num}>{formatarMoeda(r.devido)}</td>
                    <td className={`${num} text-status-entregue`}>{formatarMoeda(r.pago)}</td>
                    <td className={num}>{formatarMoeda(r.falta)}</td>
                    <td className={`${num} ${r.vencido.isZero() ? "text-texto-terciario" : "font-medium text-status-atrasada"}`}>
                      {r.vencido.isZero() ? "—" : formatarMoeda(r.vencido)}
                      {!r.vencido.isZero() && <span className="block text-xs font-normal">{r.parcelasVencidas} {r.parcelasVencidas === 1 ? "parcela" : "parcelas"}</span>}
                    </td>
                  </LinhaVenda>
                );
              })}
            </tbody>
          </table>
        </RolagemLimitada>
        <ul className="flex flex-col gap-2 lg:hidden">
          {linhas.map(({ c, r }) => {
            const s = SITUACAO[r.situacao];
            return (
              <CartaoVenda
                key={c.id}
                id={c.id}
                nome={c.aluna.nome}
                detalhe={detalhe(c.id)}
                cabecalho={
                  <>
                    <p className="text-xs text-muted-foreground">{c.plano_nome} · {ROTULO_ESTADO[c.estado]}</p>
                    <div className="mt-1">
                      <PontoSituacao cor={s.cor}>{s.rotulo}{r.situacao === "em_atraso" ? ` · há ${dias(r.diasAtraso)}` : ""}</PontoSituacao>
                    </div>
                  </>
                }
              >
                <dl className="mt-3 grid grid-cols-3 gap-2 text-xs tabular-nums">
                  <div><dt className="text-muted-foreground">Vendido</dt><dd className="text-sm">{formatarMoeda(c.valor_vendido)}</dd></div>
                  <div><dt className="text-muted-foreground">Pago</dt><dd className="text-sm text-status-entregue">{formatarMoeda(r.pago)}</dd></div>
                  <div><dt className="text-muted-foreground">Vencido</dt><dd className={`text-sm ${r.vencido.isZero() ? "" : "text-status-atrasada"}`}>{r.vencido.isZero() ? "—" : formatarMoeda(r.vencido)}</dd></div>
                </dl>
              </CartaoVenda>
            );
          })}
        </ul>
      </>
      )}

      <Paginacao caminho={CAMINHO} params={params} atual={atual} totalPaginas={totalPaginas} total={filtradas.length} rotuloItens={["venda", "vendas"]} sempreVisivel />
    </div>
  );
}

// Tabela no padrão das demais (pedido de 30/11/2026): uma informação por
// coluna; "Líquido na conta" saiu da tela.
const COLUNAS = ["Aluno", "Plano", "Contrato", "Situação", "Vendido", "Devido", "Pago", "Falta", "Vencido"];
const NUMERICAS = new Set(["Vendido", "Devido", "Pago", "Falta", "Vencido"]);
const SITUACAO: Record<ResumoFinanceiro["situacao"], { cor: CorSituacao; rotulo: string }> = {
  em_atraso: { cor: "critico", rotulo: ROTULO_SITUACAO_ALUNA.em_atraso },
  quitado: { cor: "positivo", rotulo: ROTULO_SITUACAO_ALUNA.quitado },
  em_dia: { cor: "neutro", rotulo: ROTULO_SITUACAO_ALUNA.em_dia },
  sem_parcelas: { cor: "vazio", rotulo: ROTULO_SITUACAO_ALUNA.sem_parcelas },
};

// Parcelas de uma venda, identadas sob a linha (11/12/2026): número,
// vencimento, pagamento, valor previsto, valor pago, situação e a baixa.
const COR_PARCELA: Record<ParcelaVisao["cor"], CorSituacao> = { critico: "critico", atencao: "atencao", positivo: "positivo", neutro: "neutro" };

function ParcelasDaVenda({ parcelas, formas, contrato }: { parcelas: ParcelaVisao[]; formas: Array<{ id: number; nome: string }>; contrato: string }) {
  return (
    <div className="py-3 pr-3 pl-4 lg:pl-10">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Parcelas ({parcelas.length})</p>
        <Link href={contrato} className="text-sm text-primary hover:underline">
          Abrir o contrato
        </Link>
      </div>
      {parcelas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Esta venda não tem parcelas.</p>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-lg border-l-2 border-primary/40 bg-card md:block">
            <table className="w-full text-sm" data-tabela="parcelas">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Parcela</th>
                  <th className="px-3 py-2 font-medium">Vencimento</th>
                  <th className="px-3 py-2 font-medium">Pagamento</th>
                  <th className="px-3 py-2 text-right font-medium">Valor previsto</th>
                  <th className="px-3 py-2 text-right font-medium">Valor pago</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {parcelas.map((p) => (
                  <tr key={p.id} className="border-t" data-parcela={p.id}>
                    <td className="px-3 py-2 whitespace-nowrap">{p.rotulo}</td>
                    <td className="px-3 py-2 tabular-nums">{p.vencimento}</td>
                    <td className="px-3 py-2 tabular-nums">{p.pagoEm ?? <span className="text-texto-terciario">—</span>}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.valor}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.pago}</td>
                    <td className="px-3 py-2" title={p.situacao}>
                      <PontoSituacao cor={COR_PARCELA[p.cor]}>{p.situacao.split(" — ")[0]}</PontoSituacao>
                    </td>
                    <td className="px-3 py-1.5">
                      <AcoesParcela parcela={p} formas={formas} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="flex flex-col gap-2 md:hidden">
            {parcelas.map((p) => (
              <li key={p.id} className="rounded-lg border-l-2 border-primary/40 bg-card p-3" data-parcela={p.id}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">{p.rotulo}</p>
                  <PontoSituacao cor={COR_PARCELA[p.cor]}>{p.situacao.split(" — ")[0]}</PontoSituacao>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div><dt className="text-muted-foreground">Vencimento</dt><dd className="text-sm">{p.vencimento}</dd></div>
                  <div><dt className="text-muted-foreground">Pagamento</dt><dd className="text-sm">{p.pagoEm ?? "—"}</dd></div>
                  <div><dt className="text-muted-foreground">Valor previsto</dt><dd className="text-sm">{p.valor}</dd></div>
                  <div><dt className="text-muted-foreground">Valor pago</dt><dd className="text-sm">{p.pago}</dd></div>
                </dl>
                <div className="mt-2">
                  <AcoesParcela parcela={p} formas={formas} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Indicador({ titulo, valor, detalhe, cor = "" }: { titulo: string; valor: string; detalhe: string; cor?: string }) {
  return (
    <div className="min-w-0 rounded-xl border bg-card px-2.5 py-2.5 shadow-xs sm:px-4 sm:py-3">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={`mt-0.5 text-sm font-semibold whitespace-nowrap sm:text-xl tracking-tight tabular-nums ${cor}`}>{valor}</p>
      <p className="hidden text-xs text-texto-terciario sm:block">{detalhe}</p>
    </div>
  );
}
