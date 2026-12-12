// Exportar do Controle de vendas: as mesmas vendas da tela (mesmos filtros
// e cálculos, de ../dados), todas as linhas, sem paginação.
import Decimal from "decimal.js";
import { respostaCsv, parametrosDaUrl } from "@/lib/exportar-csv";
import { formatarDiaCalendario, formatarMoeda } from "@/lib/formatacao";
import { dinheiroCsv } from "@/lib/regras/csv";
import { carregarVendas, ROTULO_SITUACAO_VENDA } from "../dados";

const CABECALHO = ["Data", "Aluno", "Plano", "Tipo", "Pagamento", "Vendido", "Total a pagar pelo aluno", "Recebido", "Falta", "Situação", "Dias de atraso"];

// Valor dentro de texto: com R$, espaço comum no lugar do não separável.
const moedaNoTexto = (valor: Decimal | string) => formatarMoeda(new Decimal(valor)).replace(/\s/g, " ");

export async function GET(request: Request) {
  return respostaCsv("gerir_financeiro", "vendas", async () => {
    const { filtradas } = await carregarVendas(parametrosDaUrl(request));
    return {
      cabecalho: CABECALHO,
      linhas: filtradas.map(({ c, venda, financeiro, recebido }) => {
        const pagoAluno = venda.partes.reduce((s, p) => s.plus(p.valor), new Decimal(0));
        return [
          formatarDiaCalendario(c.data_fechamento),
          c.aluna.nome,
          venda.plano,
          venda.renovacao ? "Renovação" : "Nova",
          venda.partes.map((p) => `${p.forma}${p.parcelas > 1 ? ` ${p.parcelas}x` : ""} ${moedaNoTexto(p.valor)}`).join(" + "),
          dinheiroCsv(venda.vendido),
          dinheiroCsv(pagoAluno),
          dinheiroCsv(recebido),
          dinheiroCsv(financeiro.falta),
          ROTULO_SITUACAO_VENDA[financeiro.situacao],
          financeiro.situacao === "em_atraso" ? financeiro.diasAtraso : "",
        ];
      }),
    };
  });
}
