import { describe, expect, it } from "vitest";
import { dataPorExtenso, diaComSemana, posicaoNaLinha, semanaCurta, textoDoPrazo, tituloDoInicio, urgencia } from "./inicio";

const HOJE = "2026-12-16"; // quarta-feira

describe("textos do Início", () => {
  it("título conforme a quantidade de pendentes", () => {
    expect(tituloDoInicio("Bruno", 2)).toBe("Olá, Bruno. 2 demandas para hoje.");
    expect(tituloDoInicio("Bruno", 1)).toBe("Olá, Bruno. Falta 1 demanda hoje.");
    expect(tituloDoInicio("Bruno", 0)).toBe("Olá, Bruno. Tudo feito por hoje.");
  });
  it("datas por extenso", () => {
    expect(dataPorExtenso(HOJE)).toBe("Quarta-feira, 16 de dezembro");
    expect(diaComSemana("2026-12-18")).toBe("sexta-feira, 18/12");
    expect(semanaCurta("2026-12-19")).toBe("sáb");
  });
  it("prazo", () => {
    expect(textoDoPrazo("2026-12-14", HOJE)).toBe("2 dias de atraso");
    expect(textoDoPrazo("2026-12-15", HOJE)).toBe("1 dia de atraso");
    expect(textoDoPrazo(HOJE, HOJE)).toBe("Vence hoje");
    expect(textoDoPrazo("2026-12-29", HOJE)).toBe("13 dias");
  });
});

describe("urgência e linha do tempo", () => {
  it("âmbar de hoje até 14 dias", () => {
    expect(urgencia("2026-12-15", HOJE)).toBe("atrasado");
    expect(urgencia(HOJE, HOJE)).toBe("perto");
    expect(urgencia("2026-12-30", HOJE)).toBe("perto");
    expect(urgencia("2026-12-31", HOJE)).toBe("folga");
  });
  it("posição de hoje a 6 semanas, com o resto no fim", () => {
    expect(posicaoNaLinha(HOJE, HOJE)).toBe(0);
    expect(posicaoNaLinha("2027-01-06", HOJE)).toBe(50);
    expect(posicaoNaLinha("2027-01-27", HOJE)).toBe(100);
    expect(posicaoNaLinha("2027-06-01", HOJE)).toBe(100);
  });
});
