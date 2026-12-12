// Municípios do IBGE (API de localidades, baixada em 28/09/2026 e fixada em
// lib/dados). Só no servidor: o navegador recebe apenas as cidades da UF
// escolhida.
import "server-only";
import dados from "./dados/municipios-ibge.json";

type Municipio = [codigoIbge: number, nome: string];
// O JSON é importado como (string | number)[][]; o formato real é [código, nome].
const POR_UF = dados as unknown as Record<string, Municipio[]>;

export function municipiosDaUf(uf: string): Municipio[] {
  return POR_UF[uf] ?? [];
}

/** Nome oficial do município, se o código pertencer à UF; senão null. */
export function municipioDaUf(uf: string, codigoIbge: number): string | null {
  return POR_UF[uf]?.find(([codigo]) => codigo === codigoIbge)?.[1] ?? null;
}
