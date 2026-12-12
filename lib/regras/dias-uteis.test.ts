import { describe, expect, it } from "vitest";
import { lerDiaCalendario } from "./dia-calendario";
import { diasCorridosEntre, diasUteisEntre, ehDataMovelSemExpediente, ehDiaUtil, ehFeriadoNacional, pascoa, somarDiasUteis } from "./dias-uteis";

const d = (t: string) => lerDiaCalendario(t)!;
const t = (x: Date) => x.toISOString().slice(0, 10);

describe("feriados nacionais (P-04: só nacionais)", () => {
  it.each(["2026-01-01", "2026-04-21", "2026-05-01", "2026-09-07", "2026-10-12", "2026-11-02", "2026-11-15", "2026-11-20", "2026-12-25"])(
    "%s é feriado",
    (dia) => expect(ehFeriadoNacional(d(dia))).toBe(true),
  );
  it("Consciência Negra só a partir de 2024", () => {
    expect(ehFeriadoNacional(d("2023-11-20"))).toBe(false);
    expect(ehFeriadoNacional(d("2024-11-20"))).toBe(true);
  });
  it.each([
    ["Carnaval 2026", "2026-02-17"],
    ["Sexta-feira Santa 2026", "2026-04-03"],
    ["Corpus Christi 2026", "2026-06-04"],
  ])("%s não é feriado nacional por lei", (_, dia) => expect(ehFeriadoNacional(d(dia))).toBe(false));
});

describe("datas móveis sem expediente (decisão de 30/11/2026)", () => {
  it.each([
    [2025, "2025-04-20"],
    [2026, "2026-04-05"],
    [2027, "2027-03-28"],
    [2028, "2028-04-16"],
    [2030, "2030-04-21"],
  ])("Páscoa de %i = %s", (ano, dia) => expect(t(pascoa(ano))).toBe(dia));
  it.each([
    ["Carnaval segunda 2026", "2026-02-16"],
    ["Carnaval terça 2026", "2026-02-17"],
    ["Sexta-feira Santa 2026", "2026-04-03"],
    ["Corpus Christi 2026", "2026-06-04"],
    ["Carnaval segunda 2027", "2027-02-08"],
    ["Carnaval terça 2027", "2027-02-09"],
    ["Sexta-feira Santa 2027", "2027-03-26"],
    ["Corpus Christi 2027", "2027-05-27"],
  ])("%s (%s) não é dia útil", (_, dia) => {
    expect(ehDataMovelSemExpediente(d(dia))).toBe(true);
    expect(ehDiaUtil(d(dia))).toBe(false);
  });
  it("Quarta-feira de Cinzas e o dia seguinte a Corpus Christi são dias úteis", () => {
    expect(ehDiaUtil(d("2026-02-18"))).toBe(true);
    expect(ehDiaUtil(d("2026-06-05"))).toBe(true);
  });
  it("prazo de 7 dias úteis pula o Carnaval", () => {
    // sexta 13/02/2026 + 7 úteis: 18, 19, 20, 23, 24, 25, 26 (16 e 17 são Carnaval)
    expect(t(somarDiasUteis(d("2026-02-13"), 7))).toBe("2026-02-26");
  });
});

describe("ehDiaUtil", () => {
  it("fim de semana não é dia útil", () => {
    expect(ehDiaUtil(d("2026-09-26"))).toBe(false); // sábado
    expect(ehDiaUtil(d("2026-09-27"))).toBe(false); // domingo
    expect(ehDiaUtil(d("2026-09-28"))).toBe(true); // segunda
  });
  it("feriado em dia de semana não é dia útil", () => expect(ehDiaUtil(d("2026-10-12"))).toBe(false)); // segunda
});

describe("somarDiasUteis (RN-37, RN-43: prazo de 7 dias úteis)", () => {
  it("não conta o próprio dia; pula fim de semana", () => {
    expect(t(somarDiasUteis(d("2026-09-25"), 1))).toBe("2026-09-28"); // sexta + 1 = segunda
  });
  it("7 dias úteis a partir de segunda sem feriado = quarta da semana seguinte", () => {
    expect(t(somarDiasUteis(d("2026-09-21"), 7))).toBe("2026-09-30");
  });
  it("pula feriado nacional (12/10/2026, segunda)", () => {
    // qua 07/10 → qui 08 (1), sex 09 (2), [sáb, dom, seg 12 feriado], ter 13 (3),
    // qua 14 (4), qui 15 (5), sex 16 (6), [sáb, dom], seg 19 (7)
    expect(t(somarDiasUteis(d("2026-10-07"), 7))).toBe("2026-10-19");
  });
  it("atravessa 2/11, 15/11 (domingo) e 20/11 de 2026", () => {
    // sex 30/10 → seg 02/11 feriado; ter 03, qua 04, qui 05, sex 06, seg 09, ter 10, qua 11
    expect(t(somarDiasUteis(d("2026-10-30"), 7))).toBe("2026-11-11");
  });
  it("começar num sábado conta a partir de segunda", () => {
    expect(t(somarDiasUteis(d("2026-09-26"), 1))).toBe("2026-09-28");
  });
});

describe("diasUteisEntre (RN-44: atraso em dias úteis)", () => {
  it("de sexta até segunda = 1", () => expect(diasUteisEntre(d("2026-09-25"), d("2026-09-28"))).toBe(1));
  it("mesmo dia ou antes = 0", () => {
    expect(diasUteisEntre(d("2026-09-28"), d("2026-09-28"))).toBe(0);
    expect(diasUteisEntre(d("2026-09-28"), d("2026-09-20"))).toBe(0);
  });
  it("é o inverso de somarDiasUteis", () => {
    const inicio = d("2026-10-07");
    expect(diasUteisEntre(inicio, somarDiasUteis(inicio, 7))).toBe(7);
  });
});

describe("diasCorridosEntre (RN-38, RN-42)", () => {
  it("conta dias corridos", () => {
    expect(diasCorridosEntre(d("2026-09-01"), d("2026-09-16"))).toBe(15);
    expect(diasCorridosEntre(d("2026-09-16"), d("2026-09-01"))).toBe(-15);
  });
  it("atravessa horário de verão/virada de ano sem erro de hora", () => {
    expect(diasCorridosEntre(d("2026-12-31"), d("2027-01-01"))).toBe(1);
  });
});
