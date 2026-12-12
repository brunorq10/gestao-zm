"use client";

import { AvisoCancelado, DadosFicha, FichaCadastro } from "@/components/cadastro/ficha-cadastro";
import { SituacaoRegistro } from "@/components/cadastro/situacao-registro";
import { alterarAtivacaoFormaPagamento, cancelarFormaPagamento, reverterCancelamentoFormaPagamento } from "./acoes";
import { FormularioForma } from "./formulario-forma";
import { COMPORTAMENTO, type FormaPagamentoLinha } from "./tipos";

type Props = { forma: FormaPagamentoLinha; podeEditar: boolean; aoFechar: () => void };

export function FichaForma({ forma, podeEditar, aoFechar }: Props) {
  const comportamento = COMPORTAMENTO[forma.quitacao_na_origem ? "sim" : "nao"];
  return (
    <FichaCadastro
      titulo={forma.nome}
      registroId={forma.id}
      tabelaHistorico="formas_pagamento"
      ativo={forma.ativo}
      cancelado={forma.cancelado_em !== null}
      podeEditar={podeEditar}
      aoFechar={aoFechar}
      textos={{
        editar: "Editar forma de pagamento",
        inativar: "Inativar forma de pagamento",
        reativar: "Reativar forma de pagamento",
        cancelar: "Cancelar registro da forma de pagamento",
        historico: "Histórico da forma de pagamento",
        explicacaoInativar: "A forma de pagamento deixa de aparecer para novas vendas. Lançamentos já feitos com ela não mudam.",
        explicacaoReativar: "A forma de pagamento volta a aparecer para novas vendas.",
        explicacaoCancelar:
          "Nada é excluído: a forma de pagamento fica visível como cancelada, com esta justificativa, e não pode mais ser alterada.",
        dicaCancelar: "Use só para forma lançada por engano. Para forma que deixou de ser aceita, use Inativar.",
        sucessoInativar: "Forma de pagamento inativada.",
        sucessoReativar: "Forma de pagamento reativada.",
        sucessoCancelar: "Registro da forma de pagamento cancelado.",
        sucessoReverter: "Cancelamento da forma de pagamento revertido.",
      }}
      dados={
        <div className="flex flex-col gap-3">
          {forma.cancelado_em && <AvisoCancelado quando={forma.cancelado_em} justificativa={forma.cancelamento_justificativa} />}
          <DadosFicha
            itens={[
              { rotulo: "Situação", valor: <SituacaoRegistro ativo={forma.ativo} cancelado={forma.cancelado_em !== null} /> },
              { rotulo: "Quitação na origem", valor: forma.quitacao_na_origem ? "Sim" : "Não" },
              { rotulo: "Comportamento no financeiro", valor: comportamento.detalhe, largo: true },
              { rotulo: "Código interno", valor: <code className="text-xs">{forma.codigo}</code>, largo: true },
            ]}
          />
        </div>
      }
      formulario={({ aoConcluir, aoVoltar }) => (
        <FormularioForma
          id={forma.id}
          inicial={{ nome: forma.nome, quitacao_na_origem: forma.quitacao_na_origem ? "sim" : "nao" }}
          aoConcluir={aoConcluir}
          aoVoltar={aoVoltar}
        />
      )}
      alterarAtivacao={(ativo) => alterarAtivacaoFormaPagamento(forma.id, ativo)}
      cancelar={(justificativa) => cancelarFormaPagamento(forma.id, justificativa)}
      reverter={(justificativa) => reverterCancelamentoFormaPagamento(forma.id, justificativa)}
    />
  );
}
