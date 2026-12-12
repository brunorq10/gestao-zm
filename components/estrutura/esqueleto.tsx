// Esqueletos de carregamento (pedido de 30/11/2026): enquanto a tela busca
// os dados, a navegação mostra blocos cinza no formato da tela em vez de
// congelar a página anterior. Usados pelos loading.tsx do App Router.
// Sem título: a barra superior já mostra o nome da tela.

/** Bloco cinza pulsante. Tamanho e forma vêm de `className`. */
export function EsqueletoBloco({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-xl bg-muted ${className}`} />;
}

/** Contêiner da tela em carregamento, anunciado aos leitores de tela. */
export function EsqueletoTela({ children }: { children: React.ReactNode }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Carregando…</span>
      {children}
    </div>
  );
}

/** Linha de cartões de indicador (como os resumos do Financeiro). */
export function EsqueletoCartoes({ quantidade = 3 }: { quantidade?: number }) {
  const colunas = quantidade >= 5 ? "lg:grid-cols-5" : quantidade === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3";
  return (
    <div aria-hidden="true" className={`mb-4 grid grid-cols-2 gap-2 sm:gap-3 ${colunas}`}>
      {Array.from({ length: quantidade }, (_, i) => (
        <div key={i} className="min-w-0 rounded-xl border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
          <EsqueletoBloco className="h-3 w-20 rounded-md" />
          <EsqueletoBloco className="mt-2 h-6 w-28 rounded-md" />
          <EsqueletoBloco className="mt-2 h-3 w-24 rounded-md" />
        </div>
      ))}
    </div>
  );
}

/** Barra de filtros (abas de filtro à esquerda, busca à direita). */
export function EsqueletoFiltros({ abas = 4 }: { abas?: number }) {
  return (
    <div aria-hidden="true" className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap gap-1 rounded-lg bg-secondary p-1 ring-1 ring-border ring-inset">
        {Array.from({ length: abas }, (_, i) => (
          <EsqueletoBloco key={i} className="h-11 w-24 rounded-md" />
        ))}
      </div>
      <EsqueletoBloco className="h-11 w-full rounded-md lg:w-80" />
    </div>
  );
}

/** Tabela (computador) e lista de cartões (celular). */
export function EsqueletoTabela({ linhas = 8, colunas = 5 }: { linhas?: number; colunas?: number }) {
  return (
    <div aria-hidden="true">
      <div className="hidden overflow-clip rounded-xl border bg-card shadow-xs lg:block">
        <div className="flex gap-4 border-b bg-muted px-4 py-3">
          {Array.from({ length: colunas }, (_, c) => (
            <div key={c} className="h-3 flex-1 rounded-md bg-border" />
          ))}
        </div>
        {Array.from({ length: linhas }, (_, l) => (
          <div key={l} className="flex gap-4 border-b px-4 py-4 last:border-0">
            {Array.from({ length: colunas }, (_, c) => (
              <EsqueletoBloco key={c} className={`h-4 flex-1 rounded-md ${c === 0 ? "max-w-48" : ""}`} />
            ))}
          </div>
        ))}
      </div>
      <ul className="flex flex-col gap-2 lg:hidden">
        {Array.from({ length: Math.min(linhas, 5) }, (_, l) => (
          <li key={l} className="rounded-xl border bg-card p-4 shadow-xs">
            <EsqueletoBloco className="h-4 w-40 rounded-md" />
            <EsqueletoBloco className="mt-2 h-3 w-56 max-w-full rounded-md" />
            <EsqueletoBloco className="mt-2 h-3 w-24 rounded-md" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Lista de cartões em linha (como as parcelas do Financeiro). */
export function EsqueletoLista({ itens = 6 }: { itens?: number }) {
  return (
    <ul aria-hidden="true" className="flex flex-col gap-2">
      {Array.from({ length: itens }, (_, i) => (
        <li key={i} className="flex items-center justify-between gap-4 rounded-xl border bg-card p-4 shadow-xs">
          <div className="min-w-0 flex-1">
            <EsqueletoBloco className="h-4 w-44 rounded-md" />
            <EsqueletoBloco className="mt-2 h-3 w-64 max-w-full rounded-md" />
          </div>
          <EsqueletoBloco className="h-11 w-24 shrink-0 rounded-md" />
        </li>
      ))}
    </ul>
  );
}
