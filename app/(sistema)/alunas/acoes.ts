"use server";

// Cadastro de alunas (RN-21, RN-22). Permissão no servidor (RN-94);
// gravação pelo cliente auditado (RN-88).
import { revalidatePath } from "next/cache";
import { dbDaSessao } from "@/lib/auth/sessao";
import { esquemaJustificativa } from "@/lib/cadastro/esquemas";
import { DADOS_REVERSAO, reverterCancelamento } from "@/lib/cadastro/reverter";
import type { DbAuditado } from "@/lib/db";
import { municipioDaUf, municipiosDaUf } from "@/lib/municipios";
import { cpfValido, limparCpf } from "@/lib/regras/cpf";
import { esquemaAluna, type CampoAluna, type EntradaAluna } from "./esquema";

/** Aluna já cadastrada com o CPF informado (RN-22: oferecer o cadastro existente). */
export type AlunaExistente = { id: number; nome: string; cancelada: boolean };

type Erro = { ok: false; erro: string; campos?: Partial<Record<CampoAluna, string>>; existente?: AlunaExistente };
type ResultadoCriacao = { ok: true; id: number } | Erro;
type Resultado = { ok: true } | Erro;

function errosDeCampo(issues: { path: PropertyKey[]; message: string }[]): Erro {
  const campos: Partial<Record<CampoAluna, string>> = {};
  for (const p of issues) campos[p.path[0] as CampoAluna] ??= p.message;
  return { ok: false, erro: "Revise os campos destacados.", campos };
}

async function porCpf(banco: DbAuditado, cpf: string): Promise<AlunaExistente | null> {
  const a = await banco.aluna.findUnique({ where: { cpf }, select: { id: true, nome: true, cancelado_em: true } });
  return a ? { id: a.id, nome: a.nome, cancelada: a.cancelado_em !== null } : null;
}

function conflitoCpf(existente: AlunaExistente): Erro {
  return {
    ok: false,
    erro: "Revise os campos destacados.",
    campos: {
      cpf: existente.cancelada
        ? `Este CPF pertence ao cadastro cancelado de ${existente.nome}.`
        : `Este CPF já está cadastrado para ${existente.nome}.`,
    },
    existente,
  };
}

/**
 * Endereço conforme a lista oficial: no Brasil, o município precisa ser da
 * UF escolhida, e grava-se o nome oficial do IBGE.
 */
function comMunicipioOficial<T extends { pais: string; estado: string; cidade: string; cidade_ibge: number | null }>(
  dados: T,
): T | Erro {
  if (dados.pais !== "BR") return dados;
  const nome = dados.cidade_ibge !== null ? municipioDaUf(dados.estado, dados.cidade_ibge) : null;
  if (!nome) return { ok: false, erro: "Revise os campos destacados.", campos: { cidade: "Escolha a cidade da lista." } };
  return { ...dados, cidade: nome };
}

/** Cidades de uma UF, para o seletor do formulário (lista do IBGE). */
export async function listarCidades(uf: string): Promise<Array<[number, string]>> {
  await dbDaSessao("gerir_alunas");
  return municipiosDaUf(uf);
}

/** Consulta usada ao sair do campo CPF, antes de preencher o resto (RN-22). */
export async function verificarCpf(texto: string): Promise<AlunaExistente | null> {
  const { banco } = await dbDaSessao("gerir_alunas");
  if (!cpfValido(texto)) return null;
  return porCpf(banco, limparCpf(texto));
}

export async function criarAluna(entrada: EntradaAluna): Promise<ResultadoCriacao> {
  const { usuario, banco } = await dbDaSessao("gerir_alunas");
  const v = esquemaAluna.safeParse(entrada);
  if (!v.success) return errosDeCampo(v.error.issues);
  const dados = comMunicipioOficial(v.data);
  if ("ok" in dados) return dados;

  const resultado = await banco.transacao(async (): Promise<ResultadoCriacao> => {
    const existente = await porCpf(banco, dados.cpf);
    if (existente) return conflitoCpf(existente);
    const criada = await banco.aluna.create({ data: { ...dados, criado_por: usuario.id }, select: { id: true } });
    return { ok: true, id: criada.id };
  });

  if (resultado.ok) revalidatePath("/alunas");
  return resultado;
}

export async function editarAluna(id: number, entrada: EntradaAluna): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_alunas");
  const v = esquemaAluna.safeParse(entrada);
  if (!v.success) return errosDeCampo(v.error.issues);
  const dados = comMunicipioOficial(v.data);
  if ("ok" in dados) return dados;

  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const atual = await banco.aluna.findUnique({ where: { id }, select: { cancelado_em: true } });
    if (!atual) return { ok: false, erro: "Aluno não encontrado." };
    if (atual.cancelado_em) return { ok: false, erro: "Este cadastro foi cancelado e não pode mais ser alterado." };
    const existente = await porCpf(banco, dados.cpf);
    if (existente && existente.id !== id) return conflitoCpf(existente);
    await banco.aluna.update({ where: { id }, data: dados });
    return { ok: true };
  });

  if (resultado.ok) {
    revalidatePath("/alunas");
    revalidatePath(`/alunas/${id}`);
  }
  return resultado;
}

/** RN-86: cadastro feito por engano é cancelado com justificativa. */
export async function cancelarAluna(id: number, justificativa: string): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_alunas");
  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return { ok: false, erro: texto.error.issues[0]?.message ?? "Justificativa inválida." };

  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const atual = await banco.aluna.findUnique({ where: { id }, select: { cancelado_em: true } });
    if (!atual) return { ok: false, erro: "Aluno não encontrado." };
    if (atual.cancelado_em) return { ok: false, erro: "Este cadastro já foi cancelado." };
    // Contrato não pode ficar apontando para cadastro cancelado.
    const contratos = await banco.contrato.count({ where: { aluna_id: id, cancelado_em: null } });
    if (contratos > 0) {
      return {
        ok: false,
        erro: `Este aluno tem ${contratos === 1 ? "1 contrato" : `${contratos} contratos`}. Cancele o registro dos contratos antes de cancelar o cadastro.`,
      };
    }
    await banco.aluna.update({ where: { id }, data: { cancelado_em: new Date(), cancelamento_justificativa: texto.data } });
    return { ok: true };
  });

  if (resultado.ok) {
    revalidatePath("/alunas");
    revalidatePath(`/alunas/${id}`);
  }
  return resultado;
}

/**
 * Desfaz cancelamento feito por engano (decisão de 28/09/2026), com
 * justificativa. O CPF é único na tabela inteira e continua desta aluna.
 */
export async function reverterCancelamentoAluna(id: number, justificativa: string): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_alunas");
  const resultado = await reverterCancelamento({
    banco,
    justificativa,
    naoEncontrado: "Aluno não encontrado.",
    buscar: () => banco.aluna.findUnique({ where: { id }, select: { cancelado_em: true } }),
    limpar: () => banco.aluna.update({ where: { id }, data: DADOS_REVERSAO }),
  });
  if (resultado.ok) {
    revalidatePath("/alunas");
    revalidatePath(`/alunas/${id}`);
  }
  return resultado;
}
