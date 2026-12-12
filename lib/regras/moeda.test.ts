import { describe, expect, it } from "vitest";
import { lerValorMonetario, valorParaCampo } from "./moeda";

describe("lerValorMonetario", () => {
  it.each([
    ["4800", "4800.00"],
    ["4.800", "4800.00"],
    ["4.800,00", "4800.00"],
    ["4800,5", "4800.50"],
    ["4800,05", "4800.05"],
    ["R$ 4.800,00", "4800.00"],
    ["r$4.800,00", "4800.00"],
    ["  3.200,00  ", "3200.00"],
    ["0", "0.00"],
    ["0,01", "0.01"],
    ["1.234.567,89", "1234567.89"],
    ["99.999.999,99", "99999999.99"],
  ])("lê %j como %s", (texto, esperado) => {
    expect(lerValorMonetario(texto)).toBe(esperado);
  });

  it.each([
    [""],
    ["   "],
    ["abc"],
    ["-100"],
    ["4800,001"], // mais de duas casas
    ["4800.00"], // ponto como decimal é ambíguo no padrão brasileiro
    ["48.00"], // milhar fora de posição
    ["4.80,00"],
    ["4,800.00"],
    ["1e5"],
    ["100.000.000,00"], // não cabe em Decimal(10,2)
  ])("recusa %j", (texto) => {
    expect(lerValorMonetario(texto)).toBeNull();
  });

  it("não sofre com ponto flutuante: 0,10 + 0,20 digitados viram texto exato", () => {
    expect(lerValorMonetario("0,10")).toBe("0.10");
    expect(lerValorMonetario("0,20")).toBe("0.20");
  });
});

describe("valorParaCampo", () => {
  it.each([
    ["4800", "4.800,00"],
    ["4800.5", "4.800,50"],
    ["0", "0,00"],
    ["1234567.89", "1.234.567,89"],
    ["999", "999,00"],
  ])("mostra %s como %s", (valor, esperado) => {
    expect(valorParaCampo(valor)).toBe(esperado);
  });

  it("ida e volta preserva o valor", () => {
    for (const v of ["4800.00", "2700.00", "0.01", "99999999.99"]) {
      expect(lerValorMonetario(valorParaCampo(v))).toBe(v);
    }
  });
});
