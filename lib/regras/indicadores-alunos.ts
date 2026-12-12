// Indicadores da carteira de alunos (pedido de 04/12/2026): ativos × inativos
// e a distribuição por status, sexo, faixa etária, plano, país, estado e
// cidade. Função pura: recebe os alunos já com o status do contrato atual.
//
// Definição única de "ativo" (auditoria de 04/12/2026, a mesma da carteira
// em Trocas e no Comercial): em onboarding, ativo, pausado ou suspenso.
// Abandono (RN-85: o contrato vale, mas o aluno sumiu) é um grupo à parte.
// Inativos: encerrado, rescindido e sem contrato. Cadastro cancelado (feito
// por engano, RN-86) fica fora de tudo.
import { calcularIdade } from "./dia-calendario";

export type StatusCarteira =
  | "em_onboarding"
  | "ativo"
  | "pausado"
  | "suspenso_inadimplencia"
  | "abandonado"
  | "encerrado"
  | "cancelado_rescisao"
  | "sem_contrato";

export const STATUS_ATIVOS: readonly StatusCarteira[] = ["em_onboarding", "ativo", "pausado", "suspenso_inadimplencia"];
export const ehAtivo = (s: StatusCarteira) => STATUS_ATIVOS.includes(s);
export type GrupoCarteira = "ativos" | "abandono" | "inativos";
export const grupoDe = (s: StatusCarteira): GrupoCarteira => (ehAtivo(s) ? "ativos" : s === "abandonado" ? "abandono" : "inativos");

export type AlunoIndicador = {
  status: StatusCarteira;
  sexo: "masculino" | "feminino" | null;
  nascimento: Date;
  /** Código do país (ISO alfa-2). */
  pais: string;
  estado: string;
  cidade: string;
  /** Plano do contrato atual; null sem contrato. */
  plano: string | null;
};

export type Grupo = { chave: string; quantidade: number; participacao: number };

export const FAIXAS_ETARIAS = ["Até 24 anos", "25 a 34 anos", "35 a 44 anos", "45 a 54 anos", "55 anos ou mais"] as const;

export function faixaEtaria(idade: number): (typeof FAIXAS_ETARIAS)[number] {
  if (idade <= 24) return FAIXAS_ETARIAS[0];
  if (idade <= 34) return FAIXAS_ETARIAS[1];
  if (idade <= 44) return FAIXAS_ETARIAS[2];
  if (idade <= 54) return FAIXAS_ETARIAS[3];
  return FAIXAS_ETARIAS[4];
}

/**
 * Conta por chave, do maior para o menor (empate: ordem alfabética).
 * `ordem` fixa a sequência (e mostra as chaves com zero); `limite` junta o
 * que passar dele em "Outros".
 */
export function agrupar(chaves: string[], opcoes: { ordem?: readonly string[]; limite?: number } = {}): Grupo[] {
  const total = chaves.length;
  const contagem = new Map<string, number>();
  for (const o of opcoes.ordem ?? []) contagem.set(o, 0);
  for (const c of chaves) contagem.set(c, (contagem.get(c) ?? 0) + 1);
  let lista = [...contagem.entries()].map(([chave, quantidade]) => ({ chave, quantidade }));
  if (!opcoes.ordem) lista.sort((a, b) => b.quantidade - a.quantidade || a.chave.localeCompare(b.chave, "pt-BR"));
  if (opcoes.limite !== undefined && lista.length > opcoes.limite) {
    const resto = lista.slice(opcoes.limite).reduce((t, g) => t + g.quantidade, 0);
    lista = [...lista.slice(0, opcoes.limite), { chave: "Outros", quantidade: resto }];
  }
  return lista.map((g) => ({ ...g, participacao: total === 0 ? 0 : (g.quantidade / total) * 100 }));
}

export type IndicadoresAlunos = {
  total: number;
  ativos: number;
  abandono: number;
  inativos: number;
  /** Média das idades (anos, uma casa); null sem alunos. */
  idadeMedia: number | null;
  porStatus: Grupo[];
  porSexo: Grupo[];
  porFaixa: Grupo[];
  porPlano: Grupo[];
  porPais: Grupo[];
  porEstado: Grupo[];
  porCidade: Grupo[];
};

export const NAO_INFORMADO = "Não informado";
export const SEM_CONTRATO = "Sem contrato";

/**
 * `recorte` limita as distribuições a ativos ou inativos; os totais (total,
 * ativos, inativos e status) são sempre da carteira inteira.
 * `nomePais` traduz o código; `local` monta estado e cidade (no exterior, com
 * o país, para não juntar nomes iguais de países diferentes).
 */
export function indicadoresAlunos(
  alunos: AlunoIndicador[],
  hoje: Date,
  recorte: "todos" | GrupoCarteira,
  nomePais: (codigo: string) => string,
  rotuloStatus: (s: StatusCarteira) => string,
): IndicadoresAlunos {
  const conta = (g: GrupoCarteira) => alunos.filter((a) => grupoDe(a.status) === g).length;
  const base = recorte === "todos" ? alunos : alunos.filter((a) => grupoDe(a.status) === recorte);
  const idades = base.map((a) => calcularIdade(a.nascimento, hoje));
  const noExterior = (a: AlunoIndicador, texto: string) => (a.pais === "BR" ? texto : `${texto} (${nomePais(a.pais)})`);
  return {
    total: alunos.length,
    ativos: conta("ativos"),
    abandono: conta("abandono"),
    inativos: conta("inativos"),
    idadeMedia: idades.length === 0 ? null : Math.round((idades.reduce((t, i) => t + i, 0) / idades.length) * 10) / 10,
    porStatus: agrupar(alunos.map((a) => rotuloStatus(a.status)), { ordem: [...STATUS_ATIVOS, "abandonado", "encerrado", "cancelado_rescisao", "sem_contrato"].map((s) => rotuloStatus(s as StatusCarteira)) }),
    porSexo: agrupar(base.map((a) => (a.sexo === "feminino" ? "Feminino" : a.sexo === "masculino" ? "Masculino" : NAO_INFORMADO)), { ordem: ["Feminino", "Masculino", NAO_INFORMADO] }).filter(
      (g) => g.chave !== NAO_INFORMADO || g.quantidade > 0,
    ),
    porFaixa: agrupar(idades.map(faixaEtaria), { ordem: FAIXAS_ETARIAS }),
    porPlano: agrupar(base.map((a) => a.plano ?? SEM_CONTRATO)),
    porPais: agrupar(base.map((a) => nomePais(a.pais))),
    porEstado: agrupar(base.map((a) => noExterior(a, a.estado)), { limite: 10 }),
    porCidade: agrupar(base.map((a) => noExterior(a, a.pais === "BR" ? `${a.cidade}/${a.estado}` : a.cidade)), { limite: 10 }),
  };
}
