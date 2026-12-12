// Pendências da aluna na fila de trocas (pedido de 30/11/2026: "de qualquer
// tipo — financeiras, falta foto, contrato sem assinar"). Junta o que já é
// calculado em cada módulo; nenhuma regra nova de negócio nasce aqui.
import Decimal from "decimal.js";
import { formatarDiaCalendario, formatarMoeda } from "@/lib/formatacao";
import { diasCorridosEntre } from "@/lib/regras/dias-uteis";
import { situacaoParcela } from "@/lib/regras/parcelas";
import { recebidoDaParcela } from "../financeiro/calculo";
import type { FaseVisao } from "./situacao";

export type TipoPendencia = "financeiro" | "documentos" | "treino" | "contrato";
export type Pendencia = { tipo: TipoPendencia; texto: string };

type Dados = {
  estado: string;
  onboarding: { cadastro_mfit_em: Date | null; anamnese_em: Date | null; fotos_em: Date | null; contrato_assinado_em: Date | null } | null;
  parcelas: Array<{
    valor: { toFixed(casas: number): string };
    vencimento: Date;
    recebimentos: Array<{ tipo: "baixa" | "estorno" | "estorno_operadora"; valor: { toFixed(casas: number): string } }>;
  }>;
  /** Pausa médica em andamento. */
  pausa: { previsao_retorno: Date } | null;
};

const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

export function pendenciasDaAluna(c: Dados, fase: FaseVisao, hoje: Date): Pendencia[] {
  const lista: Pendencia[] = [];

  // Financeiro: parcelas vencidas com saldo (RN-66, RN-67) e suspensão (RN-68).
  const vencidas = c.parcelas
    .map((p) => ({ p, s: situacaoParcela({ valor: p.valor.toFixed(2), vencimento: p.vencimento, recebido: recebidoDaParcela(p.recebimentos) }, hoje) }))
    .filter((x) => x.s.estado === "vencida");
  if (vencidas.length > 0) {
    const total = vencidas.reduce((soma, x) => soma.plus(x.s.saldo), new Decimal(0));
    const maior = Math.max(...vencidas.map((x) => x.s.diasAtraso));
    lista.push({
      tipo: "financeiro",
      texto: `${vencidas.length} ${vencidas.length === 1 ? "parcela vencida" : "parcelas vencidas"} — ${formatarMoeda(total)} (a mais antiga há ${dias(maior)})`,
    });
  }
  if (c.estado === "suspenso_inadimplencia") lista.push({ tipo: "financeiro", texto: "Contrato suspenso por inadimplência" });

  // Onboarding entregue com itens faltando (RN-44: a entrega é registrada mesmo assim).
  const o = c.onboarding;
  if (o) {
    if (!o.contrato_assinado_em) lista.push({ tipo: "contrato", texto: "Contrato não assinado" });
    if (!o.fotos_em) lista.push({ tipo: "documentos", texto: "Fotos iniciais não enviadas" });
    if (!o.anamnese_em) lista.push({ tipo: "documentos", texto: "Anamnese e avaliação física inicial não registradas" });
    if (!o.cadastro_mfit_em) lista.push({ tipo: "documentos", texto: "Cadastro no MFIT não registrado" });
  }

  // Treino: troca atrasada (RN-51) e material da troca a partir da Semana 7 (RN-50, RN-53).
  if (fase.estado === "atrasada") lista.push({ tipo: "treino", texto: fase.diasAtraso === 0 ? "Troca vence hoje" : `Troca atrasada há ${dias(fase.diasAtraso)}` });
  if (fase.semana7Atingida && !fase.ultima) {
    const item = (chave: string) => fase.itens.find((i) => i.item === chave);
    if (!item("fotos")?.data) lista.push({ tipo: "documentos", texto: `Fotos da troca da fase ${fase.numero} não recebidas` });
    if (!item("anamnese")?.data) lista.push({ tipo: "documentos", texto: `Anamnese da troca da fase ${fase.numero} não recebida` });
  }

  // Contrato: vigência encerrada sem registro (RN-33, RN-34) e pausa com retorno vencido (RN-84).
  if (fase.vigenciaEncerrada) lista.push({ tipo: "contrato", texto: "Vigência encerrada: renovar ou encerrar o contrato" });
  if (c.pausa && c.pausa.previsao_retorno < hoje) {
    lista.push({ tipo: "contrato", texto: `Retorno da pausa médica previsto para ${formatarDiaCalendario(c.pausa.previsao_retorno)} (há ${dias(diasCorridosEntre(c.pausa.previsao_retorno, hoje))})` });
  }
  return lista;
}
