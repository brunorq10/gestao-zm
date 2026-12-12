import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import type { ParametrosBusca } from "@/lib/listagem";
import {
  conversaoDaCall,
  conversaoPorOrigem,
  objecoesDaCall,
  motivosDeSaida,
  movimentoDoPeriodo,
  taxaRenovacao,
  tempoOnboarding,
  type AbandonoNegocio,
  type ContratoNegocio,
  type LeadNegocio,
  type LinhaConversao,
  type Periodo,
} from "@/lib/regras/indicadores-negocio";
import { AbasComercial } from "../abas";
import { Barra, Indicador, MESES_LONGOS, pct, SeletorPeriodo } from "@/components/indicadores/componentes";

export const metadata: Metadata = { title: "Indicadores do comercial — Método ZM" };

const ROTULO_ITEM = { mfit: "Cadastro no MFIT", anamnese: "Anamnese e avaliação", fotos: "Fotos", assinado: "Contrato assinado" } as const;
const taxa = (t: number | null) => (t === null ? "—" : `${pct.format(t)}%`);
const dias = (n: number | null) => (n === null ? "—" : `${pct.format(n)} ${n === 1 ? "dia" : "dias"}`);

async function carregar() {
  const [contratos, abandonos, leads] = await Promise.all([
    db.contrato.findMany({
      where: { cancelado_em: null, aluna: { cancelado_em: null } },
      select: {
        id: true,
        aluna_id: true,
        plano_nome: true,
        data_fechamento: true,
        data_primeiro_treino: true,
        contrato_anterior_id: true,
        estado: true,
        data_encerramento: true,
        motivo_saida: { select: { nome: true } },
        renovacoes: { where: { cancelado_em: null }, select: { id: true } },
        onboarding: { select: { cadastro_mfit_em: true, anamnese_em: true, fotos_em: true, contrato_assinado_em: true } },
      },
    }),
    db.abandono.findMany({
      where: { cancelado_em: null, contrato: { cancelado_em: null } },
      select: { contrato_id: true, inicio: true, fim: true, contrato: { select: { aluna_id: true } } },
    }),
    db.lead.findMany({
      where: { cancelado_em: null },
      select: { data_entrada: true, call_realizada_em: true, estado: true, origem: { select: { nome: true } }, objecoes: { where: { cancelado_em: null }, select: { objecao: { select: { nome: true } } } } },
    }),
  ]);
  return {
    contratos: contratos.map(
      (c): ContratoNegocio => ({
        id: c.id,
        alunaId: c.aluna_id,
        plano: c.plano_nome,
        fechamento: c.data_fechamento,
        primeiroTreino: c.data_primeiro_treino,
        anteriorId: c.contrato_anterior_id,
        saida:
          (c.estado === "encerrado" || c.estado === "cancelado_rescisao") && c.data_encerramento
            ? { tipo: c.estado === "encerrado" ? "encerrado" : "rescindido", data: c.data_encerramento, motivo: c.motivo_saida?.nome ?? null }
            : null,
        renovado: c.renovacoes.length > 0,
        onboarding: c.onboarding && { mfit: c.onboarding.cadastro_mfit_em, anamnese: c.onboarding.anamnese_em, fotos: c.onboarding.fotos_em, assinado: c.onboarding.contrato_assinado_em },
      }),
    ),
    abandonos: abandonos.map((a): AbandonoNegocio => ({ contratoId: a.contrato_id, alunaId: a.contrato.aluna_id, inicio: a.inicio, fim: a.fim })),
    leads: leads.map((l): LeadNegocio => ({ origem: l.origem.nome, entrada: l.data_entrada, callRealizada: l.call_realizada_em, estado: l.estado, objecoes: l.objecoes.map((o) => o.objecao.nome) })),
  };
}

// Painel de negócio (BRD seção 13): o negócio retém, converte e integra bem?
// Mesmo período dos outros painéis (ano, ou um mês dele). Só leitura.
export default async function IndicadoresNegocio({ searchParams }: { searchParams: Promise<ParametrosBusca> }) {
  await exigirPermissao("ver_indicadores");
  const sp = await searchParams;
  const hoje = hojeEmSaoPaulo();
  const anoAtual = hoje.getUTCFullYear();
  const { contratos, abandonos, leads } = await carregar();
  const primeiroAno = Math.min(anoAtual, ...contratos.map((c) => c.fechamento.getUTCFullYear()), ...leads.map((l) => l.entrada.getUTCFullYear()));
  const pedidoAno = Number(sp.ano);
  const ano = Number.isInteger(pedidoAno) && pedidoAno >= primeiroAno && pedidoAno <= anoAtual ? pedidoAno : anoAtual;
  const pedidoMes = Number(sp.mes);
  const mes = Number.isInteger(pedidoMes) && pedidoMes >= 1 && pedidoMes <= 12 ? pedidoMes : null;
  const periodo: Periodo = mes
    ? { inicio: new Date(Date.UTC(ano, mes - 1, 1)), fim: new Date(Date.UTC(ano, mes, 1)) }
    : { inicio: new Date(Date.UTC(ano, 0, 1)), fim: new Date(Date.UTC(ano + 1, 0, 1)) };
  const titulo = mes ? `${MESES_LONGOS[mes - 1]} de ${ano}` : String(ano);
  const link = (a: number, m: number | null) => `/comercial/indicadores?ano=${a}${m ? `&mes=${m}` : ""}`;

  const renovacao = taxaRenovacao(contratos, periodo);
  const call = conversaoDaCall(leads, periodo);
  const origens = conversaoPorOrigem(leads, periodo);
  const objecoes = objecoesDaCall(leads, periodo);
  const onboarding = tempoOnboarding(contratos, periodo);
  const motivos = motivosDeSaida(contratos, abandonos, periodo);
  // Movimento mês a mês até o mês corrente; no mês escolhido, só ele.
  const ultimoMes = ano === anoAtual ? hoje.getUTCMonth() + 1 : 12;
  const meses = mes ? [mes] : Array.from({ length: ultimoMes }, (_, k) => k + 1);
  const movimento = meses.map((m) => ({ mes: m, ...movimentoDoPeriodo(contratos, abandonos, { inicio: new Date(Date.UTC(ano, m - 1, 1)), fim: new Date(Date.UTC(ano, m, 1)) }) }));
  const total = movimentoDoPeriodo(contratos, abandonos, periodo);
  const futuro = mes !== null && ano === anoAtual && mes > hoje.getUTCMonth() + 1;

  return (
    <>
      <CabecalhoPagina naBarraSuperior titulo="Comercial" />
      <AbasComercial atual="/comercial/indicadores" />
      <SeletorPeriodo ano={ano} mes={mes} primeiroAno={primeiroAno} anoAtual={anoAtual} link={link} />

      <h2 className="mb-3 text-lg font-semibold">Negócio em {titulo}</h2>
      {futuro && <p className="mb-3 text-sm text-muted-foreground">Mês ainda não começou: os números aparecem conforme os registros forem feitos.</p>}

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador
          titulo="Taxa de renovação"
          valor={taxa(renovacao.geral.taxa)}
          detalhe={`${renovacao.geral.renovados} ${renovacao.geral.renovados === 1 ? "renovação" : "renovações"} · ${renovacao.geral.naoRenovados} ${renovacao.geral.naoRenovados === 1 ? "encerrou" : "encerraram"} sem renovar`}
        />
        <Indicador titulo="Conversão da call" valor={taxa(call.taxa)} detalhe={`${call.fecharam} de ${call.fecharam + call.naoFecharam} com desfecho${call.emAberto ? ` · ${call.emAberto} sem desfecho` : ""}`} />
        <Indicador titulo="Tempo médio de onboarding" valor={dias(onboarding.mediaDias)} detalhe={`Do fechamento ao 1º treino · ${onboarding.concluidos} ${onboarding.concluidos === 1 ? "concluído" : "concluídos"}${onboarding.maiorDias !== null ? ` · maior: ${dias(onboarding.maiorDias)}` : ""}`} />
        <Indicador
          titulo="Novos × perdidos"
          valor={`${total.novas} × ${total.perdidas}`}
          detalhe={`Saldo ${total.novas - total.perdidas >= 0 ? "+" : ""}${total.novas - total.perdidas} · ${total.carteira} na carteira no fim do período`}
        />
      </div>

      <div className="flex flex-col gap-4">
        <Secao id="movimento" titulo="Alunos: novos, perdidos e carteira" nota="Perdidos: encerrados sem renovar, rescindidos e marcados como abandono no mês. Renovação não é perda nem aluno novo. Carteira: contratos em andamento no último dia do mês, por aluno.">
          <table className="w-full min-w-[640px] text-sm" data-tabela="movimento">
            <thead>
              <tr className="border-b text-right text-xs text-muted-foreground">
                <th className="px-2 py-2 text-left font-medium">Mês</th>
                <th className="px-2 py-2 font-medium">Novos</th>
                <th className="px-2 py-2 font-medium">Perdidos</th>
                <th className="px-2 py-2 font-medium">Encerrados</th>
                <th className="px-2 py-2 font-medium">Rescindidos</th>
                <th className="px-2 py-2 font-medium">Abandonos</th>
                <th className="px-2 py-2 font-medium">Saldo</th>
                <th className="px-2 py-2 font-medium">Carteira</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {movimento.map((m) => (
                <tr key={m.mes} className="border-b last:border-0">
                  <th scope="row" className="px-2 py-2 text-left font-normal">
                    {MESES_LONGOS[m.mes - 1]}
                  </th>
                  <td className="px-2 py-2 text-right">{m.novas}</td>
                  <td className={`px-2 py-2 text-right ${m.perdidas ? "text-status-atrasada" : ""}`}>{m.perdidas}</td>
                  <td className="px-2 py-2 text-right text-muted-foreground">{m.encerradas}</td>
                  <td className="px-2 py-2 text-right text-muted-foreground">{m.rescindidas}</td>
                  <td className="px-2 py-2 text-right text-muted-foreground">{m.abandonos}</td>
                  <td className="px-2 py-2 text-right">{m.novas - m.perdidas > 0 ? "+" : ""}{m.novas - m.perdidas}</td>
                  <td className="px-2 py-2 text-right">{m.carteira}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Secao>

        <div className="grid gap-4">
          <Secao
            id="renovacao"
            titulo="Renovação por plano"
            nota="Pelo registro no período: renovações registradas e contratos encerrados sem renovar. A renovação conta no plano do contrato renovado. Rescisão não entra."
            vazio={renovacao.porPlano.length === 0 ? "Nenhuma renovação ou encerramento registrado no período. A taxa nasce quando os primeiros contratos chegam ao fim da vigência." : null}
          >
            <table className="w-full min-w-[480px] text-sm" data-tabela="renovacao">
              <thead>
                <tr className="border-b text-right text-xs text-muted-foreground">
                  <th className="px-2 py-2 text-left font-medium">Plano</th>
                  <th className="px-2 py-2 font-medium">Renovaram</th>
                  <th className="px-2 py-2 font-medium">Não renovaram</th>
                  <th className="px-2 py-2 font-medium">Taxa</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {renovacao.porPlano.map((g) => (
                  <tr key={g.plano} className="border-b last:border-0">
                    <th scope="row" className="px-2 py-2 text-left font-normal">
                      {g.plano}
                    </th>
                    <td className="px-2 py-2 text-right">{g.renovados}</td>
                    <td className="px-2 py-2 text-right">{g.naoRenovados}</td>
                    <td className="px-2 py-2">
                      <div className="flex justify-end">{g.taxa === null ? "—" : <Barra participacao={g.taxa} />}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Secao>

          <Secao
            id="origem"
            titulo="Conversão por origem"
            nota="Leads que entraram no período. A taxa conta só quem teve desfecho (Ganho ou Perdido); os demais, inclusive no follow-up, ficam em aberto."
            vazio={origens.length === 0 ? "Nenhum lead registrado no período. A conversão nasce do funil do Comercial." : null}
          >
            <TabelaConversao linhas={origens} />
          </Secao>
        </div>

        <Secao
          id="objecoes"
          titulo="Objeções nas calls"
          nota="Calls realizadas no período: quantas vezes cada objeção apareceu, a parte das calls em que apareceu e quantos desses leads fecharam."
          vazio={objecoes.linhas.length === 0 ? "Nenhuma objeção registrada nas calls do período. Elas são marcadas ao registrar a call do lead." : null}
        >
          <table className="w-full min-w-[480px] text-sm" data-tabela="objecoes">
            <thead>
              <tr className="border-b text-right text-xs text-muted-foreground">
                <th className="px-2 py-2 text-left font-medium">Objeção</th>
                <th className="px-2 py-2 font-medium">Vezes</th>
                <th className="px-2 py-2 font-medium">Fecharam</th>
                <th className="px-2 py-2 font-medium">Das {objecoes.calls} calls</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {objecoes.linhas.map((o) => (
                <tr key={o.objecao} className="border-b last:border-0">
                  <th scope="row" className="px-2 py-2 text-left font-normal">
                    {o.objecao}
                  </th>
                  <td className="px-2 py-2 text-right">{o.quantidade}</td>
                  <td className="px-2 py-2 text-right">{o.fecharam}</td>
                  <td className="px-2 py-2">
                    <div className="flex justify-end">
                      <Barra participacao={o.participacao} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Secao>

        <div className="grid gap-4 xl:grid-cols-2">
          <Secao
            id="onboarding"
            titulo="Onboarding: onde trava"
            nota="Vendas novas com treino inicial entregue no período: média de dias do fechamento até cada item do checklist e até o 1º treino. O item mais demorado é onde trava."
            vazio={onboarding.concluidos === 0 ? "Nenhum treino inicial entregue no período." : null}
          >
            <OndeTrava itens={onboarding.itens} total={onboarding.mediaDias} />
          </Secao>

          <Secao
            id="motivos"
            titulo="Motivos de saída"
            nota="Encerramentos sem renovação e rescisões do período, pelo motivo da lista, e os abandonos marcados."
            vazio={motivos.length === 0 ? "Nenhuma saída no período." : null}
          >
            <table className="w-full min-w-[420px] text-sm" data-tabela="motivos">
              <thead>
                <tr className="border-b text-right text-xs text-muted-foreground">
                  <th className="px-2 py-2 text-left font-medium">Motivo</th>
                  <th className="px-2 py-2 font-medium">Saídas</th>
                  <th className="px-2 py-2 font-medium">Participação</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {motivos.map((m) => (
                  <tr key={m.motivo} className="border-b last:border-0">
                    <th scope="row" className="px-2 py-2 text-left font-normal">
                      {m.motivo}
                    </th>
                    <td className="px-2 py-2 text-right">{m.quantidade}</td>
                    <td className="px-2 py-2">
                      <div className="flex justify-end">
                        <Barra participacao={m.participacao} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Secao>
        </div>
      </div>
    </>
  );
}

function Secao({ id, titulo, nota, vazio = null, children }: { id: string; titulo: string; nota: string; vazio?: string | null; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-xl border bg-card shadow-xs" data-secao={id}>
      <h3 id={id} className="px-4 pt-4 text-sm font-semibold">
        {titulo}
      </h3>
      <p className="px-4 text-xs text-texto-terciario">{nota}</p>
      {vazio ? <p className="p-4 text-sm text-muted-foreground">{vazio}</p> : <div className="overflow-x-auto p-2">{children}</div>}
    </section>
  );
}

function TabelaConversao({ linhas }: { linhas: LinhaConversao[] }) {
  return (
    <table className="w-full min-w-[520px] text-sm" data-tabela="origem">
      <thead>
        <tr className="border-b text-right text-xs text-muted-foreground">
          <th className="px-2 py-2 text-left font-medium">Origem</th>
          <th className="px-2 py-2 font-medium">Leads</th>
          <th className="px-2 py-2 font-medium">Ganhos</th>
          <th className="px-2 py-2 font-medium">Perdidos</th>
          <th className="px-2 py-2 font-medium">Em aberto</th>
          <th className="px-2 py-2 font-medium">Conversão</th>
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {linhas.map((l) => (
          <tr key={l.nome} className="border-b last:border-0">
            <th scope="row" className="px-2 py-2 text-left font-normal">
              {l.nome}
            </th>
            <td className="px-2 py-2 text-right">{l.leads}</td>
            <td className="px-2 py-2 text-right">{l.fecharam}</td>
            <td className="px-2 py-2 text-right">{l.naoFecharam}</td>
            <td className="px-2 py-2 text-right text-muted-foreground">{l.emAberto}</td>
            <td className="px-2 py-2">
              <div className="flex justify-end">{l.taxa === null ? "—" : <Barra participacao={l.taxa} />}</div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Dias médios até cada item, em barras proporcionais ao maior tempo (o 1º treino). */
function OndeTrava({ itens, total }: { itens: Array<{ item: keyof typeof ROTULO_ITEM; mediaDias: number | null }>; total: number | null }) {
  const linhas = [...itens.map((i) => ({ rotulo: ROTULO_ITEM[i.item], dias: i.mediaDias, item: true })), { rotulo: "Treino inicial entregue", dias: total, item: false }];
  const maior = Math.max(1, ...linhas.map((l) => l.dias ?? 0));
  const maisLento = Math.max(...itens.map((i) => i.mediaDias ?? -1));
  return (
    <ul className="flex flex-col gap-2 p-2 text-sm" data-onde-trava>
      {linhas.map((l) => (
        <li key={l.rotulo} className="grid grid-cols-[minmax(0,13rem)_1fr_auto] items-center gap-3">
          <span className="truncate">
            {l.rotulo}
            {l.item && l.dias !== null && l.dias === maisLento && <span className="text-muted-foreground"> · mais demorado</span>}
          </span>
          <div className="h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
            <div className="h-full rounded-full bg-primary" style={{ width: `${((l.dias ?? 0) / maior) * 100}%` }} />
          </div>
          <span className="w-20 text-right tabular-nums text-muted-foreground">{dias(l.dias)}</span>
        </li>
      ))}
    </ul>
  );
}
