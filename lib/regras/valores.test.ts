import { describe, expect, expectTypeOf, it } from "vitest";
import {
  diferencaPagoVendido,
  somarValorPagoAluna,
  valorLiquido,
  valorVendido,
  type ValorPagoAluna,
  type ValorVendido,
} from "./valores";

describe("somarValorPagoAluna (RN-25)", () => {
  it("soma as partes sem erro de ponto flutuante", () => {
    // 0,10 + 0,20 em number dá 0,30000000000000004.
    expect(somarValorPagoAluna([{ valor: "0.10" }, { valor: "0.20" }]).toFixed(2)).toBe("0.30");
  });

  it("entrada no Pix + restante no boleto = valor vendido", () => {
    const pago = somarValorPagoAluna([{ valor: "500.00" }, { valor: "2700.00" }]);
    expect(pago.toFixed(2)).toBe("3200.00");
    expect(diferencaPagoVendido(pago, valorVendido("3200.00")).toFixed(2)).toBe("0.00");
  });

  it("exemplo da RN-25: vendido 3.200, pago 12 × 320 = 3.840", () => {
    const pago = somarValorPagoAluna([{ valor: "3840.00" }]);
    expect(diferencaPagoVendido(pago, valorVendido("3200.00")).toFixed(2)).toBe("640.00");
  });

  it("sem partes, soma zero", () => {
    expect(somarValorPagoAluna([]).toFixed(2)).toBe("0.00");
  });
});

describe("tipos distintos (CLAUDE.md: o TypeScript impede a troca)", () => {
  it("valor vendido não é aceito onde se espera valor pago, nem líquido onde se espera vendido", () => {
    expectTypeOf(valorVendido("1")).not.toEqualTypeOf<ValorPagoAluna>();
    expectTypeOf(valorLiquido("1")).not.toEqualTypeOf<ValorVendido>();
    // @ts-expect-error — trocar a ordem dos argumentos não compila
    diferencaPagoVendido(valorVendido("1"), somarValorPagoAluna([]));
  });
});
