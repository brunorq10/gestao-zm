import { describe, expect, it } from "vitest";
import { lerDiaCalendario } from "./dia-calendario";
import { situacaoVigencia } from "./vigencia";

const d = (t: string) => lerDiaCalendario(t)!;

describe("tempo de contrato (RN-28)", () => {
  it("mês do contrato, percentual e dias restantes", () => {
    const s = situacaoVigencia(d("2026-05-10"), 12, d("2026-09-29"));
    expect(s.fim.toISOString().slice(0, 10)).toBe("2027-05-05");
    expect(s.mesAtual).toBe(5); // dia 142: 5º período de 30 dias
    expect(s.percentual).toBe(39.4); // 142 de 360 dias
    expect(s.diasRestantes).toBe(218);
    expect(s.janela).toBeNull();
  });
  it("primeiro dia: mês 1, 0%", () => {
    const s = situacaoVigencia(d("2026-09-29"), 6, d("2026-09-29"));
    expect([s.mesAtual, s.percentual]).toEqual([1, 0]);
  });
  it("janelas de vencimento: 30, 60, 90 dias e encerrada", () => {
    expect(situacaoVigencia(d("2026-04-15"), 6, d("2026-09-29")).janela).toBe("ate_30"); // termina 12/10
    expect(situacaoVigencia(d("2026-05-20"), 6, d("2026-09-29")).janela).toBe("ate_60"); // 16/11
    expect(situacaoVigencia(d("2026-06-25"), 6, d("2026-09-29")).janela).toBe("ate_90"); // 22/12
    const fim = situacaoVigencia(d("2026-04-02"), 6, d("2026-09-29"));
    expect([fim.janela, fim.diasRestantes, fim.mesAtual, fim.percentual]).toEqual(["encerrada", 0, 6, 100]);
  });
});

describe("tempo de contrato com pausa (RN-84)", () => {
  it("pausa empurra o fim e não conta como tempo decorrido", () => {
    const sem = situacaoVigencia(d("2026-05-10"), 12, d("2026-09-29"));
    const com = situacaoVigencia(d("2026-05-10"), 12, d("2026-09-29"), 30);
    expect(com.fim.toISOString().slice(0, 10)).toBe("2027-06-04");
    expect(com.diasRestantes).toBe(sem.diasRestantes + 30);
    expect(com.mesAtual).toBe(4); // 112 dias efetivos
    expect(com.percentual).toBeLessThan(sem.percentual);
  });
});
