"use server";

// Saídas (04/12/2026). Permissão no servidor (RN-94); gravação pelo cliente
// auditado (RN-88); nada se exclui (RN-86): cancela com justificativa.
import { revalidatePath } from "next/cache";
import { dbDaSessao } from "@/lib/auth/sessao";
import { esquemaJustificativa } from "@/lib/cadastro/esquemas";
import { db } from "@/lib/db";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { inicioDoMes, vencimentoNoMes } from "@/lib/regras/despesas";
import { lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { camposComErro, esquemaFixa, esquemaSaida, type EntradaFixa, type EntradaSaida } from "./esquema";
import { garantirLancamentosFixos } from "./gerar";
import type { Resultado } from "./tipos";

const PERMISSAO = "gerir_financeiro";

function revalidar() {
  revalidatePath("/financeiro/saidas");
  revalidatePath("/financeiro/fluxo");
  revalidatePath("/");
}

async function categoriaValida(id: number) {
  const c = await db.categoriaDespesa.findUnique({ where: { id }, select: { ativo: true, cancelado_em: true } });
  return c !== null && c.ativo && c.cancelado_em === null;
}

// ---------------------------------------------------------------------------
// Lançamentos
// ---------------------------------------------------------------------------

export async function criarSaida(entrada: EntradaSaida): Promise<Resultado> {
  const { usuario, banco } = await dbDaSessao(PERMISSAO);
  const v = esquemaSaida.safeParse(entrada);
  if (!v.success) return { ok: false, erro: "Revise os campos destacados.", campos: camposComErro(v.error) };
  if (!(await categoriaValida(v.data.categoria_id))) return { ok: false, erro: "Revise os campos destacados.", campos: { categoria_id: "Escolha uma categoria ativa." } };
  if (v.data.pago_em && v.data.pago_em > hojeEmSaoPaulo()) return { ok: false, erro: "Revise os campos destacados.", campos: { pago_em: "Não pode ser uma data futura." } };
  await banco.despesa.create({ data: { ...v.data, criado_por: usuario.id } });
  revalidar();
  return { ok: true };
}

export async function editarSaida(id: number, entrada: EntradaSaida): Promise<Resultado> {
  const { banco } = await dbDaSessao(PERMISSAO);
  const atual = await banco.despesa.findUnique({ where: { id }, select: { cancelado_em: true } });
  if (!atual || atual.cancelado_em) return { ok: false, erro: "Lançamento não encontrado ou cancelado." };
  const v = esquemaSaida.safeParse(entrada);
  if (!v.success) return { ok: false, erro: "Revise os campos destacados.", campos: camposComErro(v.error) };
  if (!(await categoriaValida(v.data.categoria_id))) return { ok: false, erro: "Revise os campos destacados.", campos: { categoria_id: "Escolha uma categoria ativa." } };
  if (v.data.pago_em && v.data.pago_em > hojeEmSaoPaulo()) return { ok: false, erro: "Revise os campos destacados.", campos: { pago_em: "Não pode ser uma data futura." } };
  await banco.despesa.update({ where: { id }, data: v.data });
  revalidar();
  return { ok: true };
}

/** Pagamento manual: marca a data em que foi pago. */
export async function marcarComoPaga(id: number, data: string): Promise<Resultado> {
  const { banco } = await dbDaSessao(PERMISSAO);
  const dia = lerDiaCalendario(data);
  if (!dia) return { ok: false, erro: "Revise os campos destacados.", campos: { data: "Informe a data do pagamento." } };
  if (dia > hojeEmSaoPaulo()) return { ok: false, erro: "Revise os campos destacados.", campos: { data: "Não pode ser uma data futura." } };
  const atual = await banco.despesa.findUnique({ where: { id }, select: { cancelado_em: true, pago_em: true } });
  if (!atual || atual.cancelado_em) return { ok: false, erro: "Lançamento não encontrado ou cancelado." };
  await banco.despesa.update({ where: { id }, data: { pago_em: dia } });
  revalidar();
  return { ok: true };
}

/** Desfaz o "marcar como pago" (registrado por engano). */
export async function desmarcarPagamento(id: number): Promise<Resultado> {
  const { banco } = await dbDaSessao(PERMISSAO);
  const atual = await banco.despesa.findUnique({ where: { id }, select: { cancelado_em: true, pago_em: true } });
  if (!atual || atual.cancelado_em || !atual.pago_em) return { ok: false, erro: "Não há pagamento para desfazer." };
  await banco.despesa.update({ where: { id }, data: { pago_em: null } });
  revalidar();
  return { ok: true };
}

export async function cancelarSaida(id: number, justificativa: string): Promise<Resultado> {
  const { usuario, banco } = await dbDaSessao(PERMISSAO);
  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return { ok: false, erro: "Revise os campos destacados.", campos: { justificativa: texto.error.issues[0]!.message } };
  const atual = await banco.despesa.findUnique({ where: { id }, select: { cancelado_em: true } });
  if (!atual || atual.cancelado_em) return { ok: false, erro: "Lançamento não encontrado ou já cancelado." };
  await banco.despesa.update({ where: { id }, data: { cancelado_em: new Date(), cancelado_por: usuario.id, cancelamento_justificativa: texto.data } });
  revalidar();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Despesas fixas
// ---------------------------------------------------------------------------

export async function criarFixa(entrada: EntradaFixa): Promise<Resultado> {
  const { usuario, banco } = await dbDaSessao(PERMISSAO);
  const v = esquemaFixa.safeParse(entrada);
  if (!v.success) return { ok: false, erro: "Revise os campos destacados.", campos: camposComErro(v.error) };
  if (!(await categoriaValida(v.data.categoria_id))) return { ok: false, erro: "Revise os campos destacados.", campos: { categoria_id: "Escolha uma categoria ativa." } };
  await banco.despesaFixa.create({ data: { ...v.data, criado_por: usuario.id } });
  await garantirLancamentosFixos(hojeEmSaoPaulo());
  revalidar();
  return { ok: true };
}

/**
 * Editar a fixa vale para os meses ainda não gerados e para os lançamentos
 * dela que vencem de hoje em diante e ainda não foram pagos. O que já passou
 * ou já foi pago fica como está.
 */
export async function editarFixa(id: number, entrada: EntradaFixa): Promise<Resultado> {
  const { banco } = await dbDaSessao(PERMISSAO);
  const atual = await banco.despesaFixa.findUnique({ where: { id }, select: { cancelado_em: true, inicio: true } });
  if (!atual || atual.cancelado_em) return { ok: false, erro: "Despesa fixa não encontrada ou cancelada." };
  const v = esquemaFixa.safeParse(entrada);
  if (!v.success) return { ok: false, erro: "Revise os campos destacados.", campos: camposComErro(v.error) };
  if (!(await categoriaValida(v.data.categoria_id))) return { ok: false, erro: "Revise os campos destacados.", campos: { categoria_id: "Escolha uma categoria ativa." } };
  const hoje = hojeEmSaoPaulo();
  // O primeiro mês não muda depois de criada (os lançamentos já existem).
  const { inicio: _inicio, ...dados } = v.data;
  void _inicio;
  const futuros = await banco.despesa.findMany({
    where: { despesa_fixa_id: id, cancelado_em: null, pago_em: null, vencimento: { gte: hoje } },
    select: { id: true, competencia: true },
  });
  await banco.transacao(async () => {
    await banco.despesaFixa.update({ where: { id }, data: dados });
    for (const l of futuros) {
      await banco.despesa.update({
        where: { id: l.id },
        data: {
          descricao: dados.descricao,
          categoria_id: dados.categoria_id,
          valor: dados.valor,
          forma: dados.forma,
          pagamento_automatico: dados.pagamento_automatico,
          vencimento: vencimentoNoMes(l.competencia!, dados.dia_vencimento),
        },
      });
    }
  });
  revalidar();
  return { ok: true };
}

/**
 * Encerrar: `ultimoMes` (yyyy-mm) é o último mês com lançamento. Os meses
 * seguintes já gerados e não pagos são cancelados.
 */
export async function encerrarFixa(id: number, ultimoMes: string): Promise<Resultado> {
  const { usuario, banco } = await dbDaSessao(PERMISSAO);
  if (!/^\d{4}-\d{2}$/.test(ultimoMes)) return { ok: false, erro: "Revise os campos destacados.", campos: { mes: "Informe o último mês." } };
  const fim = new Date(`${ultimoMes}-01T00:00:00Z`);
  const atual = await banco.despesaFixa.findUnique({ where: { id }, select: { cancelado_em: true, inicio: true } });
  if (!atual || atual.cancelado_em) return { ok: false, erro: "Despesa fixa não encontrada ou cancelada." };
  if (fim < inicioDoMes(atual.inicio)) return { ok: false, erro: "Revise os campos destacados.", campos: { mes: "Não pode ser antes do primeiro mês." } };
  const sobrando = await banco.despesa.findMany({
    where: { despesa_fixa_id: id, cancelado_em: null, pago_em: null, competencia: { gt: fim } },
    select: { id: true },
  });
  await banco.transacao(async () => {
    await banco.despesaFixa.update({ where: { id }, data: { fim } });
    for (const l of sobrando) {
      await banco.despesa.update({
        where: { id: l.id },
        data: { cancelado_em: new Date(), cancelado_por: usuario.id, cancelamento_justificativa: `Despesa fixa encerrada em ${ultimoMes.slice(5)}/${ultimoMes.slice(0, 4)}.` },
      });
    }
  });
  revalidar();
  return { ok: true };
}

/** Volta a gerar todo mês (remove o fim). Meses cancelados no encerramento não voltam. */
export async function reabrirFixa(id: number): Promise<Resultado> {
  const { banco } = await dbDaSessao(PERMISSAO);
  const atual = await banco.despesaFixa.findUnique({ where: { id }, select: { cancelado_em: true, fim: true } });
  if (!atual || atual.cancelado_em || !atual.fim) return { ok: false, erro: "Esta despesa fixa não está encerrada." };
  await banco.despesaFixa.update({ where: { id }, data: { fim: null } });
  await garantirLancamentosFixos(hojeEmSaoPaulo());
  revalidar();
  return { ok: true };
}
