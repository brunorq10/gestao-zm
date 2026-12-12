import { describe, expect, it } from "vitest";
import { alternarAno, anosNaUrl, lerAnos, lerMes, rotuloAnos } from "./periodo-anos";

describe("período de vários anos (04/12/2026)", () => {
  it("lê ?anos=, em ordem e sem repetição", () => expect(lerAnos({ anos: "2026,2025,2026" }, 2024, 2027, 2026)).toEqual([2025, 2026]));
  it("aceita o antigo ?ano=", () => expect(lerAnos({ ano: "2025" }, 2024, 2027, 2026)).toEqual([2025]));
  it("ignora fora do intervalo e cai no padrão", () => {
    expect(lerAnos({ anos: "1999,2030" }, 2024, 2027, 2026)).toEqual([2026]);
    expect(lerAnos({}, 2024, 2027, 2026)).toEqual([2026]);
  });
  it("mês só com um ano", () => {
    expect(lerMes({ mes: "3" }, [2026])).toBe(3);
    expect(lerMes({ mes: "3" }, [2025, 2026])).toBeNull();
    expect(lerMes({}, [2026], 12)).toBe(12);
    expect(lerMes({ mes: "0" }, [2026], 12)).toBeNull();
  });
  it("liga e desliga, sem esvaziar", () => {
    expect(alternarAno([2026], 2025)).toEqual([2025, 2026]);
    expect(alternarAno([2025, 2026], 2025)).toEqual([2026]);
    expect(alternarAno([2026], 2026)).toEqual([2026]);
  });
  it("rótulo e parâmetro da URL", () => {
    expect(rotuloAnos([2026])).toBe("2026");
    expect(rotuloAnos([2025, 2026])).toBe("2025–2026");
    expect(rotuloAnos([2024, 2026])).toBe("2024, 2026");
    expect(anosNaUrl([2026], 2026)).toBeUndefined();
    expect(anosNaUrl([2025, 2026], 2026)).toBe("2025,2026");
  });
});
