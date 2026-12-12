// Padrão de listagem (RN-96): toda listagem nasce paginada, filtrável e
// ordenável. O estado vive na URL — dá para recarregar, voltar e
// compartilhar o link sem perder filtro nem página.

export const ITENS_POR_PAGINA = 20;

export type ParametrosBusca = Record<string, string | string[] | undefined>;

export function texto(params: ParametrosBusca, chave: string): string | undefined {
  const valor = params[chave];
  const v = Array.isArray(valor) ? valor[0] : valor;
  return v?.trim() || undefined;
}

/** Valor da URL restrito a uma lista conhecida; fora dela, o padrão. */
export function opcao<T extends string>(params: ParametrosBusca, chave: string, validas: readonly T[], padrao: T): T {
  const v = texto(params, chave);
  return v && (validas as readonly string[]).includes(v) ? (v as T) : padrao;
}

export function pagina(params: ParametrosBusca): number {
  const n = Number(texto(params, "pagina"));
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export function paginacao(paginaAtual: number, total: number) {
  const totalPaginas = Math.max(1, Math.ceil(total / ITENS_POR_PAGINA));
  const atual = Math.min(paginaAtual, totalPaginas);
  return {
    atual,
    totalPaginas,
    total,
    skip: (atual - 1) * ITENS_POR_PAGINA,
    take: ITENS_POR_PAGINA,
  };
}

/** Monta o link da listagem mantendo os parâmetros atuais e trocando alguns. */
export function hrefCom(
  caminho: string,
  atuais: Record<string, string | undefined>,
  trocas: Record<string, string | number | undefined>,
): string {
  const url = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...atuais, ...trocas })) {
    if (v !== undefined && v !== "") url.set(k, String(v));
  }
  const q = url.toString();
  return q ? `${caminho}?${q}` : caminho;
}
