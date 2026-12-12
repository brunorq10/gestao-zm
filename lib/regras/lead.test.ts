import { describe, expect, it } from "vitest";
import { diaCalendarioParaTexto, lerDiaCalendario } from "./dia-calendario";
import { diasDoContato, prazoFollowUp, proximoFollowUp } from "./follow-up";
import { situacaoLead } from "./lead";

const d = (t: string) => lerDiaCalendario(t)!;
const t = (x: Date | null) => (x ? diaCalendarioParaTexto(x) : null);
const hoje = d("2026-09-29");

describe("lead: sem contato vai ao follow-up (RN-17, revisto em 11/12/2026)", () => {
  it("aberto há mais de 30 dias sem contato aparece no follow-up, vencido desde o 31º dia", () => {
    const s = situacaoLead({ estado: "novo", dataEntrada: d("2026-08-29"), ultimoContato: null }, hoje); // 31 dias
    expect(s.estado).toBe("follow_up");
    expect(s.followupAutomatico).toBe(true);
    expect(t(s.proximo)).toBe("2026-09-29");
    expect(s.prazo).toEqual({ prazo: "hoje", dias: 0 });
    expect(situacaoLead({ estado: "call_agendada", dataEntrada: d("2026-08-30"), ultimoContato: null }, hoje).estado).toBe("call_agendada"); // 30 dias
  });
  it("contato anotado recente mantém a etapa", () => {
    const s = situacaoLead({ estado: "call_realizada", dataEntrada: d("2026-06-01"), ultimoContato: d("2026-09-20") }, hoje);
    expect(s.estado).toBe("call_realizada");
    expect(s.diasSemContato).toBe(9);
    expect(s.proximo).toBeNull();
  });
  it("follow-up gravado usa o próximo contato gravado", () => {
    const s = situacaoLead({ estado: "follow_up", dataEntrada: d("2026-01-01"), ultimoContato: null, followupProximo: d("2026-09-25") }, hoje);
    expect(s.followupAutomatico).toBe(false);
    expect(s.aberto).toBe(true);
    expect(s.prazo).toEqual({ prazo: "atrasado", dias: 4 });
  });
  it("Fechou e Perdido saem do funil", () => {
    expect(situacaoLead({ estado: "fechou", dataEntrada: d("2026-01-01"), ultimoContato: null }, hoje).estado).toBe("fechou");
    const perdido = situacaoLead({ estado: "nao_fechou", dataEntrada: d("2026-01-01"), ultimoContato: null }, hoje);
    expect(perdido.aberto).toBe(false);
    expect(perdido.estado).toBe("nao_fechou");
  });
});

describe("follow-up: cadência 3, 7, 15, 30 e depois a cada 30 dias", () => {
  it("marcos da cadência", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(diasDoContato)).toEqual([3, 7, 15, 30, 60, 90, 120]);
  });
  it("próximo contato pela quantidade de contatos feitos", () => {
    const inicio = d("2026-12-01");
    expect(t(proximoFollowUp(inicio, 0, null))).toBe("2026-12-04");
    expect(t(proximoFollowUp(inicio, 1, d("2026-12-04")))).toBe("2026-12-08");
    expect(t(proximoFollowUp(inicio, 3, d("2026-12-16")))).toBe("2026-12-31");
    expect(t(proximoFollowUp(inicio, 4, d("2026-12-31")))).toBe("2027-01-30");
  });
  it("contato atrasado pula para o primeiro marco depois dele", () => {
    // 1º contato feito só no dia 20 (deveria ser no dia 4): o 7 e o 15 já passaram.
    expect(t(proximoFollowUp(d("2026-12-01"), 1, d("2026-12-20")))).toBe("2026-12-31");
  });
  it("prazo: atrasado, hoje ou em dia", () => {
    expect(prazoFollowUp(d("2026-09-28"), hoje)).toEqual({ prazo: "atrasado", dias: 1 });
    expect(prazoFollowUp(d("2026-09-29"), hoje)).toEqual({ prazo: "hoje", dias: 0 });
    expect(prazoFollowUp(d("2026-10-02"), hoje)).toEqual({ prazo: "em_dia", dias: 3 });
  });
});
