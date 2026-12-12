import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina } from "@/components/estrutura/cabecalho-pagina";
import { exigirPermissao } from "@/lib/auth/sessao";
import { db } from "@/lib/db";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { somarDias } from "@/lib/regras/fases";
import { situacaoVigencia, type SituacaoVigencia } from "@/lib/regras/vigencia";
import { comRetorno } from "@/lib/retorno";
import { AbasTrocas } from "../abas";
import { montarFases, type FaseVisao } from "../situacao";

export const metadata: Metadata = { title: "Visão geral das trocas — Método ZM" };

// Carteira: contratos em andamento (RN-30). Encerrados, rescindidos e abandonados ficam fora.
const EM_CARTEIRA = ["em_onboarding", "ativo", "pausado", "suspenso_inadimplencia"] as const;

type Linha = {
  id: number;
  nome: string;
  plano: string;
  estado: (typeof EM_CARTEIRA)[number];
  fase: FaseVisao | null;
  vigencia: SituacaoVigencia | null;
  /** Fases do plano que não cabem mais até o fim da vigência (alerta de 10/12/2026). */
  fases: { cabem: number; doPlano: number; fim: string } | null;
};

const RECORTES = {
  ativas: (l: Linha) => l.estado === "ativo",
  onboarding: (l: Linha) => l.estado === "em_onboarding",
  semana_7: (l: Linha) => ["semana_7", "material_recebido", "em_montagem"].includes(l.fase?.estado ?? ""),
  atrasadas: (l: Linha) => l.fase?.estado === "atrasada",
  // Vigência já encerrada sai da última fase (auditoria de 04/12/2026, como no Início).
  ultima: (l: Linha) => l.fase?.estado === "ultima" && l.vigencia?.janela !== "encerrada",
  encerrada: (l: Linha) => l.vigencia?.janela === "encerrada",
  ate_30: (l: Linha) => l.vigencia?.janela === "ate_30",
  ate_60: (l: Linha) => l.vigencia?.janela === "ate_60",
  ate_90: (l: Linha) => l.vigencia?.janela === "ate_90",
  tempo_1: (l: Linha) => !!l.vigencia && l.vigencia.mesAtual <= 3,
  tempo_2: (l: Linha) => !!l.vigencia && l.vigencia.mesAtual >= 4 && l.vigencia.mesAtual <= 6,
  tempo_3: (l: Linha) => !!l.vigencia && l.vigencia.mesAtual >= 7 && l.vigencia.mesAtual <= 9,
  tempo_4: (l: Linha) => !!l.vigencia && l.vigencia.mesAtual >= 10,
};

// Visão geral da carteira (movida de Indicadores → Alunos em 30/11/2026; a
// lista "Todas em carteira" saiu a pedido). Cada número abre a tela onde
// aquelas alunas são tratadas; as barras são só leitura.
export default async function VisaoGeralTrocas() {
  await exigirPermissao("ver_indicadores");
  const hoje = hojeEmSaoPaulo();

  const contratos = await db.contrato.findMany({
    where: { cancelado_em: null, estado: { in: [...EM_CARTEIRA] }, aluna: { cancelado_em: null } },
    select: {
      id: true,
      estado: true,
      plano_nome: true,
      aluna: { select: { nome: true } },
      data_primeiro_treino: true,
      duracao_meses: true,
      dias_pausados: true,
      dias_prorrogados: true,
      pausas: { where: { retorno: null, cancelado_em: null }, select: { inicio: true } },
      intervalo_troca_semanas: true,
      inclui_dieta: true,
      avaliacoes_posturais_incluidas: true,
      onboarding: { select: { fotos_em: true, data_call_entrega: true } },
      fases: { where: { cancelado_em: null } },
    },
  });

  const todas: Linha[] = contratos.map((c) => {
    const temFases = c.data_primeiro_treino !== null && c.fases.length > 0;
    // Pausa em andamento: relógio parado no início dela (RN-84).
    const pausaAberta = c.pausas[0]?.inicio ?? null;
    const agora = pausaAberta && pausaAberta < hoje ? pausaAberta : hoje;
    const visao = temFases
      ? montarFases(
          { ...c, data_primeiro_treino: c.data_primeiro_treino!, pausaAberta, fases: c.fases.map((f) => ({ ...f, ajustes: [], avaliacoes: [] })), previsao_original: [] },
          hoje,
        )
      : null;
    const fase = visao?.fases[0] ?? null;
    return {
      id: c.id,
      nome: c.aluna.nome,
      plano: c.plano_nome,
      estado: c.estado as Linha["estado"],
      fase,
      fases: visao ? { cabem: visao.fasesPrevistas, doPlano: visao.fasesDoPlano, fim: visao.vigenciaFim } : null,
      vigencia: c.data_primeiro_treino ? situacaoVigencia(c.data_primeiro_treino, c.duracao_meses, agora, c.dias_pausados + c.dias_prorrogados) : null,
    };
  });

  const conta = (passa: (l: Linha) => boolean) => todas.filter(passa).length;
  const maiorFase = Math.max(0, ...todas.map((l) => (l.estado === "ativo" ? (l.fase?.numero ?? 0) : 0)));
  const fases = Array.from({ length: maiorFase }, (_, i) => ({
    chave: `fase-${i + 1}`,
    rotulo: `Fase ${i + 1}`,
    quantidade: conta((l) => l.estado === "ativo" && l.fase?.numero === i + 1),
    cor: "bg-primary",
  }));

  // Trocas previstas por período (pedido de 30/11/2026): próxima troca
  // recalculada (RN-49) dos contratos ativos. Pausa e suspensão bloqueiam a
  // troca; última fase não tem próxima; atrasadas já passaram da data (ficam
  // no cartão "Troca atrasada"). Semana de segunda a domingo; depois, 30 dias.
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const hojeIso = iso(hoje);
  const segunda = somarDias(hoje, -((hoje.getUTCDay() + 6) % 7));
  const periodos = [
    { titulo: "Hoje", de: hojeIso, ate: hojeIso, vazio: "Nenhuma troca prevista para hoje." },
    { titulo: "Esta semana", de: hojeIso, ate: iso(somarDias(segunda, 6)), vazio: "Nenhuma troca até domingo." },
    { titulo: "Próxima semana", de: iso(somarDias(segunda, 7)), ate: iso(somarDias(segunda, 13)), vazio: "Nenhuma troca na próxima semana." },
    // Decisão de 30/11/2026: janela móvel de 30 dias, em vez do fim do mês.
    { titulo: "Próximos 30 dias", de: hojeIso, ate: iso(somarDias(hoje, 29)), vazio: "Nenhuma troca nos próximos 30 dias." },
  ];
  const proximas = todas
    .filter((l) => l.estado === "ativo" && l.fase && !l.fase.ultima && l.fase.trocaIso >= hojeIso)
    .sort((a, b) => a.fase!.trocaIso.localeCompare(b.fase!.trocaIso) || a.nome.localeCompare(b.nome, "pt-BR"));
  const voltar = "/trocas/visao-geral";

  return (
    <>
      <CabecalhoPagina naBarraSuperior titulo="Trocas de treino" />
      <AbasTrocas atual="/trocas/visao-geral" />

      <div className="mb-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Quadro href="/alunas" titulo="Em carteira" valor={todas.length} detalhe="Onboarding, ativos, pausados e suspensos." />
        <Quadro href="/alunas?status=ativo" titulo="Ativos" valor={conta(RECORTES.ativas)} detalhe="Status ativo, com treino em andamento." cor="text-status-entregue" />
        <Quadro href="/onboarding" titulo="Em onboarding" valor={conta(RECORTES.onboarding)} detalhe="Aguardando o treino inicial." />
        <Quadro href="/trocas?filtro=semana_7" titulo="Próximas de vencer" valor={conta(RECORTES.semana_7)} detalhe="Troca chegando." cor="text-status-semana7" />
        <Quadro href="/trocas?filtro=atrasadas" titulo="Troca atrasada" valor={conta(RECORTES.atrasadas)} detalhe="Passou da semana 8." cor="text-status-atrasada" />
        <Quadro href="/trocas?filtro=ultima" titulo="Última fase" valor={conta(RECORTES.ultima)} detalhe="Momento da renovação." cor="text-status-semana7" />
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <Painel titulo="Alunos ativos por fase">
          {fases.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum aluno ativo ainda.</p> : <Barras itens={fases} />}
        </Painel>
        <Painel titulo="Tempo de contrato (vigência)">
          <Barras
            itens={[
              { chave: "tempo_1", rotulo: "Meses 1 a 3", quantidade: conta(RECORTES.tempo_1), cor: "bg-primary" },
              { chave: "tempo_2", rotulo: "Meses 4 a 6", quantidade: conta(RECORTES.tempo_2), cor: "bg-primary" },
              { chave: "tempo_3", rotulo: "Meses 7 a 9", quantidade: conta(RECORTES.tempo_3), cor: "bg-primary" },
              { chave: "tempo_4", rotulo: "Meses 10 a 12", quantidade: conta(RECORTES.tempo_4), cor: "bg-primary" },
            ]}
          />
        </Painel>
        <Painel titulo="Próximas do fim da vigência">
          <Barras
            itens={[
              { chave: "encerrada", rotulo: "Vigência encerrada", quantidade: conta(RECORTES.encerrada), cor: "bg-status-atrasada" },
              { chave: "ate_30", rotulo: "Até 30 dias", quantidade: conta(RECORTES.ate_30), cor: "bg-status-semana7" },
              { chave: "ate_60", rotulo: "31 a 60 dias", quantidade: conta(RECORTES.ate_60), cor: "bg-status-semana7/60" },
              { chave: "ate_90", rotulo: "61 a 90 dias", quantidade: conta(RECORTES.ate_90), cor: "bg-primary" },
            ]}
          />
        </Painel>
      </div>

      {(() => {
        const emRisco = todas.filter((l) => l.fases && l.fases.cabem < l.fases.doPlano && l.vigencia?.janela !== "encerrada");
        return (
          <section aria-labelledby="fases-em-risco" className="mb-4 rounded-xl border bg-card shadow-xs" data-fases-em-risco>
            <div className="flex items-baseline justify-between gap-2 border-b px-4 py-3">
              <h2 id="fases-em-risco" className="text-sm font-semibold">
                Não vão completar todas as fases
              </h2>
              <span className={`text-2xl font-semibold tabular-nums ${emRisco.length ? "text-status-semana7" : ""}`}>{emRisco.length}</span>
            </div>
            {emRisco.length === 0 ? (
              <p className="px-4 py-3 text-sm text-texto-terciario">No ritmo atual, todos completam as fases do plano.</p>
            ) : (
              <ul className="divide-y">
                {emRisco.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-2">
                    <Link href={comRetorno(`/trocas/${l.id}`, voltar)} className="font-medium hover:underline">
                      {l.nome}
                    </Link>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      fará {l.fases!.cabem} de {l.fases!.doPlano} fases · vigência até {l.fases!.fim} · {l.plano}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })()}

      <section aria-labelledby="trocas-previstas" >
        <h2 id="trocas-previstas" className="mb-2 text-sm font-semibold">
          Trocas previstas
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {periodos.map((p) => {
            const lista = proximas.filter((l) => l.fase!.trocaIso >= p.de && l.fase!.trocaIso <= p.ate);
            return (
              <div key={p.titulo} className="flex flex-col rounded-xl border bg-card shadow-xs" data-periodo={p.titulo}>
                <div className="flex items-baseline justify-between gap-2 border-b px-4 py-3">
                  <h3 className="text-sm font-medium text-muted-foreground">{p.titulo}</h3>
                  <span className="text-2xl font-semibold tabular-nums">{lista.length}</span>
                </div>
                {lista.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-texto-terciario">{p.vazio}</p>
                ) : (
                  <ul className="max-h-60 divide-y overflow-y-auto">
                    {lista.map((l) => (
                      <li key={l.id} className="px-4 py-2">
                        <Link href={comRetorno(`/trocas/${l.id}`, voltar)} className="font-medium hover:underline">
                          {l.nome}
                        </Link>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          Fase {l.fase!.numero + 1} · {l.fase!.trocaPrevista} · {l.plano}
                        </p>
                        {/* RN-50: no dia 56 sem entrega a troca já conta como atrasada. */}
                        {l.fase!.estado === "atrasada" && <p className="text-xs font-medium text-status-atrasada">Atrasada: vence hoje sem entrega</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

function Quadro({ href, titulo, valor, detalhe, cor = "" }: { href: string; titulo: string; valor: number; detalhe: string; cor?: string }) {
  return (
    <Link href={href} data-quadro={titulo} className="rounded-xl border bg-card p-4 shadow-xs transition-colors hover:bg-accent">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={`mt-1 text-2xl font-medium tabular-nums ${valor === 0 ? "" : cor}`}>{valor}</p>
      <p className="text-xs text-texto-terciario">{detalhe}</p>
    </Link>
  );
}

function Painel({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-4 shadow-xs">
      <h2 className="mb-3 text-sm font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

// Barras horizontais: o comprimento é a quantidade (só leitura).
function Barras({ itens }: { itens: Array<{ chave: string; rotulo: string; quantidade: number; cor: string }> }) {
  const maior = Math.max(1, ...itens.map((i) => i.quantidade));
  return (
    <ul className="flex flex-col gap-1">
      {itens.map((i) => (
        <li key={i.chave} data-barra={i.chave} className="grid min-h-9 grid-cols-[8.5rem_1fr_2rem] items-center gap-2 px-2 text-sm">
          <span className="truncate text-muted-foreground">{i.rotulo}</span>
          <span className="h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
            <span className={`block h-full rounded-full ${i.cor}`} style={{ width: `${(i.quantidade / maior) * 100}%` }} />
          </span>
          <span className="text-right font-medium tabular-nums">{i.quantidade}</span>
        </li>
      ))}
    </ul>
  );
}
