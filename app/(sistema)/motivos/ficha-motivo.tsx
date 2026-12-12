"use client";

import { AvisoCancelado, DadosFicha, FichaCadastro } from "@/components/cadastro/ficha-cadastro";
import { SituacaoRegistro } from "@/components/cadastro/situacao-registro";
import { alterarAtivacaoMotivo, cancelarMotivo, reverterCancelamentoMotivo } from "./acoes";
import { FormularioMotivo } from "./formulario-motivo";
import { CONFIG_TIPO, type MotivoLinha, type TipoMotivo } from "./tipos";

type Props = { tipo: TipoMotivo; motivo: MotivoLinha; podeEditar: boolean; aoFechar: () => void };

export function FichaMotivo({ tipo, motivo, podeEditar, aoFechar }: Props) {
  const lista = CONFIG_TIPO[tipo].aba.toLowerCase();
  return (
    <FichaCadastro
      titulo={motivo.nome}
      registroId={motivo.id}
      tabelaHistorico={CONFIG_TIPO[tipo].tabela}
      ativo={motivo.ativo}
      cancelado={motivo.cancelado_em !== null}
      podeEditar={podeEditar}
      aoFechar={aoFechar}
      textos={{
        editar: "Editar motivo",
        inativar: "Inativar motivo",
        reativar: "Reativar motivo",
        cancelar: "Cancelar registro do motivo",
        historico: "Histórico do motivo",
        explicacaoInativar: "O motivo deixa de aparecer para escolha. Registros que já o usam continuam com ele.",
        explicacaoReativar: "O motivo volta a aparecer para escolha.",
        explicacaoCancelar:
          "Nada é excluído: o motivo fica visível como cancelado, com esta justificativa, e não pode mais ser alterado.",
        dicaCancelar: "Use só para motivo lançado por engano. Para motivo que não deve mais ser usado, use Inativar.",
        sucessoInativar: "Motivo inativado.",
        sucessoReativar: "Motivo reativado.",
        sucessoCancelar: "Registro do motivo cancelado.",
        sucessoReverter: "Cancelamento do motivo revertido.",
      }}
      dados={
        <div className="flex flex-col gap-3">
          {motivo.cancelado_em && <AvisoCancelado quando={motivo.cancelado_em} justificativa={motivo.cancelamento_justificativa} />}
          <DadosFicha
            itens={[
              { rotulo: "Situação", valor: <SituacaoRegistro ativo={motivo.ativo} cancelado={motivo.cancelado_em !== null} /> },
              ...(CONFIG_TIPO[tipo].justificativa ? [{ rotulo: "Exige justificativa", valor: motivo.exige_justificativa ? "Sim" : "Não" }] : []),
              { rotulo: "Lista", valor: lista.charAt(0).toUpperCase() + lista.slice(1), largo: true },
              { rotulo: "Código interno", valor: <code className="text-xs">{motivo.codigo}</code>, largo: true },
            ]}
          />
        </div>
      }
      formulario={({ aoConcluir, aoVoltar }) => (
        <FormularioMotivo
          tipo={tipo}
          id={motivo.id}
          inicial={{ nome: motivo.nome, exige_justificativa: motivo.exige_justificativa }}
          aoConcluir={aoConcluir}
          aoVoltar={aoVoltar}
        />
      )}
      alterarAtivacao={(ativo) => alterarAtivacaoMotivo(tipo, motivo.id, ativo)}
      cancelar={(justificativa) => cancelarMotivo(tipo, motivo.id, justificativa)}
      reverter={(justificativa) => reverterCancelamentoMotivo(tipo, motivo.id, justificativa)}
    />
  );
}
