import { describe, expect, it } from "vitest";
import { lerDiaCalendario } from "./dia-calendario";
import { antecedenciaSemana7, desvioDaPrevisao, fasesDoPlano, fimDaVigencia, limiteDeFases, previsaoOriginal, saldoAvaliacoes, situacaoFase, somarMeses, trocasProjetadas, type DadosFase } from "./fases";

const d = (t: string) => lerDiaCalendario(t)!;
const t = (x: Date) => x.toISOString().slice(0, 10);

// Fase 1 de um plano de 12 meses iniciado em 01/10/2026 (360 dias: vigência até 26/09/2027).
function fase(extra: Partial<Record<keyof DadosFase, string | number | null>> = {}): DadosFase {
  const data = (k: keyof DadosFase, padrao: string | null) => {
    const v = k in extra ? extra[k] : padrao;
    return v ? d(String(v)) : null;
  };
  return {
    numero: (extra.numero as number) ?? 1,
    limiteFases: (extra.limiteFases as number) ?? 6,
    inicio: data("inicio", "2026-10-01")!,
    intervaloSemanas: (extra.intervaloSemanas as number) ?? 8,
    fimVigencia: data("fimVigencia", "2027-09-26")!,
    fotos: data("fotos", null),
    anamnese: data("anamnese", null),
    montagem: data("montagem", null),
    entrega: data("entrega", null),
  };
}

describe("vigência em dias (RN-28, decisão de 16/12/2026)", () => {
  it("30 dias por mês de plano, a partir do 1º treino", () => {
    expect(t(fimDaVigencia(d("2026-10-01"), 4))).toBe("2027-01-29"); // 120 dias
    expect(t(fimDaVigencia(d("2026-10-01"), 12))).toBe("2027-09-26"); // 360 dias
  });
  it("somarMeses (vencimento das parcelas): dia inexistente cai no último dia do mês", () => {
    expect(t(somarMeses(d("2027-08-31"), 6))).toBe("2028-02-29");
    expect(t(somarMeses(d("2026-01-31"), 1))).toBe("2026-02-28");
  });
});

describe("previsão original (seção 18, RN-04): troca a cada 60 dias", () => {
  it("plano de 120 dias: 2 fases — o 2º treino aos 60 dias, vencendo aos 120", () => {
    const p = previsaoOriginal(d("2026-10-01"), 4, 8);
    expect(p.map((x) => [x.numero, t(x.inicio), t(x.fim)])).toEqual([
      [1, "2026-10-01", "2026-11-30"],
      [2, "2026-11-30", "2027-01-29"],
    ]);
  });
  it("qualquer data de início dá o mesmo número de fases", () => {
    for (let i = 0; i < 366; i++) {
      const inicio = new Date(d("2027-12-01").getTime() + i * 86_400_000);
      for (const [meses, fases] of [[2, 1], [4, 2], [6, 3], [12, 6]] as const) {
        expect(previsaoOriginal(inicio, meses, 8)).toHaveLength(fases);
        expect(fasesDoPlano(meses, 8)).toBe(fases);
      }
    }
  });
  it("plano de 12 meses: 6 fases inteiras, a última termina com a vigência", () => {
    const p = previsaoOriginal(d("2026-10-01"), 12, 8);
    expect(p.map((x) => t(x.inicio))).toEqual(["2026-10-01", "2026-11-30", "2027-01-29", "2027-03-30", "2027-05-29", "2027-07-28"]);
    expect(t(p[5]!.fim)).toBe("2027-09-26");
  });
});

describe("situação da fase (RN-48, RN-50, RN-51)", () => {
  it("semanas 1 a 6: em andamento", () => {
    const s = situacaoFase(fase(), d("2026-11-11")); // dia 41
    expect(s.estado).toBe("em_andamento");
    expect(s.dia).toBe(41);
    expect(t(s.inicioSemana7)).toBe("2026-11-12");
    expect(t(s.fimPrevisto)).toBe("2026-11-30");
  });
  it("dia 42: Semana 7, sem ninguém avisar", () => {
    expect(situacaoFase(fase(), d("2026-11-12")).estado).toBe("semana_7");
  });
  it("dia 60 sem entrega: Atrasada, venceu hoje; depois conta os dias", () => {
    expect(situacaoFase(fase(), d("2026-11-29")).estado).toBe("semana_7"); // dia 59
    const hoje = situacaoFase(fase(), d("2026-11-30"));
    expect(hoje.estado).toBe("atrasada");
    expect(hoje.diasAtraso).toBe(0);
    expect(situacaoFase(fase(), d("2026-12-05")).diasAtraso).toBe(5);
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
    const s = situacaoFase(fase({ fotos: "2026-11-13", anamnese: "2026-11-14", montagem: "2026-11-15" }), d("2026-12-02"));
    expect(s.estado).toBe("atrasada");
    expect(s.diasAtraso).toBe(2);
  });
  it("entregue: registra o atraso da entrega, sem contar mais", () => {
    const noPrazo = situacaoFase(fase({ entrega: "2026-11-20" }), d("2027-01-01"));
    expect(noPrazo.estado).toBe("entregue");
    expect(noPrazo.diasAtraso).toBe(0);
    expect(situacaoFase(fase({ entrega: "2026-12-04" }), d("2027-01-01")).diasAtraso).toBe(4);
  });
  it("intervalo diferente: 6 semanas = 45 dias, aviso no dia 28", () => {
    const s = situacaoFase(fase({ intervaloSemanas: 6 }), d("2026-10-29")); // dia 28 de 45
    expect(s.estado).toBe("semana_7");
    expect(t(s.fimPrevisto)).toBe("2026-11-15");
    expect(antecedenciaSemana7(8)).toBe(18); // dia 42 de 60
  });
});

describe("última fase e fases restantes (RN-04, RN-32)", () => {
  it("fase 1 de 12 meses: faltam 5", () => {
    expect(situacaoFase(fase(), d("2026-10-02")).fasesRestantes).toBe(5);
  });
  it("última fase: alerta de renovação sem Semana 7/Atrasada, até o fim da vigência", () => {
    const ultima = fase({ numero: 6, inicio: "2027-07-28" });
    const s = situacaoFase(ultima, d("2027-09-25"));
    expect([s.ultima, s.estado, s.fasesRestantes, s.vigenciaEncerrada]).toEqual([true, "ultima", 0, false]);
    expect(situacaoFase(ultima, d("2027-09-26")).vigenciaEncerrada).toBe(true);
  });
  it("plano de 120 dias com a troca adiantada: a 2ª fase é a última, não abre a 3ª", () => {
    const s = situacaoFase(fase({ numero: 2, limiteFases: 2, inicio: "2026-11-25", fimVigencia: "2027-01-29" }), d("2027-01-26"));
    expect(t(s.fimPrevisto)).toBe("2027-01-24"); // antes do fim da vigência
    expect([s.ultima, s.estado, s.fasesRestantes]).toEqual([true, "ultima", 0]);
  });
  it("atraso da aluna empurra: sobra só uma fase curta depois", () => {
    const s = situacaoFase(fase({ numero: 5, inicio: "2027-06-20" }), d("2027-06-21")); // troca em 19/08
    expect(s.ultima).toBe(false);
    expect(s.fasesRestantes).toBe(1);
  });
  it("prorrogação só dá fase extra a cada 60 dias inteiros", () => {
    expect(limiteDeFases(4, 8)).toBe(2);
    expect(limiteDeFases(4, 8, 15)).toBe(2);
    expect(limiteDeFases(4, 8, 60)).toBe(3);
  });
});

describe("fases que ainda cabem com a troca atrasada (correção de 10/12/2026)", () => {
  // Semestral: fase 1 de 21/09/2026, vigência até 20/03/2027, troca prevista em 20/11.
  const base = { inicio: "2026-09-21", limiteFases: 3 };
  it("conta a partir de hoje, não da troca que já passou", () => {
    const f = fase({ ...base, fimVigencia: "2027-03-20" });
    expect(situacaoFase(f, d("2026-11-10")).fasesRestantes).toBe(2); // no prazo: fases 2 e 3
    const atrasada = situacaoFase(f, d("2027-01-20"));
    expect(atrasada.estado).toBe("atrasada");
    expect(atrasada.fasesRestantes).toBe(1); // 20/01; a seguinte cairia em 21/03
  });
  it("prorrogação manual estende o fim e a fase volta a caber (10/12/2026)", () => {
    const fim = fimDaVigencia(d("2026-09-21"), 6, 0 + 15);
    expect(t(fim)).toBe("2027-04-04");
    expect(situacaoFase(fase({ ...base, fimVigencia: t(fim) }), d("2027-01-20")).fasesRestantes).toBe(2); // 20/01 e 21/03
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
    expect(fimDaVigencia(d("2026-10-01"), 12, 20).toISOString().slice(0, 10)).toBe("2027-10-16");
  });
  it("dias pausados na fase empurram a próxima troca e não contam como dias da fase", () => {
    const s = situacaoFase({ ...fase(), diasPausados: 20 }, d("2026-11-26")); // dia 56 corrido, 36 útil
    expect(t(s.fimPrevisto)).toBe("2026-12-20");
    expect(s.dia).toBe(36);
    expect(s.estado).toBe("em_andamento");
  });
});

describe("trocas projetadas para o calendário (RN-04, RN-47)", () => {
  const fim = d("2027-09-26");
  it("plano de 12 meses em dia: da próxima troca até a última fase", () => {
    const l = trocasProjetadas(d("2026-11-30"), 8, fim, d("2026-10-10"), 5).map(t);
    expect(l).toEqual(previsaoOriginal(d("2026-10-01"), 12, 8).slice(1).map((f) => t(f.inicio)));
    expect(l).toHaveLength(5);
  });
  it("troca atrasada: as seguintes contam de hoje", () => {
    const l = trocasProjetadas(d("2026-11-30"), 8, fim, d("2026-12-10"), 5).map(t);
    expect(l.slice(0, 2)).toEqual(["2026-11-30", "2027-02-08"]);
  });
  it("última fase: nada a projetar", () => {
    expect(trocasProjetadas(fim, 8, fim, d("2027-09-01"), 1)).toEqual([]);
    expect(trocasProjetadas(d("2027-01-24"), 8, fim, d("2027-01-01"), 0)).toEqual([]);
  });
  it("não projeta troca no dia do fim da vigência", () => {
    expect(trocasProjetadas(d("2027-07-28"), 8, fim, d("2027-07-01"), 5).map(t)).toEqual(["2027-07-28"]);
  });
});
