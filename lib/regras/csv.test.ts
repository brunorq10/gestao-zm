import Decimal from "decimal.js";
import { describe, expect, it } from "vitest";
import { BOM, dinheiroCsv, documentoCsv, escapar, linhaCsv } from "./csv";

describe("escapar", () => {
  it("deixa texto simples como está", () => {
    expect(escapar("Maria Silva")).toBe("Maria Silva");
    expect(escapar("1234,56")).toBe("1234,56");
    expect(escapar(42)).toBe("42");
  });

  it("vazio para null e undefined", () => {
    expect(escapar(null)).toBe("");
    expect(escapar(undefined)).toBe("");
  });

  it("põe aspas quando há separador, aspas, quebra de linha ou espaço nas pontas", () => {
    expect(escapar("a;b")).toBe('"a;b"');
    expect(escapar('Ana "Aninha"')).toBe('"Ana ""Aninha"""');
    expect(escapar("linha 1\nlinha 2")).toBe('"linha 1\nlinha 2"');
    expect(escapar("x\r")).toBe('"x\r"');
    expect(escapar(" recuado")).toBe('" recuado"');
  });
});

describe("documentoCsv", () => {
  it("começa com BOM, separa com ponto e vírgula e termina linhas em CRLF", () => {
    const doc = documentoCsv(["Aluno", "Valor"], [["Ana", "10,00"], ["Bia; Cia", null]]);
    expect(doc.startsWith(BOM)).toBe(true);
    expect(doc).toBe(`${BOM}Aluno;Valor\r\nAna;10,00\r\n"Bia; Cia";\r\n`);
  });

  it("só o cabeçalho quando não há linhas", () => {
    expect(documentoCsv(["A", "B"], [])).toBe(`${BOM}A;B\r\n`);
  });

  it("linhaCsv junta as células escapadas", () => {
    expect(linhaCsv(["a", 'b"', undefined])).toBe('a;"b""";');
  });
});

describe("dinheiroCsv", () => {
  it.each([
    ["1234.56", "1234,56"],
    ["1234567.8", "1234567,80"],
    ["0", "0,00"],
    ["-15.5", "-15,50"],
    ["0.005", "0,01"],
  ])("formata %s como %s", (valor, esperado) => {
    expect(dinheiroCsv(valor)).toBe(esperado);
    expect(dinheiroCsv(new Decimal(valor))).toBe(esperado);
  });

  it("aceita o Decimal do Prisma (qualquer objeto com toFixed)", () => {
    expect(dinheiroCsv({ toFixed: () => "99.90" })).toBe("99,90");
  });

  it("não usa separador de milhar nem R$", () => {
    expect(dinheiroCsv("99999999.99")).toBe("99999999,99");
  });
});
