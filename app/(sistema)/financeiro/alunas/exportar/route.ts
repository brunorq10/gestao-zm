// Exportar do Financeiro por aluno: as mesmas vendas da tela (mesmos filtros,
// cálculos e ordem, de ../dados), todas as linhas, sem paginação.
import { ROTULO_ESTADO } from "@/lib/estado-contrato";
import { respostaCsv, parametrosDaUrl } from "@/lib/exportar-csv";
import { formatarDiaCalendario } from "@/lib/formatacao";
import { dinheiroCsv } from "@/lib/regras/csv";
import { carregarFinanceiroPorAluna, ROTULO_SITUACAO_ALUNA } from "../dados";

const CABECALHO = [
  "Aluno",
  "Plano",
  "Contrato",
  "Situação",
  "Vendido",
  "Devido",
  "Pago",
  "Falta",
  "Vencido",
  "Parcelas vencidas",
  "Último pagamento",
  "Próximo vencimento",
  "Valor do próximo vencimento",
];

export async function GET(request: Request) {
  return respostaCsv("gerir_financeiro", "financeiro-por-aluno", async () => {
    const { filtradas } = await carregarFinanceiroPorAluna(parametrosDaUrl(request));
    return {
      cabecalho: CABECALHO,
      linhas: filtradas.map(({ c, r }) => [
        c.aluna.nome,
        c.plano_nome,
        ROTULO_ESTADO[c.estado],
        ROTULO_SITUACAO_ALUNA[r.situacao],
        dinheiroCsv(c.valor_vendido),
        dinheiroCsv(r.devido),
        dinheiroCsv(r.pago),
        dinheiroCsv(r.falta),
        dinheiroCsv(r.vencido),
        r.parcelasVencidas,
        r.ultimoPagamento ? formatarDiaCalendario(r.ultimoPagamento) : "",
        r.proximoVencimento ? formatarDiaCalendario(r.proximoVencimento.data) : "",
        r.proximoVencimento ? dinheiroCsv(r.proximoVencimento.valor) : "",
      ]),
    };
  });
}
