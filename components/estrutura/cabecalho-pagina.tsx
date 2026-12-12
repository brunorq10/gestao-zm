// Cabeçalho padrão de tela (BRD seção 14): nome da tela à esquerda;
// filtros e ação principal à direita. `categoria` indica o grupo do menu
// a que a tela pertence.
//
// `naBarraSuperior` (decisão de 30/11/2026): telas principais do menu, cujo
// nome já está na barra superior do computador. Ali o título não se repete
// (fica só para leitores de tela), não há descrição e as ações (children)
// sobem para a barra; no celular, que não tem a barra, título e ações ficam
// na página.
import { NaBarra } from "@/components/estrutura/na-barra";

type Props =
  | { naBarraSuperior: true; titulo: string; children?: React.ReactNode }
  | { naBarraSuperior?: false; titulo: string; categoria?: string; descricao?: string; children?: React.ReactNode };

export function CabecalhoPagina(props: Props) {
  const { titulo, children } = props;
  if (props.naBarraSuperior) {
    return (
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between md:mb-0">
        <h1 className="text-2xl font-semibold tracking-tight md:sr-only">{titulo}</h1>
        {children && (
          <NaBarra lugar="acoes" classeNaPagina="flex flex-wrap items-center gap-2">
            {children}
          </NaBarra>
        )}
      </div>
    );
  }
  const { categoria, descricao } = props;
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {categoria && <p className="mb-1.5 text-xs font-semibold tracking-wider text-primary uppercase">{categoria}</p>}
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        {descricao && <p className="mt-1.5 max-w-3xl text-sm text-muted-foreground">{descricao}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
