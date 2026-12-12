import { describe, expect, it } from "vitest";
import { lerDiaCalendario } from "./dia-calendario";
import {
  conversaoDaCall,
  conversaoPorOrigem,
  motivosDeSaida,
  movimentoDoPeriodo,
  ROTULO_ABANDONO_MARCADO,
  taxaRenovacao,
  tempoOnboarding,
  type AbandonoNegocio,
  type ContratoNegocio,
  type LeadNegocio,
} from "./indicadores-negocio";

const d = (t: string) => lerDiaCalendario(t)!;
const setembro = { inicio: d("2026-09-01"), fim: d("2026-10-01") };

function contrato(x: Partial<ContratoNegocio> & { id: number }): ContratoNegocio {
  return { alunaId: x.id, plano: "Anual", fechamento: d("2026-01-10"), primeiroTreino: null, anteriorId: null, saida: null, renovado: false, onboarding: null, ...x };
}
const encerrado = (data: string, motivo = "Fim natural") => ({ tipo: "encerrado" as const, data: d(data), motivo });

describe("taxa de renovação, pelo registro no período (RN-33)", () => {
  const base = [
    contrato({ id: 1, plano: "Anual", saida: encerrado("2026-09-05"), renovado: true }),
    contrato({ id: 2, plano: "Semestral", fechamento: d("2026-09-05"), anteriorId: 1, alunaId: 1 }), // renovou o Anual
    contrato({ id: 3, plano: "Anual", saida: encerrado("2026-09-20", "Financeiro") }), // não renovou
    contrato({ id: 4, plano: "Semestral", saida: encerrado("2026-09-28", "Resultado") }), // não renovou
    contrato({ id: 5, plano: "Semestral", saida: { tipo: "rescindido", data: d("2026-09-10"), motivo: "Financeiro" } }), // rescisão não entra
    contrato({ id: 6, plano: "Anual", saida: encerrado("2026-08-30") }), // fora do período
  ];
  it("conta renovações e encerramentos sem renovação; rescisão fica fora", () => {
    const r = taxaRenovacao(base, setembro);
    expect(r.geral).toMatchObject({ renovados: 1, naoRenovados: 2 });
    expect(r.geral.taxa).toBeCloseTo(33.33, 1);
  });
  it("a renovação conta no plano do contrato renovado", () => {
    const r = taxaRenovacao(base, setembro);
    expect(r.porPlano.find((g) => g.plano === "Anual")).toMatchObject({ renovados: 1, naoRenovados: 1, taxa: 50 });
    expect(r.porPlano.find((g) => g.plano === "Semestral")).toMatchObject({ renovados: 0, naoRenovados: 1, taxa: 0 });
  });
  it("sem movimento: taxa vazia, não zero", () => {
    expect(taxaRenovacao([], setembro).geral.taxa).toBeNull();
  });
});

describe("conversão (RN-14 a RN-18)", () => {
  const leads: LeadNegocio[] = [
    { origem: "Instagram", entrada: d("2026-09-01"), callRealizada: d("2026-09-03"), estado: "fechou" },
    { origem: "Instagram", entrada: d("2026-09-02"), callRealizada: d("2026-09-04"), estado: "nao_fechou" },
    { origem: "Instagram", entrada: d("2026-09-02"), callRealizada: d("2026-09-10"), estado: "call_realizada" },
    { origem: "Indicação", entrada: d("2026-09-15"), callRealizada: null, estado: "novo" },
    { origem: "Indicação", entrada: d("2026-08-20"), callRealizada: d("2026-09-01"), estado: "fechou" },
  ];
  it("da call: só leads com call no período; em aberto fica fora da taxa", () => {
    expect(conversaoDaCall(leads, setembro)).toMatchObject({ leads: 4, fecharam: 2, naoFecharam: 1, emAberto: 1 });
    expect(conversaoDaCall(leads, setembro).taxa).toBeCloseTo(66.67, 1);
  });
  it("por origem: leads que entraram no período", () => {
    const r = conversaoPorOrigem(leads, setembro);
    expect(r.map((x) => x.nome)).toEqual(["Instagram", "Indicação"]);
    expect(r[0]).toMatchObject({ leads: 3, fecharam: 1, naoFecharam: 1, taxa: 50 });
    expect(r[1]).toMatchObject({ leads: 1, fecharam: 0, taxa: null });
  });
});

describe("tempo de onboarding (RN-38, RN-42)", () => {
  it("do fechamento ao 1º treino, só vendas novas entregues no período; média por item", () => {
    const r = tempoOnboarding(
      [
        contrato({ id: 1, fechamento: d("2026-09-01"), primeiroTreino: d("2026-09-11"), onboarding: { mfit: d("2026-09-02"), anamnese: d("2026-09-04"), fotos: d("2026-09-08"), assinado: d("2026-09-03") } }),
        contrato({ id: 2, fechamento: d("2026-08-25"), primeiroTreino: d("2026-09-14"), onboarding: { mfit: d("2026-08-26"), anamnese: d("2026-08-30"), fotos: d("2026-09-10"), assinado: null } }),
        contrato({ id: 3, fechamento: d("2026-09-01"), primeiroTreino: d("2026-09-01"), anteriorId: 1 }), // renovação
        contrato({ id: 4, fechamento: d("2026-09-20"), primeiroTreino: null }), // ainda em onboarding
      ],
      setembro,
    );
    expect(r.concluidos).toBe(2);
    expect(r.mediaDias).toBe(15); // (10 + 20) / 2
    expect(r.maiorDias).toBe(20);
    expect(r.itens.find((i) => i.item === "fotos")!.mediaDias).toBe(11.5); // (7 + 16) / 2
    expect(r.itens.find((i) => i.item === "assinado")!.mediaDias).toBe(2);
  });
});

describe("movimento da carteira (decisão de 30/09/2026)", () => {
  const contratos = [
    contrato({ id: 1, alunaId: 1, fechamento: d("2026-09-03") }), // nova
    contrato({ id: 2, alunaId: 2, saida: encerrado("2026-09-15") }), // encerrada sem renovar
    contrato({ id: 3, alunaId: 3, saida: { tipo: "rescindido", data: d("2026-09-20"), motivo: "Financeiro" } }),
    contrato({ id: 4, alunaId: 4, saida: encerrado("2026-09-01"), renovado: true }),
    contrato({ id: 5, alunaId: 4, fechamento: d("2026-09-01"), anteriorId: 4 }), // renovação: não é nova nem perda
    contrato({ id: 6, alunaId: 6 }), // abandono em setembro
    contrato({ id: 7, alunaId: 7 }), // abandono em agosto, voltou em setembro
    contrato({ id: 8, alunaId: 8, fechamento: d("2026-10-02") }), // venda futura
  ];
  const abandonos: AbandonoNegocio[] = [
    { contratoId: 6, alunaId: 6, inicio: d("2026-09-10"), fim: null },
    { contratoId: 7, alunaId: 7, inicio: d("2026-08-10"), fim: d("2026-09-05") },
  ];
  it("novas, perdidas (encerrada, rescindida, abandono) e carteira no fim do mês", () => {
    expect(movimentoDoPeriodo(contratos, abandonos, setembro)).toEqual({ novas: 1, perdidas: 3, encerradas: 1, rescindidas: 1, abandonos: 1, carteira: 3 });
  });
  it("em agosto, a aluna em abandono não está na carteira", () => {
    const agosto = { inicio: d("2026-08-01"), fim: d("2026-09-01") };
    const m = movimentoDoPeriodo(contratos, abandonos, agosto);
    expect(m.abandonos).toBe(1);
    expect(m.carteira).toBe(4); // 2, 3, 4 e 6 (a 7 está em abandono; 1, 5 e 8 ainda não vendidas)
  });
});

describe("motivos de saída (RN-08, RN-34)", () => {
  it("agrupa saídas do período; renovação não é saída; abandono marcado à parte", () => {
    const r = motivosDeSaida(
      [
        contrato({ id: 1, saida: encerrado("2026-09-05", "Financeiro") }),
        contrato({ id: 2, saida: { tipo: "rescindido", data: d("2026-09-06"), motivo: "Financeiro" } }),
        contrato({ id: 3, saida: encerrado("2026-09-07", "Resultado") }),
        contrato({ id: 4, saida: encerrado("2026-09-08"), renovado: true }),
      ],
      [{ contratoId: 9, alunaId: 9, inicio: d("2026-09-12"), fim: null }],
      setembro,
    );
    expect(r.map((x) => [x.motivo, x.quantidade])).toEqual([
      ["Financeiro", 2],
      [ROTULO_ABANDONO_MARCADO, 1],
      ["Resultado", 1],
    ]);
    expect(r[0]!.participacao).toBe(50);
  });
});
