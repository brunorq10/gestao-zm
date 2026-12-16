import { describe, expect, it } from "vitest";
import { lerDiaCalendario } from "./dia-calendario";
import { encargosSugeridos, faixaAtraso, gerarParcelas, situacaoParcela, totalDasParcelas, valorParaEdicao } from "./parcelas";

const d = (t: string) => lerDiaCalendario(t)!;
const t = (x: Date) => x.toISOString().slice(0, 10);

describe("geração das parcelas (RN-60 a RN-62)", () => {
  it("quitação na origem: entrada única pelo total, mesmo no cartão parcelado", () => {
    const p = gerarParcelas({ valor: "3200.00", quantidade: 10, primeiroVencimento: d("2026-10-05"), quitacaoNaOrigem: true });
    expect(p).toHaveLength(1);
    expect(p[0]!.valor.toFixed(2)).toBe("3200.00");
    expect(t(p[0]!.vencimento)).toBe("2026-10-05");
  });
  it("recebível mensal: uma parcela por mês, no mesmo dia", () => {
    const p = gerarParcelas({ valor: "2700.00", quantidade: 3, primeiroVencimento: d("2026-10-10"), quitacaoNaOrigem: false });
    expect(p.map((x) => [x.numero, x.total, t(x.vencimento), x.valor.toFixed(2)])).toEqual([
      [1, 3, "2026-10-10", "900.00"],
      [2, 3, "2026-11-10", "900.00"],
      [3, 3, "2026-12-10", "900.00"],
    ]);
  });
  it("centavos que sobram vão para a última parcela; a soma bate com o total", () => {
    const p = gerarParcelas({ valor: "1000.00", quantidade: 3, primeiroVencimento: d("2026-10-10"), quitacaoNaOrigem: false });
    expect(p.map((x) => x.valor.toFixed(2))).toEqual(["333.33", "333.33", "333.34"]);
    const p2 = gerarParcelas({ valor: "3840.00", quantidade: 12, primeiroVencimento: d("2026-10-10"), quitacaoNaOrigem: false });
    expect(p2.reduce((s, x) => s.plus(x.valor), p2[0]!.valor.minus(p2[0]!.valor)).toFixed(2)).toBe("3840.00");
  });
  it("dia 31: cai no último dia dos meses curtos, sem perder o dia nos seguintes", () => {
    const p = gerarParcelas({ valor: "400.00", quantidade: 4, primeiroVencimento: d("2027-01-31"), quitacaoNaOrigem: false });
    expect(p.map((x) => t(x.vencimento))).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  });
  it("uma parcela só: à vista", () => {
    expect(gerarParcelas({ valor: "500.00", quantidade: 1, primeiroVencimento: d("2026-10-10"), quitacaoNaOrigem: false })).toHaveLength(1);
  });
});

describe("situação da parcela (RN-66 a RN-70)", () => {
  const hoje = d("2026-10-20");
  it("paga quando o recebido cobre o valor", () => {
    const s = situacaoParcela({ valor: "900.00", vencimento: d("2026-10-10"), recebido: "900.00" }, hoje);
    expect(s.estado).toBe("paga");
    expect(s.saldo.toFixed(2)).toBe("0.00");
  });
  it("baixa parcial deixa saldo", () => {
    const s = situacaoParcela({ valor: "900.00", vencimento: d("2026-11-10"), recebido: "300.00" }, hoje);
    expect(s.estado).toBe("a_vencer");
    expect(s.parcial).toBe(true);
    expect(s.saldo.toFixed(2)).toBe("600.00");
  });
  it("vencendo: vence hoje ou nos próximos 7 dias", () => {
    expect(situacaoParcela({ valor: "900", vencimento: d("2026-10-20"), recebido: 0 }, hoje).estado).toBe("vencendo");
    expect(situacaoParcela({ valor: "900", vencimento: d("2026-10-27"), recebido: 0 }, hoje).estado).toBe("vencendo");
    expect(situacaoParcela({ valor: "900", vencimento: d("2026-10-28"), recebido: 0 }, hoje).estado).toBe("a_vencer");
  });
  it("vencida conta os dias desde o vencimento", () => {
    const s = situacaoParcela({ valor: "900", vencimento: d("2026-10-10"), recebido: 0 }, hoje);
    expect(s.estado).toBe("vencida");
    expect(s.diasAtraso).toBe(10);
    expect(s.faixa).toBe("em_atraso");
  });
  it("faixas: 1-10 em atraso, acima de 10 suspensão, acima de 45 judicial", () => {
    expect(faixaAtraso(0)).toBeNull();
    expect(faixaAtraso(1)).toBe("em_atraso");
    expect(faixaAtraso(10)).toBe("em_atraso");
    expect(faixaAtraso(11)).toBe("suspensao");
    expect(faixaAtraso(45)).toBe("suspensao");
    expect(faixaAtraso(46)).toBe("judicial");
  });
});

describe("encargos sugeridos (RN-67)", () => {
  it("2% de multa + 1% ao mês pro rata die sobre o saldo", () => {
    const e = encargosSugeridos("900.00", 15);
    expect(e.multa.toFixed(2)).toBe("18.00");
    expect(e.juros.toFixed(2)).toBe("4.50"); // 900 × 1% × 15/30
    expect(e.total.toFixed(2)).toBe("22.50");
  });
  it("arredonda para centavos", () => {
    const e = encargosSugeridos("333.33", 7);
    expect(e.multa.toFixed(2)).toBe("6.67");
    expect(e.juros.toFixed(2)).toBe("0.78"); // 333,33 × 0,01 × 7/30 = 0,7777
  });
  it("sem atraso, sem encargos", () => {
    expect(encargosSugeridos("900", 0).total.toFixed(2)).toBe("0.00");
  });
});

describe("valor da parcela ou total, na venda (16/12/2026)", () => {
  it("12 × 280,00 = 3.360,00, e as parcelas geradas saem de 280,00", () => {
    const total = totalDasParcelas("280.00", 12);
    expect(total).toBe("3360.00");
    const g = gerarParcelas({ valor: total, quantidade: 12, primeiroVencimento: new Date("2026-12-03T00:00:00Z"), quitacaoNaOrigem: false });
    expect(new Set(g.map((x) => x.valor.toFixed(2)))).toEqual(new Set(["280.00"]));
  });
  it("edição: mostra a parcela se divide exato; senão o total, sem mudar centavos", () => {
    expect(valorParaEdicao("3360.00", 12)).toEqual({ valor: "280.00", valor_informado: "parcela" });
    expect(valorParaEdicao("280.00", 12)).toEqual({ valor: "280.00", valor_informado: "total" });
    expect(valorParaEdicao("1000.00", 1)).toEqual({ valor: "1000.00", valor_informado: "total" });
  });
});
