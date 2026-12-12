"use server";

// Venda = contrato (RN-23). Permissão no servidor (RN-94); gravação pelo
// cliente auditado (RN-88). Condições do plano e quitação na origem são
// copiadas e congeladas na venda (RN-05; decisão de 28/09/2026). Cada parte
// do pagamento gera suas parcelas no Financeiro (RN-59 a RN-62).
import { revalidatePath } from "next/cache";
import { dbDaSessao } from "@/lib/auth/sessao";
import { esquemaJustificativa } from "@/lib/cadastro/esquemas";
import { DADOS_REVERSAO, reverterCancelamento } from "@/lib/cadastro/reverter";
import type { DbAuditado } from "@/lib/db";
import { abrirPrimeiraFase } from "@/lib/fases/gravacao";
import { cancelarParcelasDaParte, gerarParcelasDaParte, parteTemMovimento } from "@/lib/financeiro/gravacao";
import { formatarDiaCalendario, hojeEmSaoPaulo } from "@/lib/formatacao";
import { lerDiaCalendario } from "@/lib/regras/dia-calendario";
import { fimDaVigencia } from "@/lib/regras/fases";
import { criarEsquemaContrato, type EntradaContrato } from "./esquema";

type Erro = { ok: false; erro: string; campos?: Partial<Record<string, string>> };
type Resultado = { ok: true } | Erro;
type ResultadoCriacao = { ok: true; id: number } | Erro;

function errosDeCampo(issues: { path: PropertyKey[]; message: string }[]): Erro {
  const campos: Record<string, string> = {};
  for (const p of issues) campos[p.path.map(String).join(".")] ??= p.message;
  return { ok: false, erro: "Revise os campos destacados.", campos };
}

/** Formas ativas usadas nas partes; aponta a parte cuja forma não serve. */
async function formasValidas(banco: DbAuditado, ids: number[], aceitarMesmoInativa: Set<number> = new Set()) {
  const formas = await banco.formaPagamento.findMany({
    where: { id: { in: ids } },
    select: { id: true, quitacao_na_origem: true, ativo: true, cancelado_em: true },
  });
  const porId = new Map(formas.map((f) => [f.id, f]));
  const erros: Record<string, string> = {};
  ids.forEach((id, i) => {
    const f = porId.get(id);
    const usavel = f && !f.cancelado_em && (f.ativo || aceitarMesmoInativa.has(id));
    if (!usavel) erros[`partes.${i}.forma_pagamento_id`] = "Forma de pagamento inativa ou inexistente.";
  });
  return { porId, erros };
}

function caminhos(alunaId: number, contratoId?: number) {
  revalidatePath("/alunas");
  revalidatePath(`/alunas/${alunaId}`);
  revalidatePath("/financeiro");
  revalidatePath("/trocas");
  revalidatePath("/financeiro/vendas");
  revalidatePath("/trocas/visao-geral");
  revalidatePath("/comercial/indicadores");
  if (contratoId) revalidatePath(`/contratos/${contratoId}`);
}

/** RN-33: a renovação encerra o anterior como "Fim natural" (motivo da lista, RN-08). */
async function motivoFimNatural(banco: DbAuditado) {
  return banco.motivoSaida.findFirst({ where: { codigo: "fim_natural", cancelado_em: null }, select: { id: true } });
}

/** RN-18: com `leadId`, a venda é o "Fechou" do lead — sem redigitação. */
export async function criarContrato(alunaId: number, entrada: EntradaContrato, leadId: number | null = null): Promise<ResultadoCriacao> {
  return registrarVenda(alunaId, entrada, null, leadId);
}

/**
 * RN-33: renovação gera um contrato novo, vinculado ao anterior, que nunca é
 * editado. Decisões de 29/09/2026: o novo não passa pelo onboarding — nasce
 * Ativo com a Fase 1 na data do 1º treino informada; o anterior é encerrado
 * no próprio registro, como "Fim natural", nessa data.
 */
export async function renovarContrato(anteriorId: number, entrada: EntradaContrato, primeiroTreino: string): Promise<ResultadoCriacao> {
  const { banco } = await dbDaSessao("registrar_venda");
  const anterior = await banco.contrato.findUnique({ where: { id: anteriorId }, select: { aluna_id: true } });
  if (!anterior) return { ok: false, erro: "Contrato anterior não encontrado." };
  return registrarVenda(anterior.aluna_id, entrada, { anteriorId, primeiroTreino }, null);
}

async function registrarVenda(
  alunaId: number,
  entrada: EntradaContrato,
  renovacao: { anteriorId: number; primeiroTreino: string } | null,
  leadId: number | null,
): Promise<ResultadoCriacao> {
  const { usuario, banco } = await dbDaSessao("registrar_venda");

  const plano = await banco.plano.findFirst({
    where: { id: Number(entrada.plano_id) || -1, ativo: true, cancelado_em: null },
  });
  const esquema = criarEsquemaContrato((id) => (plano && id === plano.id ? plano.valor_padrao.toFixed(2) : null), { edicao: false });
  const v = esquema.safeParse(entrada);
  if (!v.success || !plano) return errosDeCampo(v.success ? [{ path: ["plano_id"], message: "Escolha um plano ativo." }] : v.error.issues);
  const d = v.data;

  const { porId, erros } = await formasValidas(banco, d.partes.map((p) => p.forma_pagamento_id));
  let primeiroTreino: Date | null = null;
  if (renovacao) {
    primeiroTreino = lerDiaCalendario(renovacao.primeiroTreino);
    if (!primeiroTreino) erros.data_primeiro_treino = "Informe a data do 1º treino do contrato novo.";
    else if (primeiroTreino > hojeEmSaoPaulo()) erros.data_primeiro_treino = "Não pode ser uma data futura.";
    else if (primeiroTreino < d.data_fechamento) erros.data_primeiro_treino = "Anterior ao fechamento da renovação.";
  }
  if (Object.keys(erros).length) return { ok: false, erro: "Revise os campos destacados.", campos: erros };

  let anteriorId: number | null = null;
  const resultado = await banco.transacao(async (): Promise<ResultadoCriacao> => {
    const aluna = await banco.aluna.findUnique({ where: { id: alunaId }, select: { cancelado_em: true } });
    if (!aluna || aluna.cancelado_em) return { ok: false, erro: "Aluno não encontrado ou com cadastro cancelado." };

    if (leadId) {
      const lead = await banco.lead.findUnique({ where: { id: leadId }, select: { estado: true, cancelado_em: true, aluna_id: true } });
      if (!lead || lead.cancelado_em) return { ok: false, erro: "Lead não encontrado." };
      if (lead.estado === "fechou" || lead.estado === "nao_fechou") return { ok: false, erro: "Este lead já saiu do funil (Ganho ou Perdido)." };
      if (lead.aluna_id !== null && lead.aluna_id !== alunaId) return { ok: false, erro: "O lead está vinculado a outro aluno." };
    }

    let fimNatural: { id: number } | null = null;
    if (renovacao) {
      const anterior = await banco.contrato.findUnique({
        where: { id: renovacao.anteriorId },
        select: {
          estado: true,
          cancelado_em: true,
          renovacoes: { where: { cancelado_em: null }, select: { id: true } },
          fases: { where: { cancelado_em: null }, orderBy: { numero: "desc" }, take: 1, select: { data_inicio: true } },
        },
      });
      if (!anterior || anterior.cancelado_em) return { ok: false, erro: "Contrato anterior não encontrado." };
      if (anterior.renovacoes.length > 0) return { ok: false, erro: "Este contrato já foi renovado." };
      if (anterior.estado !== "ativo") return { ok: false, erro: "Só um contrato ativo pode ser renovado." };
      const faseAtual = anterior.fases[0];
      if (faseAtual && primeiroTreino! <= faseAtual.data_inicio) {
        return {
          ok: false,
          erro: "Revise os campos destacados.",
          campos: { data_primeiro_treino: `Precisa ser depois do início da fase atual (${formatarDiaCalendario(faseAtual.data_inicio)}).` },
        };
      }
      fimNatural = await motivoFimNatural(banco);
      if (!fimNatural) return { ok: false, erro: 'O motivo de saída "Fim natural" não está cadastrado.' };
      anteriorId = renovacao.anteriorId;
    }

    const mesmoValor = plano.valor_padrao.equals(d.valor_vendido);
    const contrato = await banco.contrato.create({
      data: {
        aluna_id: alunaId,
        plano_id: plano.id,
        // RN-05: cópia congelada das condições do plano.
        plano_nome: plano.nome,
        plano_valor_padrao: plano.valor_padrao,
        duracao_meses: plano.duracao_meses,
        intervalo_troca_semanas: plano.intervalo_troca_semanas,
        avaliacoes_posturais_incluidas: plano.avaliacoes_posturais_incluidas,
        inclui_dieta: plano.inclui_dieta,
        inclui_call_entrega: plano.inclui_call_entrega,
        fotos_exigidas_onboarding: plano.fotos_exigidas_onboarding,
        valor_vendido: d.valor_vendido,
        valor_vendido_justificativa: mesmoValor ? null : d.valor_vendido_justificativa,
        data_fechamento: d.data_fechamento,
        data_primeiro_pagamento: d.data_primeiro_pagamento,
        // RN-31: nasce em onboarding; fica Ativo na entrega do treino inicial.
        // Renovação já nasce Ativa, com o 1º treino informado (decisão de 29/09/2026).
        estado: renovacao ? "ativo" : "em_onboarding",
        data_primeiro_treino: primeiroTreino,
        contrato_anterior_id: renovacao?.anteriorId ?? null,
        criado_por: usuario.id,
      },
      select: { id: true },
    });
    if (renovacao) {
      // RN-45: a Fase 1 nasce no 1º treino, com a previsão original (seção 18).
      await abrirPrimeiraFase(
        banco,
        usuario.id,
        { id: contrato.id, duracao_meses: plano.duracao_meses, intervalo_troca_semanas: plano.intervalo_troca_semanas },
        primeiroTreino!,
      );
      // RN-33, RN-34: o anterior encerra como Fim natural, na data do novo treino.
      await banco.contrato.update({
        where: { id: renovacao.anteriorId },
        data: { estado: "encerrado", data_encerramento: primeiroTreino, motivo_saida_id: fimNatural!.id, motivo_saida_justificativa: null },
      });
    } else {
      // RN-36: todo contrato novo abre o checklist de onboarding.
      await banco.onboarding.create({ data: { contrato_id: contrato.id, criado_por: usuario.id } });
    }
    if (leadId) {
      // RN-18: o lead fecha com o contrato gerado; a aluna fica vinculada.
      await banco.lead.update({
        where: { id: leadId },
        data: { estado: "fechou", contrato_id: contrato.id, aluna_id: alunaId, desfecho_em: d.data_fechamento },
      });
    }
    for (const [i, p] of d.partes.entries()) {
      const parte = await banco.contratoCondicaoPagamento.create({
        data: {
          contrato_id: contrato.id,
          forma_pagamento_id: p.forma_pagamento_id,
          quitacao_na_origem: porId.get(p.forma_pagamento_id)!.quitacao_na_origem,
          valor: p.valor,
          quantidade_parcelas: p.quantidade_parcelas,
          data_primeiro_vencimento: p.data_primeiro_vencimento,
          ordem: i + 1,
          criado_por: usuario.id,
        },
      });
      await gerarParcelasDaParte(banco, usuario.id, parte);
    }
    return { ok: true, id: contrato.id };
  });

  if (resultado.ok) {
    caminhos(alunaId, resultado.id);
    if (anteriorId) revalidatePath(`/contratos/${anteriorId}`);
    if (leadId) {
      revalidatePath("/comercial");
      revalidatePath(`/comercial/${leadId}`);
    }
  }
  return resultado;
}

/**
 * RN-09, RN-34: não renovação — encerra o contrato no fim da vigência, sem
 * multa, com motivo da lista (RN-08; "exige justificativa" pede o texto).
 * Só a partir do fim da vigência (decisão de 29/09/2026); saída antes disso
 * é rescisão (seção 10).
 */
export async function encerrarContrato(id: number, entrada: { data: string; motivo_saida_id: string; justificativa: string }): Promise<Resultado> {
  const { banco } = await dbDaSessao("registrar_venda");
  const campos: Record<string, string> = {};
  const data = lerDiaCalendario(entrada.data);
  if (!data) campos.data = "Informe a data do encerramento.";
  else if (data > hojeEmSaoPaulo()) campos.data = "Não pode ser uma data futura.";
  const motivoId = Number(entrada.motivo_saida_id);
  if (!Number.isInteger(motivoId) || motivoId <= 0) campos.motivo_saida_id = "Escolha o motivo.";
  const justificativa = entrada.justificativa.trim();
  if (justificativa.length > 1000) campos.justificativa = "Use até 1000 caracteres.";
  if (Object.keys(campos).length) return { ok: false, erro: "Revise os campos destacados.", campos };

  let alunaId = 0;
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const c = await banco.contrato.findUnique({
      where: { id },
      select: { aluna_id: true, estado: true, cancelado_em: true, data_primeiro_treino: true, duracao_meses: true, dias_pausados: true, dias_prorrogados: true },
    });
    if (!c || c.cancelado_em) return { ok: false, erro: "Contrato não encontrado." };
    if (c.estado !== "ativo" && c.estado !== "suspenso_inadimplencia" && c.estado !== "abandonado") {
      return { ok: false, erro: "Só contratos ativos, suspensos ou em abandono podem ser encerrados." };
    }
    if (!c.data_primeiro_treino) return { ok: false, erro: "Contrato sem vigência iniciada: saída antes do treino inicial é rescisão." };
    const fim = fimDaVigencia(c.data_primeiro_treino, c.duracao_meses, c.dias_pausados + c.dias_prorrogados);
    if (data! < fim) {
      return {
        ok: false,
        erro: "Revise os campos destacados.",
        campos: { data: `A vigência termina em ${formatarDiaCalendario(fim)}. Antes disso, a saída é rescisão.` },
      };
    }
    const motivo = await banco.motivoSaida.findUnique({ where: { id: motivoId }, select: { ativo: true, cancelado_em: true, exige_justificativa: true } });
    if (!motivo || !motivo.ativo || motivo.cancelado_em) {
      return { ok: false, erro: "Revise os campos destacados.", campos: { motivo_saida_id: "Motivo inativo ou inexistente." } };
    }
    if (motivo.exige_justificativa && !justificativa) {
      return { ok: false, erro: "Revise os campos destacados.", campos: { justificativa: "Este motivo exige justificativa." } };
    }
    alunaId = c.aluna_id;
    // Suspensão aberta termina junto com o contrato.
    await banco.suspensaoContrato.updateMany({ where: { contrato_id: id, fim: null, cancelado_em: null }, data: { fim: data!, justificativa_fim: "Contrato encerrado" } });
    await banco.abandono.updateMany({ where: { contrato_id: id, fim: null, cancelado_em: null }, data: { fim: data!, justificativa_fim: "Contrato encerrado" } });
    await banco.contrato.update({
      where: { id },
      data: { estado: "encerrado", data_encerramento: data!, motivo_saida_id: motivoId, motivo_saida_justificativa: justificativa || null },
    });
    return { ok: true };
  });

  if (resultado.ok) caminhos(alunaId, id);
  return resultado;
}

export async function editarContrato(id: number, entrada: EntradaContrato): Promise<Resultado> {
  const { usuario, banco } = await dbDaSessao("registrar_venda");

  const atual = await banco.contrato.findUnique({
    where: { id },
    include: { condicoes_pagamento: { where: { cancelado_em: null } } },
  });
  if (!atual) return { ok: false, erro: "Contrato não encontrado." };
  if (atual.cancelado_em) return { ok: false, erro: "Este contrato foi cancelado e não pode mais ser alterado." };

  // O plano não muda na edição; o padrão é o congelado na venda.
  const esquema = criarEsquemaContrato((pid) => (pid === atual.plano_id ? atual.plano_valor_padrao.toFixed(2) : null), { edicao: true });
  const v = esquema.safeParse({ ...entrada, plano_id: String(atual.plano_id) });
  if (!v.success) return errosDeCampo(v.error.issues);
  const d = v.data;

  // Parte existente pode manter sua forma mesmo que ela tenha sido inativada depois.
  const existentes = new Map(atual.condicoes_pagamento.map((c) => [c.id, c]));
  const formasJaUsadas = new Set(atual.condicoes_pagamento.map((c) => c.forma_pagamento_id));
  const { porId, erros } = await formasValidas(banco, d.partes.map((p) => p.forma_pagamento_id), formasJaUsadas);
  d.partes.forEach((p, i) => {
    if (p.id && !existentes.has(Number(p.id))) erros[`partes.${i}.valor`] = "Parte de pagamento não encontrada neste contrato.";
  });
  if (Object.keys(erros).length) return { ok: false, erro: "Revise os campos destacados.", campos: erros };

  // Parte que muda de valor, parcelas, vencimento ou forma tem as parcelas refeitas.
  const mudou = (anterior: (typeof atual.condicoes_pagamento)[number], p: (typeof d.partes)[number]) =>
    anterior.forma_pagamento_id !== p.forma_pagamento_id ||
    !anterior.valor.equals(p.valor) ||
    anterior.quantidade_parcelas !== p.quantidade_parcelas ||
    anterior.data_primeiro_vencimento.getTime() !== p.data_primeiro_vencimento.getTime();
  const idsNaEntrada = new Set(d.partes.filter((p) => p.id).map((p) => Number(p.id)));

  const resultado = await banco.transacao(
    async (): Promise<Resultado> => {
      // Parte com baixa no Financeiro não se refaz nem se retira: estorna-se antes (RN-72).
      const bloqueios: Record<string, string> = {};
      for (const [i, p] of d.partes.entries()) {
        const anterior = p.id ? existentes.get(Number(p.id)) : undefined;
        if (anterior && mudou(anterior, p) && (await parteTemMovimento(banco, anterior.id))) {
          bloqueios[`partes.${i}.valor`] = "Esta parte já tem baixa no Financeiro: estorne a baixa antes de alterá-la.";
        }
      }
      for (const c of atual.condicoes_pagamento) {
        if (!idsNaEntrada.has(c.id) && (await parteTemMovimento(banco, c.id))) {
          return { ok: false, erro: "Uma parte retirada já tem baixa no Financeiro: estorne a baixa antes de retirá-la." };
        }
      }
      if (Object.keys(bloqueios).length) return { ok: false, erro: "Revise os campos destacados.", campos: bloqueios };

      const agora = new Date();
      const motivoParcelas = `Venda alterada: ${d.motivo_alteracao}`;
      const mesmoValor = atual.plano_valor_padrao.equals(d.valor_vendido);
      await banco.contrato.update({
        where: { id },
        data: {
          valor_vendido: d.valor_vendido,
          valor_vendido_justificativa: mesmoValor ? null : d.valor_vendido_justificativa,
          data_fechamento: d.data_fechamento,
          data_primeiro_pagamento: d.data_primeiro_pagamento,
        },
      });

      const mantidas = new Set<number>();
      for (const [i, p] of d.partes.entries()) {
        const forma = porId.get(p.forma_pagamento_id)!;
        if (p.id) {
          const anterior = existentes.get(Number(p.id))!;
          mantidas.add(anterior.id);
          const refazer = mudou(anterior, p);
          const atualizada = await banco.contratoCondicaoPagamento.update({
            where: { id: anterior.id },
            data: {
              forma_pagamento_id: p.forma_pagamento_id,
              // Troca de forma recongela a quitação; mesma forma mantém a da venda.
              quitacao_na_origem: anterior.forma_pagamento_id === p.forma_pagamento_id ? anterior.quitacao_na_origem : forma.quitacao_na_origem,
              valor: p.valor,
              quantidade_parcelas: p.quantidade_parcelas,
              data_primeiro_vencimento: p.data_primeiro_vencimento,
              ordem: i + 1,
            },
          });
          if (refazer) {
            await cancelarParcelasDaParte(banco, anterior.id, motivoParcelas, agora);
            await gerarParcelasDaParte(banco, usuario.id, atualizada);
          }
        } else {
          const nova = await banco.contratoCondicaoPagamento.create({
            data: {
              contrato_id: id,
              forma_pagamento_id: p.forma_pagamento_id,
              quitacao_na_origem: forma.quitacao_na_origem,
              valor: p.valor,
              quantidade_parcelas: p.quantidade_parcelas,
              data_primeiro_vencimento: p.data_primeiro_vencimento,
              ordem: i + 1,
              criado_por: usuario.id,
            },
          });
          await gerarParcelasDaParte(banco, usuario.id, nova);
        }
      }
      // RN-86: parte retirada é cancelada, nunca excluída.
      const retiradas = atual.condicoes_pagamento.filter((c) => !mantidas.has(c.id)).map((c) => c.id);
      if (retiradas.length) {
        await banco.contratoCondicaoPagamento.updateMany({
          where: { id: { in: retiradas } },
          data: { cancelado_em: agora, cancelamento_justificativa: `Retirada na alteração da venda: ${d.motivo_alteracao}` },
        });
        for (const parteId of retiradas) await cancelarParcelasDaParte(banco, parteId, motivoParcelas, agora);
      }
      return { ok: true };
    },
    { justificativa: d.motivo_alteracao },
  );

  if (resultado.ok) caminhos(atual.aluna_id, id);
  return resultado;
}

/** RN-35: contrato lançado errado é cancelado com justificativa; as partes do pagamento vão junto. */
export async function cancelarContrato(id: number, justificativa: string): Promise<Resultado> {
  const { banco } = await dbDaSessao("registrar_venda");
  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return { ok: false, erro: texto.error.issues[0]?.message ?? "Justificativa inválida." };

  let alunaId = 0;
  let leadReaberto: number | null = null;
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const atual = await banco.contrato.findUnique({
      where: { id },
      select: { cancelado_em: true, aluna_id: true, contrato_anterior_id: true, renovacoes: { where: { cancelado_em: null }, select: { id: true } } },
    });
    if (!atual) return { ok: false, erro: "Contrato não encontrado." };
    if (atual.cancelado_em) return { ok: false, erro: "Este contrato já foi cancelado." };
    if (atual.renovacoes.length > 0) return { ok: false, erro: "Este contrato foi renovado: cancele antes o registro da renovação." };
    const partes = await banco.contratoCondicaoPagamento.findMany({ where: { contrato_id: id, cancelado_em: null }, select: { id: true } });
    for (const p of partes) {
      if (await parteTemMovimento(banco, p.id)) {
        return { ok: false, erro: "Há baixas registradas no Financeiro: estorne as baixas antes de cancelar o registro." };
      }
    }
    alunaId = atual.aluna_id;
    // Mesmo instante no contrato e nas partes: é o que a reversão usa para
    // restaurar exatamente as partes canceladas junto com ele.
    const agora = new Date();
    await banco.contrato.update({ where: { id }, data: { cancelado_em: agora, cancelamento_justificativa: texto.data } });
    await banco.contratoCondicaoPagamento.updateMany({
      where: { contrato_id: id, cancelado_em: null },
      data: { cancelado_em: agora, cancelamento_justificativa: `Contrato cancelado: ${texto.data}` },
    });
    await banco.recebimento.updateMany({
      where: { cancelado_em: null, parcela: { contrato_id: id, cancelado_em: null } },
      data: { cancelado_em: agora, cancelamento_justificativa: `Contrato cancelado: ${texto.data}` },
    });
    await banco.parcela.updateMany({
      where: { contrato_id: id, cancelado_em: null },
      data: { cancelado_em: agora, cancelamento_justificativa: `Contrato cancelado: ${texto.data}` },
    });
    // Renovação lançada por engano: o anterior, encerrado por ela, volta a ficar ativo.
    if (atual.contrato_anterior_id) {
      await banco.contrato.update({
        where: { id: atual.contrato_anterior_id },
        data: { estado: "ativo", data_encerramento: null, motivo_saida_id: null, motivo_saida_justificativa: null },
      });
    }
    // Decisão de 30/11/2026: o lead que fechou com esta venda volta ao funil,
    // na etapa em que estava (follow-up, call realizada, call agendada ou
    // novo), para registrar o desfecho certo. A aluna continua vinculada a ele.
    const lead = await banco.lead.findUnique({
      where: { contrato_id: id },
      select: { id: true, call_realizada_em: true, call_agendada_para: true, followup_inicio: true, followup_proximo: true },
    });
    if (lead) {
      await banco.lead.update({
        where: { id: lead.id },
        data: {
          estado: lead.followup_inicio && lead.followup_proximo ? "follow_up" : lead.call_realizada_em ? "call_realizada" : lead.call_agendada_para ? "call_agendada" : "novo",
          contrato_id: null,
          desfecho_em: null,
        },
      });
      leadReaberto = lead.id;
    }
    return { ok: true };
  });

  if (resultado.ok) {
    caminhos(alunaId, id);
    if (leadReaberto) {
      revalidatePath("/comercial");
      revalidatePath(`/comercial/${leadReaberto}`);
    }
  }
  return resultado;
}

/** Desfaz cancelamento feito por engano, com justificativa; restaura as partes canceladas junto. */
export async function reverterCancelamentoContrato(id: number, justificativa: string): Promise<Resultado> {
  const { banco } = await dbDaSessao("registrar_venda");
  const contrato = await banco.contrato.findUnique({
    where: { id },
    select: { aluna_id: true, cancelado_em: true, contrato_anterior_id: true, data_primeiro_treino: true, data_fechamento: true, aluna: { select: { cancelado_em: true } } },
  });
  // O lead que o cancelamento reabriu: a auditoria guarda o contrato que ele perdeu.
  const registroLead = await banco.auditoria.findFirst({
    where: { tabela: "leads", campo: "contrato_id", valor_anterior: String(id) },
    orderBy: { data_hora: "desc" },
    select: { registro_id: true },
  });
  const leadReaberto = registroLead
    ? await banco.lead.findUnique({ where: { id: registroLead.registro_id }, select: { id: true, estado: true, contrato_id: true, cancelado_em: true } })
    : null;
  const religarLead = leadReaberto && !leadReaberto.cancelado_em && leadReaberto.contrato_id === null && leadReaberto.estado !== "nao_fechou" ? leadReaberto : null;
  const resultado = await reverterCancelamento({
    banco,
    justificativa,
    naoEncontrado: "Contrato não encontrado.",
    buscar: () => banco.contrato.findUnique({ where: { id }, select: { cancelado_em: true } }),
    conflito: async () => {
      if (contrato?.aluna.cancelado_em) return "O cadastro do aluno está cancelado. Reverta o cadastro antes.";
      if (contrato?.contrato_anterior_id) {
        const anterior = await banco.contrato.findUnique({
          where: { id: contrato.contrato_anterior_id },
          select: { estado: true, renovacoes: { where: { cancelado_em: null }, select: { id: true } } },
        });
        if (anterior?.renovacoes.length) return "O contrato anterior já tem outra renovação registrada.";
        if (anterior?.estado !== "ativo") return "O contrato anterior não está mais ativo.";
      }
      return null;
    },
    limpar: async () => {
      await banco.contrato.update({ where: { id }, data: DADOS_REVERSAO });
      if (contrato?.cancelado_em) {
        await banco.contratoCondicaoPagamento.updateMany({
          where: { contrato_id: id, cancelado_em: contrato.cancelado_em },
          data: DADOS_REVERSAO,
        });
        // Parcelas e recebimentos cancelados junto com o contrato voltam também.
        await banco.parcela.updateMany({ where: { contrato_id: id, cancelado_em: contrato.cancelado_em }, data: DADOS_REVERSAO });
        await banco.recebimento.updateMany({
          where: { cancelado_em: contrato.cancelado_em, parcela: { contrato_id: id } },
          data: DADOS_REVERSAO,
        });
      }
      // Lead reaberto pelo cancelamento volta a "Fechou" com este contrato
      // (se, nesse meio tempo, não teve outro desfecho).
      if (religarLead && contrato) {
        await banco.lead.update({
          where: { id: religarLead.id },
          data: { estado: "fechou", contrato_id: id, aluna_id: contrato.aluna_id, desfecho_em: contrato.data_fechamento },
        });
      }
      // Renovação restaurada: o anterior volta a ser encerrado por ela (RN-33).
      if (contrato?.contrato_anterior_id && contrato.data_primeiro_treino) {
        const fimNatural = await motivoFimNatural(banco);
        if (fimNatural) {
          await banco.contrato.update({
            where: { id: contrato.contrato_anterior_id },
            data: { estado: "encerrado", data_encerramento: contrato.data_primeiro_treino, motivo_saida_id: fimNatural.id, motivo_saida_justificativa: null },
          });
        }
      }
    },
  });
  if (resultado.ok && contrato) {
    caminhos(contrato.aluna_id, id);
    if (religarLead) {
      revalidatePath("/comercial");
      revalidatePath(`/comercial/${religarLead.id}`);
    }
  }
  return resultado;
}

/**
 * RN-85: abandono é estado, não cancelamento — marcação manual, com data e
 * justificativa. O contrato segue válido: vigência e parcelas continuam; as
 * trocas saem da fila (decisão de 30/09/2026). Pausado não entra: tem motivo.
 */
export async function marcarAbandono(id: number, entrada: { data: string; justificativa: string }): Promise<Resultado> {
  const { banco, usuario } = await dbDaSessao("gerir_alunas");
  const campos: Record<string, string> = {};
  const data = lerDiaCalendario(entrada.data);
  if (!data) campos.data = "Informe a data em que o abandono foi constatado.";
  else if (data > hojeEmSaoPaulo()) campos.data = "Não pode ser uma data futura.";
  const texto = esquemaJustificativa.safeParse(entrada.justificativa);
  if (!texto.success) campos.justificativa = texto.error.issues[0]?.message ?? "Justificativa inválida.";
  if (Object.keys(campos).length) return { ok: false, erro: "Revise os campos destacados.", campos };

  let alunaId = 0;
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const c = await banco.contrato.findUnique({ where: { id }, select: { aluna_id: true, estado: true, cancelado_em: true, data_fechamento: true } });
    if (!c || c.cancelado_em) return { ok: false, erro: "Contrato não encontrado." };
    if (c.estado !== "ativo" && c.estado !== "em_onboarding" && c.estado !== "suspenso_inadimplencia") {
      return { ok: false, erro: "Só contratos em onboarding, ativos ou suspensos podem ser marcados como abandono." };
    }
    if (data! < c.data_fechamento) return { ok: false, erro: "Revise os campos destacados.", campos: { data: "Anterior ao fechamento da venda." } };
    alunaId = c.aluna_id;
    await banco.abandono.create({ data: { contrato_id: id, inicio: data!, justificativa: texto.data!, estado_anterior: c.estado, criado_por: usuario.id } });
    await banco.contrato.update({ where: { id }, data: { estado: "abandonado" } });
    return { ok: true };
  });

  if (resultado.ok) caminhos(alunaId, id);
  return resultado;
}

/** A aluna voltou: o contrato retorna ao estado de antes do abandono (decisão de 30/09/2026). */
export async function registrarVoltaAbandono(id: number, entrada: { data: string; justificativa: string }): Promise<Resultado> {
  const { banco } = await dbDaSessao("gerir_alunas");
  const campos: Record<string, string> = {};
  const data = lerDiaCalendario(entrada.data);
  if (!data) campos.data = "Informe a data da volta.";
  else if (data > hojeEmSaoPaulo()) campos.data = "Não pode ser uma data futura.";
  const texto = esquemaJustificativa.safeParse(entrada.justificativa);
  if (!texto.success) campos.justificativa = texto.error.issues[0]?.message ?? "Justificativa inválida.";
  if (Object.keys(campos).length) return { ok: false, erro: "Revise os campos destacados.", campos };

  let alunaId = 0;
  const resultado = await banco.transacao(async (): Promise<Resultado> => {
    const c = await banco.contrato.findUnique({ where: { id }, select: { aluna_id: true, estado: true, cancelado_em: true } });
    if (!c || c.cancelado_em) return { ok: false, erro: "Contrato não encontrado." };
    const aberto = await banco.abandono.findFirst({ where: { contrato_id: id, fim: null, cancelado_em: null } });
    if (c.estado !== "abandonado" || !aberto) return { ok: false, erro: "Este contrato não está em abandono." };
    if (data! < aberto.inicio) return { ok: false, erro: "Revise os campos destacados.", campos: { data: "Anterior à data do abandono." } };
    alunaId = c.aluna_id;
    await banco.abandono.update({ where: { id: aberto.id }, data: { fim: data!, justificativa_fim: texto.data! } });
    await banco.contrato.update({ where: { id }, data: { estado: aberto.estado_anterior } });
    return { ok: true };
  });

  if (resultado.ok) caminhos(alunaId, id);
  return resultado;
}

// ---------------------------------------------------------------------------
// Prorrogação manual da vigência (decisão do usuário, 10/12/2026). A vigência
// é fixa (RN-04); esta é a exceção registrada, com justificativa e auditoria.
// Só estende o fim do contrato: não mexe no relógio das fases nem na previsão
// original. O total válido fica em contratos.dias_prorrogados.
// ---------------------------------------------------------------------------

const PODE_PRORROGAR = ["ativo", "pausado", "suspenso_inadimplencia", "abandonado"] as const;

export async function prorrogarVigencia(id: number, entrada: { dias: string; justificativa: string }): Promise<Resultado> {
  const { usuario, banco } = await dbDaSessao("registrar_venda");
  const campos: Record<string, string> = {};
  const dias = Number(entrada.dias);
  if (!Number.isInteger(dias) || dias < 1 || dias > 365) campos.dias = "Informe de 1 a 365 dias.";
  const texto = esquemaJustificativa.safeParse(entrada.justificativa);
  if (!texto.success) campos.justificativa = texto.error.issues[0]!.message;
  if (Object.keys(campos).length) return { ok: false, erro: "Revise os campos destacados.", campos };

  let alunaId = 0;
  const r = await banco.transacao(async (): Promise<Resultado> => {
    const c = await banco.contrato.findUnique({ where: { id }, select: { aluna_id: true, estado: true, cancelado_em: true, data_primeiro_treino: true } });
    if (!c || c.cancelado_em) return { ok: false, erro: "Contrato não encontrado." };
    if (!c.data_primeiro_treino) return { ok: false, erro: "A vigência ainda não começou: só depois da entrega do treino inicial." };
    if (!(PODE_PRORROGAR as readonly string[]).includes(c.estado)) return { ok: false, erro: "Só contratos em andamento podem ser prorrogados." };
    alunaId = c.aluna_id;
    await banco.prorrogacao.create({ data: { contrato_id: id, dias, justificativa: texto.data!, criado_por: usuario.id } });
    await banco.contrato.update({ where: { id }, data: { dias_prorrogados: { increment: dias } } });
    return { ok: true };
  });
  if (r.ok) caminhos(alunaId, id);
  return r;
}

/** Prorrogação lançada por engano: cancela (RN-86) e devolve os dias. */
export async function cancelarProrrogacao(prorrogacaoId: number, justificativa: string): Promise<Resultado> {
  const { usuario, banco } = await dbDaSessao("registrar_venda");
  const texto = esquemaJustificativa.safeParse(justificativa);
  if (!texto.success) return { ok: false, erro: "Revise os campos destacados.", campos: { justificativa: texto.error.issues[0]!.message } };
  let alunaId = 0;
  let contratoId = 0;
  const r = await banco.transacao(async (): Promise<Resultado> => {
    const p = await banco.prorrogacao.findUnique({ where: { id: prorrogacaoId }, select: { dias: true, cancelado_em: true, contrato_id: true, contrato: { select: { aluna_id: true, dias_prorrogados: true } } } });
    if (!p || p.cancelado_em) return { ok: false, erro: "Prorrogação não encontrada ou já cancelada." };
    alunaId = p.contrato.aluna_id;
    contratoId = p.contrato_id;
    await banco.prorrogacao.update({ where: { id: prorrogacaoId }, data: { cancelado_em: new Date(), cancelado_por: usuario.id, cancelamento_justificativa: texto.data } });
    await banco.contrato.update({ where: { id: p.contrato_id }, data: { dias_prorrogados: Math.max(0, p.contrato.dias_prorrogados - p.dias) } });
    return { ok: true };
  });
  if (r.ok) caminhos(alunaId, contratoId);
  return r;
}
