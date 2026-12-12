import type { Metadata } from "next";
import Link from "next/link";
import { Download, Search } from "lucide-react";
import Decimal from "decimal.js";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { Paginacao } from "@/components/estrutura/paginacao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarDiaCalendario, formatarMoeda, hojeEmSaoPaulo } from "@/lib/formatacao";
import { somarDias } from "@/lib/regras/fases";
import { DIAS_VENCENDO } from "@/lib/regras/parcelas";
import { hrefCom, ITENS_POR_PAGINA, pagina, type ParametrosBusca } from "@/lib/listagem";
import { comRetorno } from "@/lib/retorno";
import { AbasFinanceiro } from "./abas";
import { carregarParcelas, FILTROS, passa, type Filtro } from "./dados";
import { LinhaParcela } from "./linha-parcela";

export const metadata: Metadata = { title: "Financeiro — Método ZM" };

const CAMINHO = "/financeiro";
const ROTULO_FILTRO: Record<Filtro, string> = {
  em_aberto: "Em aberto",
  vencidas: "Vencidas",
  vencendo: "Vencendo",
  pagas: "Pagas",
  a_conferir: "A conferir",
  todas: "Todas",
};

// Financeiro (RN-59 a RN-72): parcelas de todas as vendas, com baixa,
// estorno e conferência do líquido. A inadimplência é calculada.
export default async function PaginaFinanceiro({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  await exigirPermissao("gerir_financeiro");
  const sp = await searchParams;
  // Consulta, filtros e ordem em ./dados — os mesmos da exportação em CSV.
  const [{ busca, filtro, alunaId, params, todas, contagem, filtradas }, formas] = await Promise.all([
    carregarParcelas(sp),
    db.formaPagamento.findMany({ where: { ativo: true, cancelado_em: null }, orderBy: { ordem: "asc" }, select: { id: true, nome: true } }),
  ]);
  const soma = (f: Filtro) => todas.filter((p) => passa(f, p)).reduce((s, p) => s.plus(p.saldoValor), new Decimal(0));
  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / ITENS_POR_PAGINA));
  const atual = Math.min(pagina(sp), totalPaginas);
  const linhas = filtradas.slice((atual - 1) * ITENS_POR_PAGINA, atual * ITENS_POR_PAGINA);
  const retorno = hrefCom(CAMINHO, params, { pagina: atual > 1 ? atual : undefined });

  return (
    <div data-tela-fixa>
      <CabecalhoPagina naBarraSuperior titulo="Financeiro">
        <Button variant="outline" asChild>
          <a href={hrefCom(`${CAMINHO}/exportar`, params, {})} download>
            <Download /> Exportar
          </a>
        </Button>
      </CabecalhoPagina>
      <AbasFinanceiro atual="/financeiro" />

      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
        <Resumo titulo="Vencido" valor={formatarMoeda(soma("vencidas"))} detalhe={`${contagem.vencidas} ${contagem.vencidas === 1 ? "parcela" : "parcelas"}`} cor={contagem.vencidas > 0 ? "text-status-atrasada" : ""} />
        <Resumo titulo="Vence nos próximos 7 dias" valor={formatarMoeda(soma("vencendo"))} detalhe={`${contagem.vencendo} ${contagem.vencendo === 1 ? "parcela" : "parcelas"} · até ${formatarDiaCalendario(somarDias(hojeEmSaoPaulo(), DIAS_VENCENDO))}`} cor={contagem.vencendo > 0 ? "text-status-semana7" : ""} />
        <Resumo titulo="Líquido a conferir" valor={String(contagem.a_conferir)} detalhe="entradas quitadas na origem sem o líquido" cor="" />
      </div>

      {alunaId && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm" data-filtro-aluna>
          <p>
            Parcelas de <span className="font-semibold">{todas[0]?.aluna ?? "aluno"}</span>
            <span className="text-muted-foreground"> · todos os contratos, em ordem de vencimento</span>
          </p>
          <Link href={CAMINHO} className="font-medium text-primary hover:underline">
            Ver todos os alunos
          </Link>
        </div>
      )}

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <nav aria-label="Filtro" className="flex flex-wrap gap-1 rounded-lg bg-secondary p-1 ring-1 ring-border ring-inset xl:flex-nowrap">
          {FILTROS.map((f) => (
            <Link
              key={f}
              href={hrefCom(CAMINHO, params, { filtro: f === "em_aberto" ? undefined : f, pagina: undefined })}
              aria-current={f === filtro ? "page" : undefined}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:shadow-sm aria-[current=page]:text-foreground sm:flex-none"
            >
              {ROTULO_FILTRO[f]}
              <span className={`tabular-nums ${f === "vencidas" && contagem.vencidas > 0 ? "text-status-atrasada" : ""}`}>({contagem[f]})</span>
            </Link>
          ))}
        </nav>
        <form action={CAMINHO} className="flex min-w-0 gap-2 xl:w-72">
          {params.filtro && <input type="hidden" name="filtro" value={params.filtro} />}
          {params.aluna && <input type="hidden" name="aluna" value={params.aluna} />}
          <Input name="busca" type="search" defaultValue={busca} placeholder="Nome do aluno" aria-label="Buscar aluno" />
          <Button type="submit" variant="outline" size="icon" aria-label="Buscar">
            <Search />
          </Button>
        </form>
      </div>

      {linhas.length === 0 ? (
        <EstadoVazio
          titulo={todas.length === 0 && !busca ? "Nenhuma parcela ainda" : "Nada nesta seleção"}
          descricao={
            todas.length === 0 && !busca
              ? "As parcelas nascem das vendas: registre uma venda na ficha do aluno e a condição de pagamento vira parcelas aqui."
              : "Nenhuma parcela atende a este filtro ou busca."
          }
        >
          {(busca || filtro !== "em_aberto" || alunaId) && (
            <Button variant="outline" asChild>
              <Link href={CAMINHO}>Limpar filtros</Link>
            </Button>
          )}
        </EstadoVazio>
      ) : (
        <ul data-rolagem className="flex flex-col gap-2">
          {linhas.map((p) => (
            <LinhaParcela
              key={p.id}
              parcela={p}
              formas={formas}
              href={comRetorno(`/contratos/${p.contratoId}`, retorno)}
              parcelasDaAluna={!alunaId && p.alunaId ? hrefCom(CAMINHO, {}, { aluna: p.alunaId, filtro: "todas" }) : undefined}
            />
          ))}
        </ul>
      )}

      <Paginacao caminho={CAMINHO} params={params} atual={atual} totalPaginas={totalPaginas} total={filtradas.length} rotuloItens={["parcela", "parcelas"]} />
    </div>
  );
}

function Resumo({ titulo, valor, detalhe, cor }: { titulo: string; valor: string; detalhe: string; cor: string }) {
  return (
    <div className="min-w-0 rounded-xl border bg-card px-2.5 py-2.5 shadow-xs sm:px-4 sm:py-3">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={`mt-0.5 text-sm font-semibold whitespace-nowrap sm:text-xl tracking-tight tabular-nums ${cor}`}>{valor}</p>
      <p className="hidden text-xs text-texto-terciario sm:block">{detalhe}</p>
    </div>
  );
}
