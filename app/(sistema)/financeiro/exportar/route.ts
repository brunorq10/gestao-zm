// Exportar da lista de parcelas do Financeiro: as mesmas parcelas da tela
// (mesmos filtros e ordem, de ../dados), todas as linhas, sem paginação.
import { respostaCsv, parametrosDaUrl } from "@/lib/exportar-csv";
import { dinheiroCsv } from "@/lib/regras/csv";
import { carregarParcelas } from "../dados";

const CABECALHO = ["Aluno", "Plano", "Parcela", "Vencimento", "Valor", "Saldo", "Situação", "Pago em"];

export async function GET(request: Request) {
  return respostaCsv("gerir_financeiro", "parcelas", async () => {
    const { filtradas, valorOriginal } = await carregarParcelas(parametrosDaUrl(request));
    return {
      cabecalho: CABECALHO,
      linhas: filtradas.map((p) => [
        p.aluna,
        p.plano,
        p.rotulo,
        p.vencimento,
        dinheiroCsv(valorOriginal.get(p.id)!),
        dinheiroCsv(p.saldoValor),
        // Sem o comentário de faixa ("— passível de ..."), como na tela de Parcelas.
        p.situacao.split(" — ")[0],
        // Datas das baixas que continuam valendo (estornadas ficam de fora).
        p.recebimentos.filter((r) => r.tipo === "baixa" && !r.estornado).map((r) => r.data).join(", "),
      ]),
    };
  });
}
