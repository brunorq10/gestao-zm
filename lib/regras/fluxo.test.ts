import { describe, expect, it } from "vitest";
import { lerDiaCalendario } from "./dia-calendario";
import { fluxoAnual, type EntradaFluxo } from "./fluxo";

const d = (t: string) => lerDiaCalendario(t)!;
const base = (extra: Partial<EntradaFluxo>): EntradaFluxo => ({ ano: 2026, hoje: d("2026-09-29"), vendas: [], recebimentos: [], parcelas: [], ...extra });

describe("fluxo de caixa anual", () => {
  it("vendido pela data de fechamento, só do ano escolhido", () => {
    const f = fluxoAnual(base({ vendas: [{ fechamento: d("2026-03-10"), valor: "3200.00" }, { fechamento: d("2025-12-31"), valor: "999.00" }] }));
    expect(f.meses[2]!.vendido.toFixed(2)).toBe("3200.00");
    expect(f.total.vendido.toFixed(2)).toBe("3200.00");
  });

  it("recebido, líquido e taxas pela data do pagamento", () => {
    const f = fluxoAnual(
      base({ recebimentos: [{ data: d("2026-04-05"), tipo: "baixa", valor: "500.00", encargos: "10.00", liquido: "505.00" }] }),
    );
    const abril = f.meses[3]!;
    expect(abril.recebidoBruto.toFixed(2)).toBe("510.00");
    expect(abril.liquido.toFixed(2)).toBe("505.00");
    expect(abril.taxas.toFixed(2)).toBe("5.00");
    expect(abril.aConferir.toFixed(2)).toBe("0.00");
  });

  it("entrada sem líquido conferido fica em 'a conferir', sem inventar taxa", () => {
    const f = fluxoAnual(base({ recebimentos: [{ data: d("2026-05-01"), tipo: "baixa", valor: "1200.00", encargos: "0", liquido: null }] }));
    expect(f.meses[4]!.aConferir.toFixed(2)).toBe("1200.00");
    expect(f.meses[4]!.liquido.toFixed(2)).toBe("0.00");
    expect(f.meses[4]!.taxas.toFixed(2)).toBe("0.00");
  });

  it("estornos saem do caixa no mês em que acontecem (RN-71, RN-72)", () => {
    const f = fluxoAnual(
      base({
        recebimentos: [
          { data: d("2026-06-10"), tipo: "baixa", valor: "300.00", encargos: "0", liquido: "300.00" },
          { data: d("2026-07-02"), tipo: "estorno", valor: "300.00", encargos: "0", liquido: "300.00" },
          { data: d("2026-07-15"), tipo: "estorno_operadora", valor: "1200.00", encargos: "0", liquido: "1140.00" },
        ],
      }),
    );
    expect(f.meses[5]!.liquido.toFixed(2)).toBe("300.00");
    expect(f.meses[6]!.liquido.toFixed(2)).toBe("-1440.00");
    expect(f.meses[6]!.taxas.toFixed(2)).toBe("-60.00"); // a taxa da operadora volta junto
    expect(f.total.liquido.toFixed(2)).toBe("-1140.00");
  });

  it("parcelas: esperado no mês; saldo separado entre a receber e vencido (hoje = 29/09)", () => {
    const f = fluxoAnual(
      base({
        parcelas: [
          { vencimento: d("2026-09-10"), valor: "500.00", saldo: "200.00" },
          { vencimento: d("2026-09-29"), valor: "500.00", saldo: "500.00" },
          { vencimento: d("2026-10-10"), valor: "500.00", saldo: "0.00" },
        ],
      }),
    );
    const setembro = f.meses[8]!;
    expect(setembro.esperado.toFixed(2)).toBe("1000.00");
    expect(setembro.vencido.toFixed(2)).toBe("200.00");
    expect(setembro.aReceber.toFixed(2)).toBe("500.00"); // vence hoje: ainda a receber
    expect(f.meses[9]!.aReceber.toFixed(2)).toBe("0.00");
    expect(f.total.esperado.toFixed(2)).toBe("1500.00");
  });

  it("ano sem movimento: doze meses zerados", () => {
    const f = fluxoAnual(base({ ano: 2030 }));
    expect(f.meses).toHaveLength(12);
    expect(f.total.recebidoBruto.toFixed(2)).toBe("0.00");
  });
});
