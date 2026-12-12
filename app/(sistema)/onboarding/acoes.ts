"use server";

// Onboarding (RN-36 a RN-44). Permissão no servidor (RN-94); gravação pelo
// cliente auditado (RN-88).
import { revalidatePath } from "next/cache";
import { dbDaSessao } from "@/lib/auth/sessao";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { abrirPrimeiraFase } from "@/lib/fases/gravacao";
import { ITENS_ONBOARDING, prazoDeEntrega, type ItemOnboarding } from "@/lib/regras/onboarding";

type Resultado = { ok: true } | { ok: false; erro: string; campos?: Partial<Record<string, string>> };

const COLUNA: Record<ItemOnboarding, "cadastro_mfit_em" | "anamnese_em" | "fotos_em" | "contrato_assinado_em"> = {
  cadastro_mfit: "cadastro_mfit_em",
  anamnese: "anamnese_em",
  fotos: "fotos_em",
  contrato_assinado: "contrato_assinado_em",
};

function lerDataPassada(texto: string, rotulo: string): Date | string {
  const data = lerDiaCalendario(texto);
  if (!data) return `Informe ${rotulo}.`;
  if (data > hojeEmSaoPaulo()) return "Não pode ser uma data futura.";
  return data;
}

function caminhos(contratoId: number, alunaId: number) {
  revalidatePath(`/contratos/${contratoId}`);
  revalidatePath(`/alunas/${alunaId}`);
  revalidatePath("/alunas");
  revalidatePath("/onboarding");
  revalidatePath("/trocas");
}

/**
 * Marca (data) ou desmarca (null) um item do checklist (RN-36) e recalcula
 * o prazo de entrega (RN-37).
 */
export async function marcarItemOnboarding(contratoId: number, item: ItemOnboarding, texto: string | null): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_onboarding");
  if (!ITENS_ONBOARDING.includes(item)) return { ok: false, erro: "Item inválido." };
  let data: Date | null = null;
  if (texto !== null) {
    const lida = lerDataPassada(texto, "a data de conclusão");
    if (typeof lida === "string") return { ok: false, erro: lida, campos: { data: lida } };
    data = lida;
  }

  let alunaId = 0;
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const contrato = await banco.contrato.findUnique({
      where: { id: contratoId },
      select: { aluna_id: true, estado: true, cancelado_em: true, data_fechamento: true, onboarding: true },
    });
    if (!contrato || !contrato.onboarding) return { ok: false, erro: "Contrato não encontrado." };
    if (contrato.cancelado_em) return { ok: false, erro: "Contrato cancelado: o onboarding não pode ser alterado." };
    if (contrato.estado === "suspenso_inadimplencia") return { ok: false, erro: "Contrato suspenso por inadimplência: as trocas e o onboarding ficam bloqueados até a reativação." };
    if (contrato.estado !== "em_onboarding") return { ok: false, erro: "O onboarding já foi encerrado com a entrega do treino inicial." };
    if (data && data < contrato.data_fechamento) {
      return { ok: false, erro: "A conclusão não pode ser anterior ao fechamento da venda.", campos: { data: "Anterior ao fechamento da venda." } };
    }
    alunaId = contrato.aluna_id;

    const o = contrato.onboarding;
    const itens = {
      cadastro_mfit: o.cadastro_mfit_em,
      anamnese: o.anamnese_em,
      fotos: o.fotos_em,
      contrato_assinado: o.contrato_assinado_em,
      [item]: data,
    };
    await banco.onboarding.update({
      where: { id: o.id },
      data: { [COLUNA[item]]: data, prazo_entrega: prazoDeEntrega(itens) },
    });
    return { ok: true };
  });

  if (resultado.ok) caminhos(contratoId, alunaId);
  return resultado;
}

/**
 * RN-40: a entrega do treino inicial encerra o checklist, grava a data como
 * início da vigência (data_primeiro_treino, RN-28) e passa o contrato para
 * Ativo (RN-31). RN-41: registra a call, se o plano inclui. RN-44: entrega
 * fora do prazo é registrada, não impedida. RN-45: abre a Fase 1 nessa data,
 * com a previsão original de todas as fases (seção 18).
 */
export async function registrarEntregaTreinoInicial(
  contratoId: number,
  entrada: { data_entrega: string; data_call: string },
): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_onboarding");

  const entrega = lerDataPassada(entrada.data_entrega, "a data da entrega");
  if (typeof entrega === "string") return { ok: false, erro: "Revise os campos destacados.", campos: { data_entrega: entrega } };
  let call: Date | null = null;
  if (entrada.data_call) {
    const lida = lerDataPassada(entrada.data_call, "a data da call");
    if (typeof lida === "string") return { ok: false, erro: "Revise os campos destacados.", campos: { data_call: lida } };
    call = lida;
  }

  let alunaId = 0;
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const contrato = await banco.contrato.findUnique({
      where: { id: contratoId },
      select: {
        aluna_id: true,
        estado: true,
        cancelado_em: true,
        data_fechamento: true,
        inclui_call_entrega: true,
        duracao_meses: true,
        intervalo_troca_semanas: true,
        onboarding: { select: { id: true } },
      },
    });
    if (!contrato || !contrato.onboarding) return { ok: false, erro: "Contrato não encontrado." };
    if (contrato.cancelado_em) return { ok: false, erro: "Contrato cancelado." };
    if (contrato.estado === "suspenso_inadimplencia") return { ok: false, erro: "Contrato suspenso por inadimplência: as trocas e o onboarding ficam bloqueados até a reativação." };
    if (contrato.estado !== "em_onboarding") return { ok: false, erro: "A entrega do treino inicial já foi registrada." };
    if (entrega < contrato.data_fechamento) {
      return { ok: false, erro: "Revise os campos destacados.", campos: { data_entrega: "Anterior ao fechamento da venda." } };
    }
    if (call && !contrato.inclui_call_entrega) return { ok: false, erro: "O plano deste contrato não inclui call de entrega." };
    alunaId = contrato.aluna_id;

    await banco.contrato.update({ where: { id: contratoId }, data: { data_primeiro_treino: entrega, estado: "ativo" } });
    if (call) await banco.onboarding.update({ where: { id: contrato.onboarding.id }, data: { data_call_entrega: call } });
    await abrirPrimeiraFase(banco, usuario.id, { id: contratoId, ...contrato }, entrega);
    return { ok: true };
  });

  if (resultado.ok) caminhos(contratoId, alunaId);
  return resultado;
}
