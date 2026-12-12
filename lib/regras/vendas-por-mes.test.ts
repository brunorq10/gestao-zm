import { describe, expect, it } from "vitest";
import { recebidoDaVenda, vendasPorMes, type VendaPorMes } from "./vendas-por-mes";

const dia = (s: string) => new Date(`${s}T00:00:00Z`);
const venda = (p: Partial<VendaPorMes>): VendaPorMes => ({ fechamento: dia("2026-03-10"), vendido: "1200.00", recebimentos: [], parcelas: [], ...p });

describe("recebido da venda (auditoria de 04/12/2026)", () => {
  it("soma principal e multa/juros; estornos subtraem", () => {
    const r = recebidoDaVenda([
      { data: dia("2026-03-10"), tipo: "baixa", valor: "400.00", encargos: "0" },
      { data: dia("2026-04-15"), tipo: "baixa", valor: "400.00", encargos: "12.30" },
      { data: dia("2026-04-20"), tipo: "estorno", valor: "400.00", encargos: "12.30" },
      { data: dia("2026-05-02"), tipo: "estorno_operadora", valor: "100.00", encargos: "0" },
    ]);
    expect(r.toFixed(2)).toBe("300.00");
  });
});

describe("vários anos somados (04/12/2026)", () => {
  it("uma linha por mês de cada ano; ano não escolhido no meio vai para entre", () => {
    const r = vendasPorMes([2024, 2026], [
      venda({ fechamento: dia("2024-05-10"), vendido: "100.00" }),
      venda({ fechamento: dia("2025-05-10"), vendido: "200.00" }),
      venda({ fechamento: dia("2026-05-10"), vendido: "300.00" }),
    ]);
    expect(r.meses.length).toBe(24);
    expect(r.meses[4]!.ano).toBe(2024);
    expect(r.meses[4]!.vendido.toFixed(2)).toBe("100.00");
    expect(r.meses[16]!.ano).toBe(2026);
    expect(r.meses[16]!.vendido.toFixed(2)).toBe("300.00");
    expect(r.entre.vendido.toFixed(2)).toBe("200.00");
    expect(r.total.vendido.toFixed(2)).toBe("600.00");
  });
});

describe("vendasPorMes", () => {
  const vendas = [
    venda({
      fechamento: dia("2026-11-20"),
      vendido: "1200.00",
      recebimentos: [{ data: dia("2026-11-20"), tipo: "baixa", valor: "400.00", encargos: "0" }],
      parcelas: [
        { vencimento: dia("2026-11-20"), saldo: "0" },
        { vencimento: dia("2026-12-20"), saldo: "400.00" },
        { vencimento: dia("2027-01-20"), saldo: "400.00" },
      ],
    }),
    venda({
      fechamento: dia("2026-03-10"),
      vendido: "600.00",
      recebimentos: [{ data: dia("2026-04-12"), tipo: "baixa", valor: "600.00", encargos: "9.00" }],
      parcelas: [{ vencimento: dia("2026-04-10"), saldo: "0" }],
    }),
  ];
  const r = vendasPorMes([2026], vendas);

  it("vendido e quantidade pelo fechamento", () => {
    expect(r.meses[10]!.quantidade).toBe(1);
    expect(r.meses[10]!.vendido.toFixed(2)).toBe("1200.00");
    expect(r.meses[2]!.vendido.toFixed(2)).toBe("600.00");
  });
  it("recebido pela data do pagamento, com encargos", () => {
    expect(r.meses[3]!.recebido.toFixed(2)).toBe("609.00");
    expect(r.meses[10]!.recebido.toFixed(2)).toBe("400.00");
  });
  it("a receber pelo vencimento; o que passa do ano vai para depois", () => {
    expect(r.meses[11]!.aReceber.toFixed(2)).toBe("400.00");
    expect(r.depois.aReceber.toFixed(2)).toBe("400.00");
  });
  it("total inclui antes e depois: bate com a soma das vendas", () => {
    expect(r.total.quantidade).toBe(2);
    expect(r.total.vendido.toFixed(2)).toBe("1800.00");
    expect(r.total.recebido.toFixed(2)).toBe("1009.00");
    expect(r.total.aReceber.toFixed(2)).toBe("800.00");
  });
  it("pagamento registrado antes do ano vai para antes", () => {
    const x = vendasPorMes([2026], [venda({ fechamento: dia("2026-01-02"), recebimentos: [{ data: dia("2025-12-30"), tipo: "baixa", valor: "100.00", encargos: "0" }] })]);
    expect(x.antes.recebido.toFixed(2)).toBe("100.00");
    expect(x.total.recebido.toFixed(2)).toBe("100.00");
  });
});
