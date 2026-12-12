// Tempo de contrato (RN-28: a vigência conta do 1º treino). Função pura.
import { diasCorridosEntre } from "./dias-uteis";
import { fimDaVigencia, somarDias, somarMeses } from "./fases";

/** Janelas de "próximas do vencimento", em dias até o fim da vigência (decisão de 29/09/2026). */
export type JanelaVencimento = "encerrada" | "ate_30" | "ate_60" | "ate_90";

export type SituacaoVigencia = {
  fim: Date;
  /** Mês do contrato em curso (1 = primeiro mês); limitado à duração. */
  mesAtual: number;
  duracaoMeses: number;
  /** Percentual da vigência já decorrido (0 a 100). */
  percentual: number;
  /** Dias até o fim da vigência (0 ou menos = encerrada). */
  diasRestantes: number;
  janela: JanelaVencimento | null;
};

export function situacaoVigencia(primeiroTreino: Date, duracaoMeses: number, hoje: Date, diasPausados = 0): SituacaoVigencia {
  // RN-84: dias de pausa não contam como tempo de contrato e empurram o fim.
  const fim = fimDaVigencia(primeiroTreino, duracaoMeses, diasPausados);
  const total = diasCorridosEntre(primeiroTreino, fim) - diasPausados;
  const efetivo = somarDias(hoje, -diasPausados);
  const decorridos = Math.max(0, diasCorridosEntre(primeiroTreino, efetivo));
  // Mesma leitura das Trocas de treino: no dia do fim a vigência já está encerrada.
  const diasRestantes = diasCorridosEntre(hoje, fim);

  let mesAtual = 1;
  while (mesAtual < duracaoMeses && somarMeses(primeiroTreino, mesAtual) <= efetivo) mesAtual++;

  const janela: JanelaVencimento | null =
    diasRestantes <= 0 ? "encerrada" : diasRestantes <= 30 ? "ate_30" : diasRestantes <= 60 ? "ate_60" : diasRestantes <= 90 ? "ate_90" : null;
  return {
    fim,
    mesAtual,
    duracaoMeses,
    percentual: Math.min(100, Math.round((decorridos / total) * 1000) / 10),
    diasRestantes,
    janela,
  };
}
