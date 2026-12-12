import { describe, expect, it } from "vitest";
import { lerDiaCalendario } from "./dia-calendario";
import { indicadoresVendas, variacao, type VendaIndicador } from "./indicadores-vendas";

const d = (t: string) => lerDiaCalendario(t)!;
const venda = (v: Partial<VendaIndicador>): VendaIndicador => ({
  fechamento: d("2026-03-10"),
  vendido: "3200.00",
  padrao: "3200.00",
  plano: "Premium 12 meses",
  renovacao: false,
  uf: "ES",
  partes: [{ forma: "Pix à vista", valor: "3200.00", parcelas: 1 }],
  ...v,
});

describe("indicadores de vendas", () => {
  const vendas = [
    venda({}),
    venda({ vendido: "3000.00", fechamento: d("2026-03-20"), partes: [{ forma: "Boleto", valor: "3600.00", parcelas: 12 }] }),
    venda({ plano: "Premium + Dieta 6 meses", vendido: "2700.00", padrao: "2700.00", uf: "SP", fechamento: d("2026-05-02"), renovacao: true, partes: [{ forma: "Pix à vista", valor: "700.00", parcelas: 1 }, { forma: "Boleto", valor: "2000.00", parcelas: 4 }] }),
  ];
  const i = indicadoresVendas(vendas, [
    { forma: "Boleto", bruto: "300.00", liquido: "297.00", estorno: false },
    { forma: "Pix à vista", bruto: "3200.00", liquido: "3200.00", estorno: false },
  ]);

  it("quantidade, vendido e ticket médio", () => {
    expect(i.quantidade).toBe(3);
    expect(i.vendido.toFixed(2)).toBe("8900.00");
    expect(i.ticket.toFixed(2)).toBe("2966.67");
  });
  it("pago pela aluna e acréscimo sobre o vendido (RN-25)", () => {
    expect(i.pagoAluna.toFixed(2)).toBe("9500.00");
    expect(i.acrescimo.toFixed(2)).toBe("600.00");
  });
  it("desconto: só vendas abaixo do padrão do plano", () => {
    expect(i.desconto.toFixed(2)).toBe("200.00");
    expect(i.vendasComDesconto).toBe(1);
  });
  it("novas × renovações (RN-33)", () => {
    expect([i.novas, i.renovacoes]).toEqual([2, 1]);
  });
  it("por plano, ordenado pelo valor, com participação", () => {
    expect(i.porPlano.map((g) => [g.nome, g.quantidade, g.valor.toFixed(2), g.ticket.toFixed(2), g.participacao])).toEqual([
      ["Premium 12 meses", 2, "6200.00", "3100.00", 69.7],
      ["Premium + Dieta 6 meses", 1, "2700.00", "2700.00", 30.3],
    ]);
  });
  it("por forma: cada parte conta; média de parcelas e taxa média (RN-63)", () => {
    const boleto = i.porForma.find((g) => g.nome === "Boleto")!;
    expect(boleto.quantidade).toBe(2);
    expect(boleto.valor.toFixed(2)).toBe("5600.00");
    expect(boleto.mediaParcelas).toBe(8);
    expect(boleto.taxaMedia).toBe(1);
    const pix = i.porForma.find((g) => g.nome === "Pix à vista")!;
    expect(pix.taxaMedia).toBe(0);
  });
  it("forma sem líquido conferido não tem taxa", () => {
    expect(indicadoresVendas([venda({ partes: [{ forma: "Cartão", valor: "3200", parcelas: 10 }] })]).porForma[0]!.taxaMedia).toBeNull();
  });
  it("por UF e por mês", () => {
    expect(i.porUf.map((g) => [g.nome, g.quantidade])).toEqual([["ES", 2], ["SP", 1]]);
    expect(i.porMes[2]!.quantidade).toBe(2);
    expect(i.porMes[4]!.valor.toFixed(2)).toBe("2700.00");
  });
  it("sem vendas: tudo zerado, sem divisão por zero", () => {
    const vazio = indicadoresVendas([]);
    expect(vazio.ticket.toFixed(2)).toBe("0.00");
    expect(vazio.porPlano).toEqual([]);
  });
  it("variação percentual", () => {
    expect(variacao("1100", "1000")).toBe(10);
    expect(variacao(3, 4)).toBe(-25);
    expect(variacao("100", "0")).toBeNull();
  });
});
