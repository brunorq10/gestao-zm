// Parcela pronta para exibir (servidor → tela). Mesma leitura na lista do
// Financeiro e na ficha do contrato.
import Decimal from "decimal.js";
import { formatarDiaCalendario, formatarMoeda } from "@/lib/formatacao";
import { diaCalendarioParaTexto } from "@/lib/regras/dia-calendario";
import { valorParaCampo } from "@/lib/regras/moeda";
import { encargosSugeridos, situacaoParcela, type EstadoParcela, type FaixaAtraso } from "@/lib/regras/parcelas";
import { recebidoDaParcela } from "./calculo";

export type CorParcela = "neutro" | "atencao" | "critico" | "positivo";

const FAIXA: Record<FaixaAtraso, string> = {
  em_atraso: "cobrar",
  suspensao: "passível de suspensão",
  judicial: "passível de cobrança judicial",
};
const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

type Dinheiro = { toFixed(c: number): string };
type Rec = {
  id: number;
  tipo: "baixa" | "estorno" | "estorno_operadora";
  data: Date;
  valor: Dinheiro;
  valor_encargos: Dinheiro;
  valor_liquido: Dinheiro | null;
  automatico: boolean;
  observacao: string | null;
  justificativa: string | null;
  estorno_de_id: number | null;
  forma_pagamento: { nome: string; codigo: string };
  criador: { nome: string };
};

export type RecebimentoVisao = {
  id: number;
  tipo: Rec["tipo"];
  data: string;
  valor: string;
  encargos: string | null;
  liquido: string | null;
  forma: string;
  autor: string;
  automatico: boolean;
  observacao: string | null;
  justificativa: string | null;
  estornado: boolean;
  /** Ações possíveis (só em baixa não estornada). */
  podeEstornar: boolean;
  podeConferir: boolean;
  podeEstornoOperadora: boolean;
  liquidoCampo: string;
};

export type ParcelaVisao = {
  id: number;
  contratoId: number;
  /** Para "Parcelas da aluna"; null quando a consulta não trouxe o id. */
  alunaId: number | null;
  aluna: string;
  plano: string;
  rotulo: string;
  vencimento: string;
  vencimentoIso: string;
  valor: string;
  saldo: string;
  /** Principal já pago (baixas menos estornos de correção). */
  pago: string;
  /** Dia da última baixa não estornada (dd/MM/yyyy), ou null. */
  pagoEm: string | null;
  saldoCampo: string;
  estado: EstadoParcela;
  diasAtraso: number;
  cor: CorParcela;
  situacao: string;
  aConferir: boolean;
  formaPadraoId: number;
  encargos: { multa: string; juros: string; total: string; totalCampo: string } | null;
  recebimentos: RecebimentoVisao[];
  /** Saldo em texto ("900.00"), para somar com decimal.js. */
  saldoValor: string;
};

type Dados = {
  id: number;
  contrato_id: number;
  tipo: "entrada_unica" | "mensal" | "cobranca_estorno";
  numero: number;
  total: number;
  vencimento: Date;
  valor: Dinheiro;
  multa: Dinheiro;
  contrato: { plano_nome: string; aluna: { id?: number; nome: string } };
  condicao_pagamento: { forma_pagamento_id: number; forma_pagamento: { nome: string } };
  recebimentos: Rec[];
};

export function montarParcela(p: Dados, hoje: Date): ParcelaVisao {
  const recebido = recebidoDaParcela(p.recebimentos);
  const s = situacaoParcela({ valor: p.valor.toFixed(2), vencimento: p.vencimento, recebido }, hoje);
  const estornadas = new Set(p.recebimentos.filter((r) => r.estorno_de_id !== null).map((r) => r.estorno_de_id));
  const baixas = p.recebimentos.filter((r) => r.tipo === "baixa" && !estornadas.has(r.id)).sort((a, b) => a.data.getTime() - b.data.getTime());
  const aConferir = p.recebimentos.some((r) => r.tipo === "baixa" && r.valor_liquido === null && !estornadas.has(r.id));
  const forma = p.condicao_pagamento.forma_pagamento.nome;
  const rotulo =
    p.tipo === "cobranca_estorno"
      ? `Cobrança de estorno (${forma})${new Decimal(p.multa.toFixed(2)).isZero() ? "" : `, com multa de ${formatarMoeda(p.multa)}`}`
      : p.tipo === "entrada_unica"
        ? `${forma} · entrada única`
        : `${forma} · ${p.numero}/${p.total}`;

  let cor: CorParcela;
  let situacao: string;
  switch (s.estado) {
    case "paga":
      cor = "positivo";
      situacao = aConferir ? "Paga · líquido a conferir" : "Paga";
      break;
    case "vencida":
      cor = "critico";
      situacao = `Vencida há ${dias(s.diasAtraso)} — ${FAIXA[s.faixa!]}`;
      break;
    case "vencendo": {
      cor = "atencao";
      const faltam = Math.round((p.vencimento.getTime() - hoje.getTime()) / 86_400_000);
      situacao = faltam === 0 ? "Vence hoje" : `Vence em ${dias(faltam)}`;
      break;
    }
    default:
      cor = "neutro";
      situacao = "A vencer";
  }
  if (s.parcial) situacao += ` · parcial, falta ${formatarMoeda(s.saldo)}`;

  const e = s.estado === "vencida" ? encargosSugeridos(s.saldo, s.diasAtraso) : null;
  return {
    id: p.id,
    contratoId: p.contrato_id,
    alunaId: p.contrato.aluna.id ?? null,
    aluna: p.contrato.aluna.nome,
    plano: p.contrato.plano_nome,
    rotulo,
    vencimento: formatarDiaCalendario(p.vencimento),
    vencimentoIso: diaCalendarioParaTexto(p.vencimento),
    valor: formatarMoeda(p.valor),
    saldo: formatarMoeda(s.saldo),
    pago: formatarMoeda(recebido),
    pagoEm: baixas.length ? formatarDiaCalendario(baixas[baixas.length - 1]!.data) : null,
    saldoCampo: valorParaCampo(s.saldo.toFixed(2)),
    estado: s.estado,
    diasAtraso: s.diasAtraso,
    cor,
    situacao,
    aConferir,
    formaPadraoId: p.condicao_pagamento.forma_pagamento_id,
    encargos: e && {
      multa: formatarMoeda(e.multa),
      juros: formatarMoeda(e.juros),
      total: formatarMoeda(e.total),
      totalCampo: valorParaCampo(e.total.toFixed(2)),
    },
    recebimentos: [...p.recebimentos]
      .sort((a, b) => a.data.getTime() - b.data.getTime() || a.id - b.id)
      .map((r) => {
        const baixaViva = r.tipo === "baixa" && !estornadas.has(r.id);
        return {
          id: r.id,
          tipo: r.tipo,
          data: formatarDiaCalendario(r.data),
          valor: formatarMoeda(r.valor),
          encargos: new Decimal(r.valor_encargos.toFixed(2)).isZero() ? null : formatarMoeda(r.valor_encargos),
          liquido: r.valor_liquido ? formatarMoeda(r.valor_liquido) : null,
          forma: r.forma_pagamento.nome,
          autor: r.automatico ? "Sistema (quitação na origem)" : r.criador.nome,
          automatico: r.automatico,
          observacao: r.observacao,
          justificativa: r.justificativa,
          estornado: r.tipo === "baixa" && estornadas.has(r.id),
          podeEstornar: baixaViva,
          podeConferir: baixaViva,
          podeEstornoOperadora: baixaViva && r.forma_pagamento.codigo.startsWith("cartao"),
          liquidoCampo: r.valor_liquido ? valorParaCampo(r.valor_liquido.toFixed(2)) : "",
        };
      }),
    saldoValor: s.saldo.toFixed(2),
  };
}

/** Consulta padrão das parcelas (com o que montarParcela precisa). */
export const INCLUSAO_PARCELA = {
  contrato: { select: { plano_nome: true, aluna: { select: { id: true, nome: true } } } },
  condicao_pagamento: { select: { forma_pagamento_id: true, forma_pagamento: { select: { nome: true } } } },
  recebimentos: {
    where: { cancelado_em: null },
    include: { forma_pagamento: { select: { nome: true, codigo: true } }, criador: { select: { nome: true } } },
  },
} as const;
