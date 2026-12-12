import { describe, expect, it } from "vitest";
import { lerDiaCalendario } from "./dia-calendario";
import { desvioDaPrevisao, fimDaVigencia, previsaoOriginal, saldoAvaliacoes, situacaoFase, somarMeses, trocasProjetadas, type DadosFase } from "./fases";

const d = (t: string) => lerDiaCalendario(t)!;
const t = (x: Date) => x.toISOString().slice(0, 10);

// Fase 1 de um plano de 12 meses iniciado em 01/10/2026 (vigência até 01/10/2027).
function fase(extra: Partial<Record<keyof DadosFase, string | number | null>> = {}): DadosFase {
  const data = (k: keyof DadosFase, padrao: string | null) => {
    const v = k in extra ? extra[k] : padrao;
    return v ? d(String(v)) : null;
  };
  return {
    inicio: data("inicio", "2026-10-01")!,
    intervaloSemanas: (extra.intervaloSemanas as number) ?? 8,
    fimVigencia: data("fimVigencia", "2027-10-01")!,
    fotos: data("fotos", null),
    anamnese: data("anamnese", null),
    montagem: data("montagem", null),
    entrega: data("entrega", null),
  };
}

describe("vigência (RN-28)", () => {
  it("termina no 1º treino + duração do plano", () => {
    expect(t(fimDaVigencia(d("2026-09-29"), 12))).toBe("2027-09-29");
    expect(t(fimDaVigencia(d("2026-09-29"), 6))).toBe("2027-03-29");
  });
  it("dia inexistente cai no último dia do mês", () => {
    expect(t(somarMeses(d("2027-08-31"), 6))).toBe("2028-02-29");
    expect(t(somarMeses(d("2026-01-31"), 1))).toBe("2026-02-28");
  });
});

describe("previsão original (seção 18, RN-04)", () => {
  it("plano de 12 meses: 7 fases, a última curta, terminando com a vigência", () => {
    const p = previsaoOriginal(d("2026-10-01"), 12, 8);
    expect(p).toHaveLength(7);
    expect(p.map((f) => t(f.inicio))).toEqual(["2026-10-01", "2026-11-26", "2027-01-21", "2027-03-18", "2027-05-13", "2027-07-08", "2027-09-02"]);
    expect(t(p[0]!.fim)).toBe("2026-11-26");
    expect(t(p[6]!.fim)).toBe("2027-10-01"); // 29 dias: termina com a vigência
  });
  it("plano de 6 meses: 4 fases", () => {
    const p = previsaoOriginal(d("2026-10-01"), 6, 8);
    expect(p).toHaveLength(4);
    expect(t(p[3]!.inicio)).toBe("2027-03-18");
    expect(t(p[3]!.fim)).toBe("2027-04-01");
  });
});

describe("situação da fase (RN-48, RN-50, RN-51)", () => {
  it("semanas 1 a 6: em andamento", () => {
    const s = situacaoFase(fase(), d("2026-11-11")); // dia 41
    expect(s.estado).toBe("em_andamento");
    expect(s.dia).toBe(41);
    expect(t(s.inicioSemana7)).toBe("2026-11-12");
    expect(t(s.fimPrevisto)).toBe("2026-11-26");
  });
  it("dia 42: Semana 7, sem ninguém avisar", () => {
    expect(situacaoFase(fase(), d("2026-11-12")).estado).toBe("semana_7");
  });
  it("dia 56 sem entrega: Atrasada, venceu hoje; depois conta os dias", () => {
    const hoje = situacaoFase(fase(), d("2026-11-26"));
    expect(hoje.estado).toBe("atrasada");
    expect(hoje.diasAtraso).toBe(0);
    expect(situacaoFase(fase(), d("2026-12-01")).diasAtraso).toBe(5);
  });
  it("fotos + anamnese: Material recebido (RN-53); só um deles não basta", () => {
    expect(situacaoFase(fase({ fotos: "2026-11-13" }), d("2026-11-14")).estado).toBe("semana_7");
    const s = situacaoFase(fase({ fotos: "2026-11-13", anamnese: "2026-11-14" }), d("2026-11-14"));
    expect(s.estado).toBe("material_recebido");
    expect(s.materialRecebido).toBe(true);
  });
  it("montagem iniciada: Em montagem", () => {
    expect(situacaoFase(fase({ fotos: "2026-11-13", anamnese: "2026-11-14", montagem: "2026-11-15" }), d("2026-11-16")).estado).toBe("em_montagem");
  });
  it("atraso prevalece sobre material recebido e montagem (RN-51)", () => {
    const s = situacaoFase(fase({ fotos: "2026-11-13", anamnese: "2026-11-14", montagem: "2026-11-15" }), d("2026-11-28"));
    expect(s.estado).toBe("atrasada");
    expect(s.diasAtraso).toBe(2);
  });
  it("entregue: registra o atraso da entrega, sem contar mais", () => {
    const noPrazo = situacaoFase(fase({ entrega: "2026-11-20" }), d("2027-01-01"));
    expect(noPrazo.estado).toBe("entregue");
    expect(noPrazo.diasAtraso).toBe(0);
    expect(situacaoFase(fase({ entrega: "2026-11-30" }), d("2027-01-01")).diasAtraso).toBe(4);
  });
  it("intervalo diferente: Semana 7 sempre nas duas últimas semanas", () => {
    const s = situacaoFase(fase({ intervaloSemanas: 6 }), d("2026-10-29")); // dia 28 de 42
    expect(s.estado).toBe("semana_7");
    expect(t(s.fimPrevisto)).toBe("2026-11-12");
  });
});

describe("última fase e fases restantes (RN-04, RN-32)", () => {
  it("fase 1 de 12 meses: faltam 6", () => {
    expect(situacaoFase(fase(), d("2026-10-02")).fasesRestantes).toBe(6);
  });
  it("fase cuja troca cairia no fim da vigência: última, alerta de renovação sem Semana 7/Atrasada", () => {
    const s = situacaoFase(fase({ inicio: "2027-09-02" }), d("2027-09-30"));
    expect(s.ultima).toBe(true);
    expect(s.estado).toBe("ultima");
    expect(s.fasesRestantes).toBe(0);
    expect(s.vigenciaEncerrada).toBe(false);
    expect(situacaoFase(fase({ inicio: "2027-09-02" }), d("2027-10-01")).vigenciaEncerrada).toBe(true);
  });
  it("atraso da aluna empurra: sobra só uma fase curta depois", () => {
    // Fase 6 começou em 20/07/2027 (atrasos anteriores): troca prevista em 14/09, antes do fim.
    const s = situacaoFase(fase({ inicio: "2027-07-20" }), d("2027-07-21"));
    expect(s.ultima).toBe(false);
    expect(s.fasesRestantes).toBe(1);
  });
});

describe("fases que ainda cabem com a troca atrasada (correção de 10/12/2026)", () => {
  it("conta a partir de hoje, não da troca que já passou", () => {
    // Semestral: fase 1 de 21/09/2026, vigência até 21/03/2027, troca prevista em 16/11.
    const base = { inicio: "2026-09-21", fimVigencia: "2027-03-21" };
    expect(situacaoFase(fase(base), d("2026-11-10")).fasesRestantes).toBe(3); // no prazo: fases 2, 3, 4
    const atrasada = situacaoFase(fase(base), d("2026-12-10")); // 24 dias de atraso
    expect(atrasada.estado).toBe("atrasada");
    expect(atrasada.fasesRestantes).toBe(2); // 10/12 e 04/02; a 4ª cairia depois de 21/03
  });
  it("prorrogação manual estende o fim e a fase volta a caber (10/12/2026)", () => {
    const fim = fimDaVigencia(d("2026-09-21"), 6, 0 + 15); // 15 dias prorrogados → 05/04/2027
    expect(t(fim)).toBe("2027-04-05");
    const s = situacaoFase(fase({ inicio: "2026-09-21", fimVigencia: t(fim) }), d("2026-12-10"));
    expect(s.fasesRestantes).toBe(3); // 10/12, 04/02 e 01/04
  });
});

describe("pontualidade (seção 18)", () => {
  it("diferença entre a prevista recalculada e a original", () => {
    expect(desvioDaPrevisao(d("2027-01-25"), d("2027-01-21"))).toBe(4);
    expect(desvioDaPrevisao(d("2027-01-21"), d("2027-01-21"))).toBe(0);
  });
});

describe("saldo de avaliações posturais (RN-52)", () => {
  it("a do onboarding conta como a 1ª", () => {
    expect(saldoAvaliacoes(2, true, 0)).toBe(1);
    expect(saldoAvaliacoes(2, false, 0)).toBe(2);
    expect(saldoAvaliacoes(1, true, 1)).toBe(-1);
  });
  it("plano sem avaliação: fotos do onboarding não descontam", () => {
    expect(saldoAvaliacoes(0, true, 0)).toBe(0);
  });
});

describe("pausa médica (RN-84)", () => {
  it("dias pausados empurram o fim da vigência", () => {
    expect(fimDaVigencia(d("2026-10-01"), 12, 20).toISOString().slice(0, 10)).toBe("2027-10-21");
  });
  it("dias pausados na fase empurram a próxima troca e não contam como dias da fase", () => {
    const s = situacaoFase({ ...fase(), diasPausados: 20 }, d("2026-11-26")); // dia 56 corrido, 36 útil
    expect(t(s.fimPrevisto)).toBe("2026-12-16");
    expect(s.dia).toBe(36);
    expect(s.estado).toBe("em_andamento");
  });
});

describe("trocas projetadas para o calendário (RN-04, RN-47)", () => {
  const fim = d("2027-10-01");
  it("plano de 12 meses em dia: da próxima troca até a última fase", () => {
    const l = trocasProjetadas(d("2026-11-26"), 8, fim, d("2026-10-10")).map(t);
    expect(l).toEqual(previsaoOriginal(d("2026-10-01"), 12, 8).slice(1).map((f) => t(f.inicio)));
    expect(l).toHaveLength(6);
    expect(l.at(-1)).toBe("2027-09-02");
  });
  it("troca atrasada: as seguintes contam de hoje", () => {
    const l = trocasProjetadas(d("2026-11-26"), 8, fim, d("2026-12-10")).map(t);
    expect(l.slice(0, 2)).toEqual(["2026-11-26", "2027-02-04"]);
  });
  it("última fase: nada a projetar", () => {
    expect(trocasProjetadas(d("2027-10-01"), 8, fim, d("2027-09-01"))).toEqual([]);
    expect(trocasProjetadas(d("2027-11-04"), 8, fim, d("2027-09-20"))).toEqual([]);
  });
  it("não projeta troca no dia do fim da vigência", () => {
    expect(trocasProjetadas(d("2027-08-06"), 8, fim, d("2027-07-01")).map(t)).toEqual(["2027-08-06"]);
  });
});
