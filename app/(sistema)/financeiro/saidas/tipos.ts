// Saídas (04/12/2026): rótulos e tipos compartilhados entre tela e servidor.
import type { EstadoDespesa } from "@/lib/regras/despesas";
import type { CorSituacao } from "@/components/estrutura/linha-do-tempo";

export const FORMAS_DESPESA = ["pix", "boleto", "cartao_credito", "debito_automatico", "transferencia", "dinheiro"] as const;
export type FormaDespesa = (typeof FORMAS_DESPESA)[number];

export const ROTULO_FORMA_DESPESA: Record<FormaDespesa, string> = {
  pix: "Pix",
  boleto: "Boleto",
  cartao_credito: "Cartão de crédito",
  debito_automatico: "Débito automático",
  transferencia: "Transferência",
  dinheiro: "Dinheiro",
};

export const ROTULO_ESTADO_DESPESA: Record<EstadoDespesa, string> = {
  paga: "Paga",
  agendada: "Automático",
  a_pagar: "A pagar",
  vencida: "Vencida",
};

// Cor com significado fixo: vermelho = vencida; âmbar = a pagar; verde = paga.
export const COR_ESTADO_DESPESA: Record<EstadoDespesa, CorSituacao> = {
  paga: "positivo",
  agendada: "neutro",
  a_pagar: "atencao",
  vencida: "critico",
};

export type Resultado = { ok: true } | { ok: false; erro: string; campos?: Partial<Record<string, string>> };

/** Lançamento pronto para a tela (datas em yyyy-mm-dd, valores em texto). */
export type SaidaVisao = {
  id: number;
  descricao: string;
  categoriaId: number;
  categoria: string;
  valor: string; // "1234.50"
  vencimento: string;
  forma: FormaDespesa;
  automatico: boolean;
  pagoEm: string | null;
  /** Data efetiva do pagamento (manual ou o vencimento da automática). */
  pagamento: string | null;
  estado: EstadoDespesa;
  fixa: { id: number } | null;
  observacao: string | null;
  cancelada: { em: string; justificativa: string } | null;
};

export type FixaVisao = {
  id: number;
  descricao: string;
  categoriaId: number;
  categoria: string;
  valor: string;
  dia: number;
  forma: FormaDespesa;
  automatico: boolean;
  inicio: string; // yyyy-mm (mês)
  fim: string | null;
  observacao: string | null;
  encerrada: boolean;
};
