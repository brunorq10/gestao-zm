import "server-only";

// Parcelas nascem das partes do pagamento da venda (RN-59 a RN-62).
// Sempre dentro de banco.transacao.
import type { DbAuditado } from "@/lib/db";
import { gerarParcelas } from "@/lib/regras/parcelas";

type Parte = {
  id: number;
  contrato_id: number;
  forma_pagamento_id: number;
  quitacao_na_origem: boolean;
  valor: { toFixed(casas: number): string };
  quantidade_parcelas: number;
  data_primeiro_vencimento: Date;
};

/**
 * Gera as parcelas de uma parte. Quitação na origem: entrada única que já
 * nasce paga, com o líquido a conferir (RN-60, RN-63; decisão de 29/09/2026).
 */
export async function gerarParcelasDaParte(banco: DbAuditado, usuarioId: number, parte: Parte) {
  const parcelas = gerarParcelas({
    valor: parte.valor.toFixed(2),
    quantidade: parte.quantidade_parcelas,
    primeiroVencimento: parte.data_primeiro_vencimento,
    quitacaoNaOrigem: parte.quitacao_na_origem,
  });
  for (const p of parcelas) {
    const criada = await banco.parcela.create({
      data: {
        contrato_id: parte.contrato_id,
        condicao_pagamento_id: parte.id,
        tipo: parte.quitacao_na_origem ? "entrada_unica" : "mensal",
        numero: p.numero,
        total: p.total,
        vencimento: p.vencimento,
        valor: p.valor.toFixed(2),
        criado_por: usuarioId,
      },
      select: { id: true },
    });
    if (parte.quitacao_na_origem) {
      await banco.recebimento.create({
        data: {
          parcela_id: criada.id,
          tipo: "baixa",
          data: p.vencimento,
          valor: p.valor.toFixed(2),
          forma_pagamento_id: parte.forma_pagamento_id,
          automatico: true,
          criado_por: usuarioId,
        },
      });
    }
  }
}

/**
 * A parte tem movimento no Financeiro? Baixa manual ou líquido conferido,
 * sem estorno. Parte com movimento não pode ser refeita nem retirada.
 */
export async function parteTemMovimento(banco: DbAuditado, parteId: number): Promise<boolean> {
  const n = await banco.recebimento.count({
    where: {
      cancelado_em: null,
      tipo: "baixa",
      estorno: { is: null },
      parcela: { condicao_pagamento_id: parteId, cancelado_em: null },
      OR: [{ automatico: false }, { valor_liquido: { not: null } }],
    },
  });
  return n > 0;
}

/** Cancela as parcelas de uma parte e seus recebimentos (RN-86), no mesmo instante. */
export async function cancelarParcelasDaParte(banco: DbAuditado, parteId: number, justificativa: string, agora: Date) {
  await banco.recebimento.updateMany({
    where: { cancelado_em: null, parcela: { condicao_pagamento_id: parteId, cancelado_em: null } },
    data: { cancelado_em: agora, cancelamento_justificativa: justificativa },
  });
  await banco.parcela.updateMany({
    where: { condicao_pagamento_id: parteId, cancelado_em: null },
    data: { cancelado_em: agora, cancelamento_justificativa: justificativa },
  });
}
