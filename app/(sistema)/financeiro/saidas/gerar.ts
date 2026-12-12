import "server-only";
// Geração mensal das despesas fixas (04/12/2026): cada despesa fixa ganha um
// lançamento por mês, até o mês seguinte ao atual. Roda ao abrir as telas que
// mostram saídas (Saídas, Fluxo de caixa, Início) e ao salvar uma fixa.
// Idempotente: o índice único (despesa_fixa_id, competencia) impede duplicar,
// e um mês cancelado não é gerado de novo. Autor: a conta técnica "sistema".
import { db, dbComo } from "@/lib/db";
import { idDoSistema } from "@/lib/db/sistema";
import { competenciasDevidas, limiteDeGeracao, vencimentoNoMes } from "@/lib/regras/despesas";

const chave = (d: Date) => d.toISOString().slice(0, 10);

export async function garantirLancamentosFixos(hoje: Date): Promise<number> {
  const limite = limiteDeGeracao(hoje);
  const fixas = await db.despesaFixa.findMany({
    where: { cancelado_em: null, inicio: { lte: limite } },
    select: {
      id: true,
      descricao: true,
      categoria_id: true,
      valor: true,
      dia_vencimento: true,
      forma: true,
      pagamento_automatico: true,
      inicio: true,
      fim: true,
      despesas: { select: { competencia: true } },
    },
  });
  const faltando = fixas.flatMap((f) => {
    const existentes = new Set(f.despesas.map((x) => (x.competencia ? chave(x.competencia) : "")));
    return competenciasDevidas(f.inicio, f.fim, limite)
      .filter((m) => !existentes.has(chave(m)))
      .map((competencia) => ({ f, competencia }));
  });
  if (faltando.length === 0) return 0;

  const sistema = await idDoSistema();
  const banco = dbComo(sistema);
  let criados = 0;
  for (const { f, competencia } of faltando) {
    try {
      await banco.despesa.create({
        data: {
          descricao: f.descricao,
          categoria_id: f.categoria_id,
          valor: f.valor,
          vencimento: vencimentoNoMes(competencia, f.dia_vencimento),
          forma: f.forma,
          pagamento_automatico: f.pagamento_automatico,
          despesa_fixa_id: f.id,
          competencia,
          criado_por: sistema,
        },
      });
      criados += 1;
    } catch (e) {
      // Outra requisição gerou o mesmo mês ao mesmo tempo: o índice único segura.
      if ((e as { code?: string }).code !== "P2002") throw e;
    }
  }
  return criados;
}
