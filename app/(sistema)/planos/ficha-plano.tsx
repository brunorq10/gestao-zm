"use client";

import Decimal from "decimal.js";
import { AvisoCancelado, DadosFicha, FichaCadastro } from "@/components/cadastro/ficha-cadastro";
import { SituacaoRegistro } from "@/components/cadastro/situacao-registro";
import { formatarMoeda } from "@/lib/formatacao";
import { DIAS_POR_MES, diasDoIntervalo } from "@/lib/regras/fases";
import { valorParaCampo } from "@/lib/regras/moeda";
import { alterarAtivacaoPlano, cancelarPlano, reverterCancelamentoPlano } from "./acoes";
import { FormularioPlano } from "./formulario-plano";
import type { PlanoLinha } from "./tipos";

const simNao = (v: boolean) => (v ? "Sim" : "Não");

export function FichaPlano({ plano, podeEditar, aoFechar }: { plano: PlanoLinha; podeEditar: boolean; aoFechar: () => void }) {
  return (
    <FichaCadastro
      titulo={plano.nome}
      registroId={plano.id}
      tabelaHistorico="planos"
      ativo={plano.ativo}
      cancelado={plano.cancelado_em !== null}
      podeEditar={podeEditar}
      aoFechar={aoFechar}
      textos={{
        editar: "Editar plano",
        inativar: "Inativar plano",
        reativar: "Reativar plano",
        cancelar: "Cancelar registro do plano",
        historico: "Histórico do plano",
        explicacaoInativar: "O plano deixa de aparecer para novas vendas. Contratos já feitos com ele não mudam.",
        explicacaoReativar: "O plano volta a aparecer para novas vendas.",
        explicacaoCancelar:
          "Nada é excluído: o plano fica visível como cancelado, com esta justificativa, e não pode mais ser alterado.",
        dicaCancelar: "Use só para plano lançado por engano. Para plano que saiu de linha, use Inativar.",
        sucessoInativar: "Plano inativado.",
        sucessoReativar: "Plano reativado.",
        sucessoCancelar: "Registro do plano cancelado.",
        sucessoReverter: "Cancelamento do plano revertido.",
      }}
      dados={
        <div className="flex flex-col gap-3">
          {plano.cancelado_em && <AvisoCancelado quando={plano.cancelado_em} justificativa={plano.cancelamento_justificativa} />}
          <DadosFicha
            itens={[
              { rotulo: "Situação", valor: <SituacaoRegistro ativo={plano.ativo} cancelado={plano.cancelado_em !== null} /> },
              { rotulo: "Valor padrão", valor: formatarMoeda(new Decimal(plano.valor_padrao)) },
              { rotulo: "Duração", valor: `${plano.duracao_meses} ${plano.duracao_meses === 1 ? "mês" : "meses"} (${plano.duracao_meses * DIAS_POR_MES} dias)` },
              { rotulo: "Troca de treino", valor: `a cada ${plano.intervalo_troca_semanas} semanas (${diasDoIntervalo(plano.intervalo_troca_semanas)} dias)` },
              { rotulo: "Avaliações posturais", valor: String(plano.avaliacoes_posturais_incluidas) },
              { rotulo: "Fotos no onboarding", valor: String(plano.fotos_exigidas_onboarding) },
              { rotulo: "Inclui dieta", valor: simNao(plano.inclui_dieta) },
              { rotulo: "Call de entrega", valor: simNao(plano.inclui_call_entrega) },
              { rotulo: "Bônus", valor: plano.bonus ?? "—", largo: true },
            ]}
          />
        </div>
      }
      formulario={({ aoConcluir, aoVoltar }) => (
        <FormularioPlano
          id={plano.id}
          inicial={{
            nome: plano.nome,
            duracao_meses: String(plano.duracao_meses),
            valor_padrao: valorParaCampo(plano.valor_padrao),
            intervalo_troca_semanas: String(plano.intervalo_troca_semanas),
            avaliacoes_posturais_incluidas: String(plano.avaliacoes_posturais_incluidas),
            inclui_dieta: plano.inclui_dieta,
            inclui_call_entrega: plano.inclui_call_entrega,
            fotos_exigidas_onboarding: String(plano.fotos_exigidas_onboarding),
            bonus: plano.bonus ?? "",
          }}
          aoConcluir={aoConcluir}
          aoVoltar={aoVoltar}
        />
      )}
      alterarAtivacao={(ativo) => alterarAtivacaoPlano(plano.id, ativo)}
      cancelar={(justificativa) => cancelarPlano(plano.id, justificativa)}
      reverter={(justificativa) => reverterCancelamentoPlano(plano.id, justificativa)}
    />
  );
}
