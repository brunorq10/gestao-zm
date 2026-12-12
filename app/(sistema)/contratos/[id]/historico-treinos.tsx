// Aba "Histórico de treinos" da ficha do contrato (pedido de 30/11/2026):
// cada troca com a data prevista no contrato (seção 18, nunca muda) e a data
// em que de fato aconteceu. A próxima troca mostra a data recalculada da
// última entrega (RN-50).
import { EstadoVazio } from "@/components/estrutura/estado-vazio";
import { Marco, PontoSituacao, type TipoMarco } from "@/components/estrutura/linha-do-tempo";
import type { FasesVisao } from "../../trocas/situacao";

type Linha = {
  numero: number;
  prevista: string | null;
  realizada: string | null;
  /** Realizada − prevista, em dias (positivo = depois do previsto). */
  desvio: number | null;
  tipo: TipoMarco;
  situacao: string;
};

function linhas(v: FasesVisao): Linha[] {
  const atual = v.fases[0]!;
  const reais = new Map(v.fases.map((f) => [f.numero, f]));
  const previstas = new Map(v.previsao.map((p) => [p.numero, p]));
  const numeros = new Set([...Array.from({ length: v.fasesDoPlano }, (_, i) => i + 1), ...previstas.keys(), ...reais.keys()]);
  return [...numeros]
    .sort((a, b) => a - b)
    .map((numero) => {
      const real = reais.get(numero);
      const prev = previstas.get(numero);
      const proxima = numero === atual.numero + 1 && !atual.ultima;
      const tipo: TipoMarco = numero === atual.numero ? "atual" : real ? "feito" : proxima ? "proximo" : "futuro";
      const situacao =
        tipo === "atual"
          ? `Fase atual · ${atual.rotulo.toLowerCase()}`
          : tipo === "feito"
            ? "Concluída"
            : tipo === "proximo"
              ? `Próxima troca em ${atual.trocaPrevista}`
              : "Ainda não começou";
      return { numero, prevista: prev?.original ?? null, realizada: real?.inicio ?? null, desvio: real ? (prev?.desvio ?? null) : null, tipo, situacao };
    });
}

function Diferenca({ dias }: { dias: number | null }) {
  if (dias === null) return <span className="text-texto-terciario">—</span>;
  if (dias === 0) return <PontoSituacao cor="positivo">No dia previsto</PontoSituacao>;
  const n = Math.abs(dias);
  const texto = `${n} ${n === 1 ? "dia" : "dias"} ${dias > 0 ? "depois" : "antes"}`;
  return <PontoSituacao cor={dias > 0 ? "critico" : "positivo"}>{texto}</PontoSituacao>;
}

export function HistoricoTreinos({ fases }: { fases: FasesVisao | null }) {
  if (!fases || fases.fases.length === 0) {
    return <EstadoVazio titulo="Nenhum treino entregue ainda" descricao="O histórico começa quando o treino inicial é entregue no onboarding." />;
  }
  const itens = linhas(fases);
  return (
    <section aria-labelledby="historico-treinos" className="flex flex-col gap-2" data-aba="treinos">
      <h2 id="historico-treinos" className="sr-only">
        Histórico de treinos
      </h2>
      <p className="text-sm text-muted-foreground">
        Vigência de <span className="tabular-nums">{fases.vigenciaInicio}</span> a <span className="tabular-nums">{fases.vigenciaFim}</span> · {fases.fasesDoPlano}{" "}
        {fases.fasesDoPlano === 1 ? "fase prevista" : "fases previstas"} no plano. A data prevista é a do contrato e não muda; a realizada é a da entrega do treino.
      </p>
      <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="bg-muted text-left text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-2.5">Fase</th>
              <th className="px-4 py-2.5">Prevista</th>
              <th className="px-4 py-2.5">Realizada</th>
              <th className="px-4 py-2.5">Diferença</th>
              <th className="px-4 py-2.5">Situação</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {itens.map((l) => (
              <tr key={l.numero} className={l.tipo === "atual" ? "bg-primary/5" : ""} data-fase-historico={l.numero}>
                <td className="px-4 py-2.5">
                  <span className="flex items-center gap-2 font-medium whitespace-nowrap">
                    <Marco tipo={l.tipo} pequeno />
                    Fase {l.numero}
                  </span>
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap tabular-nums text-muted-foreground">{l.prevista ?? "—"}</td>
                <td className={`px-4 py-2.5 tabular-nums ${l.realizada ? "font-medium" : "text-texto-terciario"}`}>{l.realizada ?? "—"}</td>
                <td className="px-4 py-2.5">
                  <Diferenca dias={l.desvio} />
                </td>
                <td className="px-4 py-2.5 text-muted-foreground">{l.situacao}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
