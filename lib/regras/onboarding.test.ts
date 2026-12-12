import { describe, expect, it } from "vitest";
import { lerDiaCalendario } from "./dia-calendario";
import { prazoDeEntrega, situacaoOnboarding, type DadosOnboarding } from "./onboarding";

const d = (t: string) => lerDiaCalendario(t)!;
const t = (x: Date | null) => (x ? x.toISOString().slice(0, 10) : null);

function dados(itens: Partial<Record<string, string>>, extra: { fechamento?: string; entrega?: string } = {}): DadosOnboarding {
  const item = (k: string) => (itens[k] ? d(itens[k]!) : null);
  return {
    fechamento: d(extra.fechamento ?? "2026-09-01"),
    itens: { cadastro_mfit: item("cadastro_mfit"), anamnese: item("anamnese"), fotos: item("fotos"), contrato_assinado: item("contrato_assinado") },
    entrega: extra.entrega ? d(extra.entrega) : null,
  };
}
const todos = { cadastro_mfit: "2026-09-02", anamnese: "2026-09-03", fotos: "2026-09-08", contrato_assinado: "2026-09-04" };

describe("RN-38: item travando e dias parado", () => {
  it("sem nenhum item: trava no primeiro, dias desde o fechamento", () => {
    const s = situacaoOnboarding(dados({}), d("2026-09-06"));
    expect(s.itemTravando).toBe("cadastro_mfit");
    expect(s.diasParado).toBe(5);
    expect(s.pendentes).toHaveLength(4);
  });
  it("trava no primeiro pendente na ordem; dias desde o último avanço", () => {
    const s = situacaoOnboarding(dados({ cadastro_mfit: "2026-09-02", fotos: "2026-09-05" }), d("2026-09-10"));
    expect(s.itemTravando).toBe("anamnese");
    expect(s.diasParado).toBe(5); // desde 05/09, o avanço mais recente
  });
});

describe("RN-37: prazo só começa com os quatro itens", () => {
  it("sem os quatro, não há prazo", () => {
    expect(prazoDeEntrega(dados({ cadastro_mfit: "2026-09-02" }).itens)).toBeNull();
  });
  it("prazo = último item + 7 dias úteis (07/09 é feriado)", () => {
    // último item: ter 08/09 → qua 09 (1), qui 10, sex 11, seg 14, ter 15, qua 16, qui 17 (7)
    expect(t(prazoDeEntrega(dados(todos).itens))).toBe("2026-09-17");
  });
  it("mostra dias úteis restantes antes do prazo", () => {
    const s = situacaoOnboarding(dados(todos), d("2026-09-15"));
    expect(s.diasUteisRestantes).toBe(2);
    expect(s.atrasoDiasUteis).toBe(0);
  });
});

describe("RN-44: atraso registrado, não impedido", () => {
  it("sem entrega, atraso conta até hoje", () => {
    const s = situacaoOnboarding(dados(todos), d("2026-09-21")); // prazo 17/09 (qui) → sex 18, seg 21
    expect(s.atrasoDiasUteis).toBe(2);
    expect(s.diasUteisRestantes).toBeNull();
  });
  it("com entrega, atraso é o da entrega e não cresce depois", () => {
    const s = situacaoOnboarding(dados(todos, { entrega: "2026-09-18" }), d("2026-12-01"));
    expect(s.atrasoDiasUteis).toBe(1);
    expect(s.concluido).toBe(true);
  });
  it("entrega no prazo: atraso zero", () => {
    expect(situacaoOnboarding(dados(todos, { entrega: "2026-09-17" }), d("2026-12-01")).atrasoDiasUteis).toBe(0);
  });
});

describe("RN-42: pendência após 15 dias do fechamento", () => {
  it("15 dias ainda não é pendência; 16 é", () => {
    expect(situacaoOnboarding(dados({}), d("2026-09-16")).pendenciaAtiva).toBe(false);
    expect(situacaoOnboarding(dados({}), d("2026-09-17")).pendenciaAtiva).toBe(true);
  });
  it("checklist completo e dentro do prazo não é pendência (decisão de 04/12/2026)", () => {
    const completo = { ...todos, fotos: "2026-09-14" }; // prazo: 23/09 (7 dias úteis)
    const s = situacaoOnboarding(dados(completo), d("2026-09-18"));
    expect(s.pendenciaAtiva).toBe(false);
    expect(s.atrasoDiasUteis).toBe(0);
  });
  it("checklist completo com prazo vencido: não é pendência, é atraso da entrega", () => {
    const s = situacaoOnboarding(dados(todos), d("2026-09-21"));
    expect(s.pendenciaAtiva).toBe(false);
    expect(s.atrasoDiasUteis).toBeGreaterThan(0);
  });
  it("falta item e passaram 16 dias: pendência", () => {
    const semContrato = { cadastro_mfit: todos.cadastro_mfit, anamnese: todos.anamnese, fotos: todos.fotos };
    expect(situacaoOnboarding(dados(semContrato), d("2026-09-17")).pendenciaAtiva).toBe(true);
  });
  it("com entrega registrada, não é pendência", () => {
    expect(situacaoOnboarding(dados(todos, { entrega: "2026-09-20" }), d("2026-10-30")).pendenciaAtiva).toBe(false);
  });
});
