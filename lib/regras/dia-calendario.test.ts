import { describe, expect, it } from "vitest";
import { calcularIdade, diaCalendarioParaTexto, lerDiaCalendario } from "./dia-calendario";

const dia = (t: string) => lerDiaCalendario(t)!;

describe("lerDiaCalendario", () => {
  it("lê data válida como meia-noite UTC", () => {
    expect(lerDiaCalendario("1990-05-10")?.toISOString()).toBe("1990-05-10T00:00:00.000Z");
  });
  it("aceita 29/02 em ano bissexto", () => expect(lerDiaCalendario("2000-02-29")).not.toBeNull());
  it.each(["2023-02-29", "2026-02-30", "2026-13-01", "2026-04-31", "10/05/1990", "", "1990-5-10"])("recusa %j", (t) => {
    expect(lerDiaCalendario(t)).toBeNull();
  });
  it("ida e volta", () => expect(diaCalendarioParaTexto(dia("1990-05-10"))).toBe("1990-05-10"));
});

describe("calcularIdade", () => {
  it.each([
    ["1990-05-10", "2026-05-09", 35], // véspera do aniversário
    ["1990-05-10", "2026-05-10", 36], // no dia
    ["1990-05-10", "2026-12-31", 36],
    ["2000-02-29", "2026-02-28", 25], // bissexto: ainda não fez em ano comum
    ["2000-02-29", "2026-03-01", 26],
    ["2026-09-28", "2026-09-28", 0],
  ])("nascida em %s, em %s tem %i", (nasc, hoje, esperado) => {
    expect(calcularIdade(dia(nasc), dia(hoje))).toBe(esperado);
  });
});
