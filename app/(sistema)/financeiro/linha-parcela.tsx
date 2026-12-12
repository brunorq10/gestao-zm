import Link from "next/link";
import { ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AcoesParcela } from "./acoes-parcela";
import type { CorParcela, ParcelaVisao } from "./situacao";

// A situação vai na cor do vencimento (pedido de 30/11/2026: sem o comentário
// "Vencida há N dias — passível de…" na linha). O texto completo fica na dica.
const COR_VENCIMENTO: Record<CorParcela, string> = {
  critico: "font-medium text-status-atrasada",
  atencao: "font-medium text-status-semana7",
  positivo: "",
  neutro: "",
};

// Uma parcela na lista (Financeiro, detalhe do mês no fluxo de caixa e ficha do contrato).
// `parcelasDaAluna`: link para ver todas as parcelas da aluna (baixar várias em sequência).
export function LinhaParcela({ parcela: p, formas, href, parcelasDaAluna }: { parcela: ParcelaVisao; formas: Array<{ id: number; nome: string }>; href: string; parcelasDaAluna?: string }) {
  // Datas em que a parcela foi paga (baixas não estornadas), da mais antiga à mais recente.
  const pagoEm = p.recebimentos.filter((r) => r.tipo === "baixa" && !r.estornado).map((r) => r.data);
  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card shadow-xs p-4 xl:flex-row xl:items-center" data-parcela={p.id}>
      <div className="min-w-0 flex-1">
        <Link href={href} className="font-medium hover:underline">
          {p.aluna}
        </Link>
        <p className="text-sm text-muted-foreground">
          {p.plano} · {p.rotulo}
        </p>
      </div>
      <dl className="grid shrink-0 grid-cols-4 gap-3 text-sm xl:w-[25rem]">
        <div>
          <dt className="text-xs text-muted-foreground">Vencimento</dt>
          <dd className={`tabular-nums ${COR_VENCIMENTO[p.cor]}`} title={p.situacao} data-situacao={p.estado}>
            {p.vencimento}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Valor</dt>
          <dd className="tabular-nums">{p.valor}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Saldo</dt>
          <dd className="tabular-nums">{p.saldo}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Pago em</dt>
          <dd className="tabular-nums" title={pagoEm.length > 1 ? `Pagamentos em ${pagoEm.join(", ")}` : undefined} data-pago-em>
            {pagoEm.length === 0 ? (
              <span className="text-texto-terciario">—</span>
            ) : (
              <>
                {pagoEm[pagoEm.length - 1]}
                {pagoEm.length > 1 && <span className="ml-1 text-xs text-muted-foreground">+{pagoEm.length - 1}</span>}
              </>
            )}
          </dd>
        </div>
      </dl>
      {/* Largura fixa: as colunas ficam alinhadas mesmo sem "Registrar baixa" (parcela paga). */}
      <div className={`flex shrink-0 flex-col gap-2 sm:flex-row xl:justify-end ${parcelasDaAluna ? "xl:w-[26rem]" : "xl:w-64"}`}>
        {parcelasDaAluna && (
          <Button variant="outline" asChild>
            <Link href={parcelasDaAluna} aria-label={`Ver todas as parcelas de ${p.aluna}`}>
              <ListChecks /> Parcelas do aluno
            </Link>
          </Button>
        )}
        <AcoesParcela parcela={p} formas={formas} />
      </div>
    </li>
  );
}
