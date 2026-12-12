import { describe, expect, it } from "vitest";
import { alertasDeSaidas, competenciasDevidas, dataDoPagamento, estadoDespesa, limiteDeGeracao, saidasPorMes, vencimentoNoMes } from "./despesas";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (x: Date) => x.toISOString().slice(0, 10);
const hoje = d("2026-12-04"); // sexta-feira

describe("vencimento no mês", () => {
  it("usa o dia escolhido", () => expect(iso(vencimentoNoMes(d("2026-03-01"), 10))).toBe("2026-03-10"));
  it("dia 31 em fevereiro vira o último dia", () => {
    expect(iso(vencimentoNoMes(d("2027-02-01"), 31))).toBe("2027-02-28");
    expect(iso(vencimentoNoMes(d("2028-02-01"), 30))).toBe("2028-02-29");
  });
  it("dia 31 em abril vira 30", () => expect(iso(vencimentoNoMes(d("2026-04-01"), 31))).toBe("2026-04-30"));
});

describe("competências devidas da despesa fixa", () => {
  it("gera até o mês seguinte ao atual", () => {
    expect(iso(limiteDeGeracao(hoje))).toBe("2027-01-01");
    expect(competenciasDevidas(d("2026-10-01"), null, limiteDeGeracao(hoje)).map(iso)).toEqual(["2026-10-01", "2026-11-01", "2026-12-01", "2027-01-01"]);
  });
  it("para no mês de fim", () => {
    expect(competenciasDevidas(d("2026-10-01"), d("2026-11-01"), limiteDeGeracao(hoje)).map(iso)).toEqual(["2026-10-01", "2026-11-01"]);
  });
  it("início no futuro distante: nada a gerar ainda", () => {
    expect(competenciasDevidas(d("2027-05-01"), null, limiteDeGeracao(hoje))).toEqual([]);
  });
});

describe("situação do lançamento", () => {
  const manual = { pagamentoAutomatico: false, pagoEm: null };
  const auto = { pagamentoAutomatico: true, pagoEm: null };
  it("automático: pago no vencimento, sem ação", () => {
    expect(estadoDespesa({ ...auto, vencimento: d("2026-12-04") }, hoje)).toBe("paga");
    expect(iso(dataDoPagamento({ ...auto, vencimento: d("2026-12-01") }, hoje)!)).toBe("2026-12-01");
  });
  it("automático futuro: agendada", () => expect(estadoDespesa({ ...auto, vencimento: d("2026-12-10") }, hoje)).toBe("agendada"));
  it("manual não paga: a pagar até o vencimento (inclusive), vencida depois", () => {
    expect(estadoDespesa({ ...manual, vencimento: d("2026-12-04") }, hoje)).toBe("a_pagar");
    expect(estadoDespesa({ ...manual, vencimento: d("2026-12-03") }, hoje)).toBe("vencida");
  });
  it("manual marcada como paga: data informada", () => {
    const x = { ...manual, vencimento: d("2026-12-01"), pagoEm: d("2026-12-02") };
    expect(estadoDespesa(x, hoje)).toBe("paga");
    expect(iso(dataDoPagamento(x, hoje)!)).toBe("2026-12-02");
  });
});

describe("saídas por mês", () => {
  const r = saidasPorMes(
    2026,
    [
      { vencimento: d("2026-11-30"), pagamentoAutomatico: false, pagoEm: d("2026-12-02"), valor: "100.00" }, // paga em dezembro
      { vencimento: d("2026-12-01"), pagamentoAutomatico: true, pagoEm: null, valor: "50.50" }, // automática, já passou
      { vencimento: d("2026-12-20"), pagamentoAutomatico: true, pagoEm: null, valor: "30.00" }, // automática futura
      { vencimento: d("2026-11-10"), pagamentoAutomatico: false, pagoEm: null, valor: "20.00" }, // vencida
      { vencimento: d("2027-01-05"), pagamentoAutomatico: false, pagoEm: null, valor: "999.00" }, // outro ano
    ],
    hoje,
  );
  it("pago pela data do pagamento", () => {
    expect(r.meses[11]!.pago.toFixed(2)).toBe("150.50");
    expect(r.meses[10]!.pago.toFixed(2)).toBe("0.00");
  });
  it("a pagar pelo vencimento, inclusive vencidas", () => {
    expect(r.meses[11]!.aPagar.toFixed(2)).toBe("30.00");
    expect(r.meses[10]!.aPagar.toFixed(2)).toBe("20.00");
  });
  it("totais do ano", () => {
    expect(r.total.pago.toFixed(2)).toBe("150.50");
    expect(r.total.aPagar.toFixed(2)).toBe("50.00");
  });
});

describe("alertas do Início", () => {
  const x = (venc: string, extra: { pagamentoAutomatico?: boolean; pagoEm?: Date | null } = {}) => ({ vencimento: d(venc), pagamentoAutomatico: false, pagoEm: null, ...extra, id: venc });
  const a = alertasDeSaidas(
    [x("2026-11-28"), x("2026-12-04"), x("2026-12-06"), x("2026-12-07"), x("2026-12-13"), x("2026-12-14"), x("2026-12-05", { pagamentoAutomatico: true }), x("2026-12-05", { pagoEm: d("2026-12-01") })],
    hoje,
  );
  it("hoje inclui as vencidas", () => expect(a.hoje.map((v) => v.id)).toEqual(["2026-11-28", "2026-12-04"]));
  it("esta semana: até domingo", () => expect(a.estaSemana.map((v) => v.id)).toEqual(["2026-12-06"]));
  it("próxima semana: segunda a domingo seguintes", () => expect(a.proximaSemana.map((v) => v.id)).toEqual(["2026-12-07", "2026-12-13"]));
  it("automáticas e pagas ficam fora", () => expect([...a.hoje, ...a.estaSemana, ...a.proximaSemana].length).toBe(5));
});
