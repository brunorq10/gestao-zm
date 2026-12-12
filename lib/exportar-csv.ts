// Resposta das rotas "Exportar" (pedido de 30/11/2026): verifica a permissão
// no servidor (RN-94) antes de ler qualquer dado e devolve o CSV como
// download. Sem sessão, exigirPermissao redireciona para /entrar.
import { ErroSemPermissao, exigirPermissao } from "@/lib/auth/sessao";
import type { Permissao } from "@/lib/auth/permissoes";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { documentoCsv, type CelulaCsv } from "@/lib/regras/csv";
import { hojeEmSaoPaulo } from "@/lib/formatacao";

type Planilha = { cabecalho: ReadonlyArray<string>; linhas: ReadonlyArray<ReadonlyArray<CelulaCsv>> };

export async function respostaCsv(permissao: Permissao, prefixoArquivo: string, gerar: () => Promise<Planilha>): Promise<Response> {
  try {
    await exigirPermissao(permissao);
  } catch (erro) {
    if (erro instanceof ErroSemPermissao) return new Response("Sem permissão para exportar.", { status: 403 });
    throw erro; // inclui o redirecionamento para /entrar
  }
  const { cabecalho, linhas } = await gerar();
  const nome = `${prefixoArquivo}-${diaCalendarioParaTexto(hojeEmSaoPaulo())}.csv`;
  return new Response(documentoCsv(cabecalho, linhas), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nome}"`,
      "Cache-Control": "no-store",
    },
  });
}

/** Parâmetros da URL no mesmo formato que as páginas recebem. */
export function parametrosDaUrl(request: Request): Record<string, string> {
  return Object.fromEntries(new URL(request.url).searchParams);
}
