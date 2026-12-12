import { describe, expect, it } from "vitest";
import { agrupar, ehAtivo, grupoDe, faixaEtaria, indicadoresAlunos, type AlunoIndicador } from "./indicadores-alunos";

const hoje = new Date(Date.UTC(2026, 11, 4));
const nasc = (ano: number, mes = 1, dia = 1) => new Date(Date.UTC(ano, mes - 1, dia));
const aluno = (p: Partial<AlunoIndicador>): AlunoIndicador => ({
  status: "ativo",
  sexo: "feminino",
  nascimento: nasc(1996, 6, 1),
  pais: "BR",
  estado: "ES",
  cidade: "Vitória",
  plano: "Anual Premium",
  ...p,
});
const nomes = (c: string) => ({ BR: "Brasil", PT: "Portugal" })[c] ?? c;
const rotulo = (s: string) => s;

describe("ativos × abandono × inativos (auditoria de 04/12/2026)", () => {
  it("ativos: onboarding, ativo, pausado e suspenso", () => {
    for (const s of ["em_onboarding", "ativo", "pausado", "suspenso_inadimplencia"] as const) expect(grupoDe(s)).toBe("ativos");
  });
  it("abandono é grupo à parte, não ativo", () => {
    expect(ehAtivo("abandonado")).toBe(false);
    expect(grupoDe("abandonado")).toBe("abandono");
  });
  it("encerrado, rescindido e sem contrato são inativos", () => {
    for (const s of ["encerrado", "cancelado_rescisao", "sem_contrato"] as const) expect(grupoDe(s)).toBe("inativos");
  });
});

describe("faixaEtaria", () => {
  it("limites das faixas", () => {
    expect(faixaEtaria(24)).toBe("Até 24 anos");
    expect(faixaEtaria(25)).toBe("25 a 34 anos");
    expect(faixaEtaria(34)).toBe("25 a 34 anos");
    expect(faixaEtaria(35)).toBe("35 a 44 anos");
    expect(faixaEtaria(54)).toBe("45 a 54 anos");
    expect(faixaEtaria(55)).toBe("55 anos ou mais");
  });
});

describe("agrupar", () => {
  it("ordena do maior para o menor e calcula a participação", () => {
    expect(agrupar(["b", "a", "b", "c"])).toEqual([
      { chave: "b", quantidade: 2, participacao: 50 },
      { chave: "a", quantidade: 1, participacao: 25 },
      { chave: "c", quantidade: 1, participacao: 25 },
    ]);
  });
  it("ordem fixa mostra as chaves com zero", () => {
    expect(agrupar(["y"], { ordem: ["x", "y"] }).map((g) => [g.chave, g.quantidade])).toEqual([
      ["x", 0],
      ["y", 1],
    ]);
  });
  it("junta o excedente em Outros", () => {
    const g = agrupar(["a", "a", "b", "c", "d"], { limite: 2 });
    expect(g.map((x) => [x.chave, x.quantidade])).toEqual([
      ["a", 2],
      ["b", 1],
      ["Outros", 2],
    ]);
  });
  it("lista vazia não divide por zero", () => {
    expect(agrupar([], { ordem: ["x"] })).toEqual([{ chave: "x", quantidade: 0, participacao: 0 }]);
  });
});

describe("indicadoresAlunos", () => {
  const carteira = [
    aluno({ sexo: "feminino", nascimento: nasc(2004, 1, 1) }), // 22 anos
    aluno({ sexo: "masculino", status: "pausado", nascimento: nasc(1990, 12, 5) }), // 35 (faz 36 amanhã)
    aluno({ sexo: null, status: "encerrado", plano: "Semestral", nascimento: nasc(1970, 1, 1) }), // 56
    aluno({ status: "sem_contrato", plano: null, pais: "PT", estado: "Lisboa", cidade: "Lisboa" }),
  ];

  it("totais da carteira inteira", () => {
    const r = indicadoresAlunos(carteira, hoje, "todos", nomes, rotulo);
    expect([r.total, r.ativos, r.abandono, r.inativos]).toEqual([4, 2, 0, 2]);
  });

  it("abandono separado nos totais e no recorte", () => {
    const r = indicadoresAlunos([...carteira, aluno({ status: "abandonado", plano: "Trimestral" })], hoje, "abandono", nomes, rotulo);
    expect([r.total, r.ativos, r.abandono, r.inativos]).toEqual([5, 2, 1, 2]);
    expect(r.porPlano.map((g) => g.chave)).toEqual(["Trimestral"]);
  });

  it("sexo: cadastro anterior ao campo vira Não informado", () => {
    const r = indicadoresAlunos(carteira, hoje, "todos", nomes, rotulo);
    expect(r.porSexo.map((g) => [g.chave, g.quantidade])).toEqual([
      ["Feminino", 2],
      ["Masculino", 1],
      ["Não informado", 1],
    ]);
  });

  it("Não informado some quando não há nenhum", () => {
    const r = indicadoresAlunos(carteira, hoje, "ativos", nomes, rotulo);
    expect(r.porSexo.map((g) => g.chave)).toEqual(["Feminino", "Masculino"]);
  });

  it("recorte de ativos limita as distribuições, não os totais", () => {
    const r = indicadoresAlunos(carteira, hoje, "ativos", nomes, rotulo);
    expect(r.total).toBe(4);
    expect(r.porPlano).toEqual([{ chave: "Anual Premium", quantidade: 2, participacao: 100 }]);
    expect(r.idadeMedia).toBe(28.5);
  });

  it("recorte de inativos: sem contrato e exterior com o país", () => {
    const r = indicadoresAlunos(carteira, hoje, "inativos", nomes, rotulo);
    expect(r.porPlano.map((g) => g.chave).sort()).toEqual(["Sem contrato", "Semestral"]);
    expect(r.porPais.map((g) => g.chave).sort()).toEqual(["Brasil", "Portugal"]);
    expect(r.porEstado.map((g) => g.chave).sort()).toEqual(["ES", "Lisboa (Portugal)"]);
    expect(r.porCidade.map((g) => g.chave).sort()).toEqual(["Lisboa (Portugal)", "Vitória/ES"]);
  });

  it("faixa etária pela idade de hoje", () => {
    const r = indicadoresAlunos(carteira, hoje, "todos", nomes, rotulo);
    const por = Object.fromEntries(r.porFaixa.map((g) => [g.chave, g.quantidade]));
    expect(por).toEqual({ "Até 24 anos": 1, "25 a 34 anos": 1, "35 a 44 anos": 1, "45 a 54 anos": 0, "55 anos ou mais": 1 });
  });

  it("carteira vazia", () => {
    const r = indicadoresAlunos([], hoje, "todos", nomes, rotulo);
    expect(r.idadeMedia).toBeNull();
    expect(r.total).toBe(0);
  });
});
