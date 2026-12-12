import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { hrefCom } from "@/lib/listagem";

type Props = {
  caminho: string;
  params: Record<string, string | undefined>;
  atual: number;
  totalPaginas: number;
  total: number;
  rotuloItens: [singular: string, plural: string];
  /** Sem a linha de contagem (Trocas e Onboarding, decisão de 30/11/2026): só os botões, quando houver páginas. */
  semContagem?: boolean;
  /** Mostra os botões mesmo com uma página só (Trocas, pedido de 10/12/2026). */
  sempreVisivel?: boolean;
  /** Conteúdo à esquerda dos botões, na mesma linha (legenda de Trocas, 11/12/2026). */
  esquerda?: React.ReactNode;
};

// Contagem de registros sempre visível (BRD seção 14) e navegação entre páginas.
export function Paginacao({ caminho, params, atual, totalPaginas, total, rotuloItens, semContagem = false, sempreVisivel = false, esquerda }: Props) {
  const rotulo = total === 1 ? rotuloItens[0] : rotuloItens[1];
  if (semContagem && totalPaginas <= 1 && !sempreVisivel) return null;
  return (
    <div className={`${esquerda ? "mt-2" : "mt-4"} flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground`}>
      {esquerda ?? (semContagem ? <span /> : (
        <p>
          {total.toLocaleString("pt-BR")} {rotulo}
        </p>
      ))}
      {(totalPaginas > 1 || sempreVisivel) && (
        <nav aria-label="Paginação" className="ml-auto flex items-center gap-1">
          <BotaoPagina href={hrefCom(caminho, params, { pagina: atual - 1 })} desabilitado={atual <= 1} rotulo="Página anterior">
            <ChevronLeft className="size-4" />
          </BotaoPagina>
          <span className="px-2 tabular-nums">
            {atual} de {totalPaginas}
          </span>
          <BotaoPagina href={hrefCom(caminho, params, { pagina: atual + 1 })} desabilitado={atual >= totalPaginas} rotulo="Próxima página">
            <ChevronRight className="size-4" />
          </BotaoPagina>
        </nav>
      )}
    </div>
  );
}

function BotaoPagina({ href, desabilitado, rotulo, children }: { href: string; desabilitado: boolean; rotulo: string; children: React.ReactNode }) {
  if (desabilitado) {
    return (
      <Button variant="outline" size="icon" disabled aria-label={rotulo}>
        {children}
      </Button>
    );
  }
  return (
    <Button variant="outline" size="icon" asChild>
      <Link href={href} aria-label={rotulo}>
        {children}
      </Link>
    </Button>
  );
}
