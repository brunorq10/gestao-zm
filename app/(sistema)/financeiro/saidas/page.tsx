import type { Metadata } from "next";
import Decimal from "decimal.js";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { PontoSituacao } from "@/components/estrutura/linha-do-tempo";
import { AbasTela } from "@/components/estrutura/abas-tela";
import { MESES_LONGOS, SeletorAnos } from "@/components/indicadores/componentes";
import { anosNaUrl, intervalosDosAnos, lerAnos, lerMes, rotuloAnos } from "@/lib/regras/periodo-anos";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { formatarDiaCalendario, formatarMoeda, hojeEmSaoPaulo } from "@/lib/formatacao";
import { hrefCom, texto, type ParametrosBusca } from "@/lib/listagem";
import { diaCalendarioParaTexto, lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { AbasFinanceiro } from "../abas";
import { AcoesFixa } from "./acoes-fixa";
import { AcoesSaida } from "./acoes-saida";
import { carregarSaidas } from "./dados";
import { NovaFixa } from "./formulario-fixa";
import { NovaSaida } from "./formulario-saida";
import { COR_ESTADO_DESPESA, ROTULO_ESTADO_DESPESA, ROTULO_FORMA_DESPESA, type SaidaVisao } from "./tipos";

export const metadata: Metadata = { title: "Saídas — Método ZM" };

const CAMINHO = "/financeiro/saidas";
const soma = (lista: ReadonlyArray<{ valor: string }>) => lista.reduce((t, x) => t.plus(x.valor), new Decimal(0));
const dia = (iso: string) => formatarDiaCalendario(lerDiaCalendario(iso)!);

// Saídas da consultoria (pedido de 04/12/2026): lançamentos do mês (avulsos e
// gerados das despesas fixas) e o cadastro das despesas fixas.
export default async function PaginaSaidas({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  await exigirPermissao("gerir_financeiro");
  const sp = await searchParams;
  const hoje = hojeEmSaoPaulo();
  const hojeIso = diaCalendarioParaTexto(hoje);
  const anoAtual = hoje.getUTCFullYear();
  const visao = sp.visao === "fixas" ? "fixas" : "lancamentos";

  const limite = await db.despesa.aggregate({ where: { cancelado_em: null }, _min: { vencimento: true } });
  const primeiroAno = Math.min(anoAtual, limite._min.vencimento?.getUTCFullYear() ?? anoAtual);
  // Um ou mais anos, somados (04/12/2026). Padrão: o mês atual; "Ano todo" = mes=0.
  const anos = lerAnos(sp, primeiroAno, anoAtual + 1, anoAtual);
  const mesPadrao = anos.length === 1 && anos[0] === anoAtual ? hoje.getUTCMonth() + 1 : null;
  const mes = lerMes(sp, anos, mesPadrao);
  const ano = anos[0]!;
  const periodos = mes ? [{ gte: new Date(Date.UTC(ano, mes - 1, 1)), lt: new Date(Date.UTC(ano, mes, 1)) }] : intervalosDosAnos(anos);

  const { saidas, vencidasAntes, fixas, categorias } = await carregarSaidas(periodos, hoje);
  const pagas = saidas.filter((s) => s.estado === "paga");
  const aPagar = saidas.filter((s) => s.estado === "a_pagar" || s.estado === "agendada");
  const vencidas = saidas.filter((s) => s.estado === "vencida");
  const vencidoTotal = soma(vencidas).plus(vencidasAntes.reduce((t, v) => t.plus(v), new Decimal(0)));
  const titulo = mes ? `${MESES_LONGOS[mes - 1]} de ${ano}` : rotuloAnos(anos);
  const params = { visao: visao === "fixas" ? "fixas" : undefined };
  const linkPeriodo = (as: number[], m: number | null) =>
    hrefCom(CAMINHO, params, { anos: anosNaUrl(as, anoAtual), mes: as.length > 1 ? undefined : m === null ? 0 : m === hoje.getUTCMonth() + 1 && as[0] === anoAtual ? undefined : m });
  const disponiveis = Array.from({ length: anoAtual + 1 - primeiroAno + 1 }, (_, k) => primeiroAno + k);
  const mesAtual = hojeIso.slice(0, 7);

  return (
    <>
      <CabecalhoPagina naBarraSuperior titulo="Financeiro">
        {visao === "fixas" ? <NovaFixa categorias={categorias} mesAtual={mesAtual} /> : <NovaSaida categorias={categorias} hoje={hojeIso} />}
      </CabecalhoPagina>
      <AbasFinanceiro atual="/financeiro/saidas" />
      <AbasTela
        abas={[
          { chave: "lancamentos", rotulo: "Lançamentos", href: hrefCom(CAMINHO, {}, { anos: texto(sp, "anos") ?? texto(sp, "ano"), mes: texto(sp, "mes") }) },
          { chave: "fixas", rotulo: `Despesas fixas (${fixas.filter((f) => !f.encerrada).length})`, href: hrefCom(CAMINHO, {}, { visao: "fixas" }) },
        ]}
        atual={visao}
        rotulo="Saídas"
        naPagina
      />

      {visao === "lancamentos" ? (
        <>
          <SeletorAnos anos={anos} disponiveis={disponiveis} mes={mes} link={linkPeriodo} padrao={anoAtual} />
          <h2 className="sr-only">Saídas de {titulo}</h2>
          <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
            <Cartao titulo={`Saídas · ${titulo}`} valor={formatarMoeda(soma(saidas))} detalhe={`${saidas.length} ${saidas.length === 1 ? "lançamento" : "lançamentos"}`} />
            <Cartao titulo="Pagas" valor={formatarMoeda(soma(pagas))} detalhe="manual ou automático já debitado" cor="text-status-entregue" />
            <Cartao titulo="A pagar" valor={formatarMoeda(soma(aPagar))} detalhe={(() => {
                const n = aPagar.filter((s) => s.automatico).length;
                return n === 0 ? "todas de pagamento manual" : `${n} ${n === 1 ? "automática" : "automáticas"} no vencimento`;
              })()} cor="text-status-semana7" />
            <Cartao
              titulo="Vencidas"
              valor={formatarMoeda(vencidoTotal)}
              detalhe={vencidasAntes.length ? `inclui ${vencidasAntes.length} de meses anteriores` : "manuais não pagas"}
              cor={vencidoTotal.isZero() ? "" : "text-status-atrasada"}
            />
          </div>

          {saidas.length === 0 ? (
            <EstadoVazio
              titulo={`Nenhuma saída em ${titulo.toLowerCase()}`}
              descricao="Lance um gasto avulso em Nova saída, ou cadastre os gastos que se repetem em Despesas fixas: o sistema lança cada mês sozinho."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
              <table className="w-full min-w-[56rem] text-sm" data-tabela="saidas">
                <thead className="bg-muted text-left text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Vencimento</th>
                    <th className="px-4 py-2.5">Descrição</th>
                    <th className="px-4 py-2.5">Categoria</th>
                    <th className="px-4 py-2.5">Como é pago</th>
                    <th className="px-4 py-2.5 text-right">Valor</th>
                    <th className="px-4 py-2.5">Situação</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {saidas.map((s) => (
                    <tr key={s.id} data-saida={s.id} data-estado={s.estado}>
                      <td className="px-4 py-2.5 tabular-nums">{dia(s.vencimento)}</td>
                      <td className="px-4 py-2.5">
                        <span className="font-medium">{s.descricao}</span>
                        {s.fixa && <span className="ml-2 rounded bg-secondary px-1.5 py-0.5 text-[11px] text-muted-foreground">fixa</span>}
                        {s.observacao && <span className="block text-xs text-muted-foreground">{s.observacao}</span>}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">{s.categoria}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {ROTULO_FORMA_DESPESA[s.forma]}
                        <span className="block text-xs">{s.automatico ? "automático" : "manual"}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium tabular-nums">{formatarMoeda(new Decimal(s.valor))}</td>
                      <td className="px-4 py-2.5">
                        <Situacao s={s} hoje={hoje} />
                      </td>
                      <td className="px-4 py-2.5">
                        <AcoesSaida saida={s} categorias={categorias} hoje={hojeIso} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : fixas.length === 0 ? (
        <EstadoVazio
          titulo="Nenhuma despesa fixa"
          descricao="Cadastre os gastos que se repetem todo mês (aluguel, MFIT, contador). O sistema lança cada mês sozinho, até o mês seguinte ao atual."
        >
          <NovaFixa categorias={categorias} mesAtual={mesAtual} />
        </EstadoVazio>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
          <table className="w-full min-w-[52rem] text-sm" data-tabela="fixas">
            <thead className="bg-muted text-left text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              <tr>
                <th className="px-4 py-2.5">Descrição</th>
                <th className="px-4 py-2.5">Categoria</th>
                <th className="px-4 py-2.5 text-right">Valor mensal</th>
                <th className="px-4 py-2.5">Vence</th>
                <th className="px-4 py-2.5">Como é pago</th>
                <th className="px-4 py-2.5">Período</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {fixas.map((f) => (
                <tr key={f.id} data-fixa={f.id} className={f.encerrada ? "text-muted-foreground" : ""}>
                  <td className="px-4 py-2.5 font-medium">{f.descricao}</td>
                  <td className="px-4 py-2.5">{f.categoria}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatarMoeda(new Decimal(f.valor))}</td>
                  <td className="px-4 py-2.5">todo dia {f.dia}</td>
                  <td className="px-4 py-2.5">
                    {ROTULO_FORMA_DESPESA[f.forma]}
                    <span className="block text-xs text-muted-foreground">{f.automatico ? "automático" : "manual"}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    {f.encerrada ? (
                      <PontoSituacao cor="inativo">Encerrada em {mesBr(f.fim!)}</PontoSituacao>
                    ) : (
                      <PontoSituacao cor="positivo">
                        Desde {mesBr(f.inicio)}
                        {f.fim ? ` até ${mesBr(f.fim)}` : ""}
                      </PontoSituacao>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <AcoesFixa fixa={f} categorias={categorias} mesAtual={mesAtual} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

const mesBr = (yyyyMm: string) => `${yyyyMm.slice(5, 7)}/${yyyyMm.slice(0, 4)}`;

function Situacao({ s, hoje }: { s: SaidaVisao; hoje: Date }) {
  const texto =
    s.estado === "paga"
      ? `Paga em ${dia(s.pagamento!)}`
      : s.estado === "vencida"
        ? (() => {
            const n = Math.round((hoje.getTime() - lerDiaCalendario(s.vencimento)!.getTime()) / 86_400_000);
            return `Vencida há ${n} ${n === 1 ? "dia" : "dias"}`;
          })()
        : s.estado === "agendada"
          ? "Automático no vencimento"
          : ROTULO_ESTADO_DESPESA[s.estado];
  return <PontoSituacao cor={COR_ESTADO_DESPESA[s.estado]}>{texto}</PontoSituacao>;
}

function Cartao({ titulo, valor, detalhe, cor = "" }: { titulo: string; valor: string; detalhe: string; cor?: string }) {
  return (
    <div className="rounded-xl border bg-card p-3 shadow-xs sm:p-4">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={`mt-1 text-lg font-semibold tracking-tight tabular-nums sm:text-xl ${cor}`}>{valor}</p>
      <p className="mt-0.5 text-xs text-texto-terciario">{detalhe}</p>
    </div>
  );
}
