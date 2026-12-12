"use client";

import { KeyRound } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { AvisoCancelado, DadosFicha, FichaCadastro } from "@/components/cadastro/ficha-cadastro";
import { SituacaoRegistro } from "@/components/cadastro/situacao-registro";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { alterarAtivacaoUsuario, cancelarUsuario, redefinirSenha, reverterCancelamentoUsuario } from "./acoes";
import { AcessosUsuario } from "./acessos-usuario";
import { FormularioUsuario } from "./formulario-usuario";
import { SenhaTemporaria } from "./senha-temporaria";
import type { UsuarioLinha } from "./tipos";

type Props = { usuario: UsuarioLinha; podeEditar: boolean; aoFechar: () => void };

export function FichaUsuario({ usuario, podeEditar, aoFechar }: Props) {
  return (
    <FichaCadastro
      titulo={usuario.nome}
      registroId={usuario.id}
      tabelaHistorico="usuarios"
      ativo={usuario.ativo}
      cancelado={usuario.cancelado_em !== null}
      podeEditar={podeEditar}
      aoFechar={aoFechar}
      bloqueioSaida={usuario.eu ? "Esta é a sua conta: ela não pode ser inativada nem cancelada por você." : undefined}
      textos={{
        editar: "Editar usuário",
        inativar: "Inativar usuário",
        reativar: "Reativar usuário",
        cancelar: "Cancelar registro do usuário",
        historico: "Histórico do usuário",
        explicacaoInativar:
          "O usuário deixa de conseguir entrar, na hora. Tudo o que ele registrou continua com a autoria dele.",
        explicacaoReativar: "O usuário volta a conseguir entrar com a senha atual.",
        explicacaoCancelar:
          "Nada é excluído: o usuário fica visível como cancelado, com esta justificativa, e não consegue mais entrar.",
        dicaCancelar: "Use só para usuário cadastrado por engano. Para quem saiu da equipe, use Inativar.",
        sucessoInativar: "Usuário inativado.",
        sucessoReativar: "Usuário reativado.",
        sucessoCancelar: "Registro do usuário cancelado.",
        sucessoReverter: "Cancelamento do usuário revertido.",
      }}
      dados={
        <div className="flex flex-col gap-4">
          {usuario.cancelado_em && <AvisoCancelado quando={usuario.cancelado_em} justificativa={usuario.cancelamento_justificativa} />}
          <DadosFicha
            itens={[
              {
                rotulo: "Situação",
                valor: (
                  <span className="flex flex-wrap gap-1">
                    <SituacaoRegistro ativo={usuario.ativo} cancelado={usuario.cancelado_em !== null} />
                    {usuario.troca_senha_obrigatoria && <Badge variant="atencao">Senha temporária</Badge>}
                  </span>
                ),
              },
              { rotulo: "Perfil", valor: "Administrador" },
              { rotulo: "E-mail", valor: usuario.email, largo: true },
            ]}
          />
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">Últimos acessos</p>
            <AcessosUsuario usuarioId={usuario.id} />
          </div>
        </div>
      }
      formulario={({ aoConcluir, aoVoltar }) => (
        <FormularioUsuario id={usuario.id} inicial={{ nome: usuario.nome, email: usuario.email }} aoSalvar={aoConcluir} aoVoltar={aoVoltar} />
      )}
      extras={
        usuario.eu
          ? []
          : [
              {
                id: "redefinir",
                rotulo: "Redefinir senha",
                titulo: "Redefinir senha",
                icone: <KeyRound />,
                conteudo: ({ aoConcluir, aoVoltar }) => <RedefinirSenha usuario={usuario} aoConcluir={aoConcluir} aoVoltar={aoVoltar} />,
              },
            ]
      }
      alterarAtivacao={(ativo) => alterarAtivacaoUsuario(usuario.id, ativo)}
      cancelar={(justificativa) => cancelarUsuario(usuario.id, justificativa)}
      reverter={(justificativa) => reverterCancelamentoUsuario(usuario.id, justificativa)}
    />
  );
}

function RedefinirSenha({ usuario, aoConcluir, aoVoltar }: { usuario: UsuarioLinha; aoConcluir: () => void; aoVoltar: () => void }) {
  const [senha, setSenha] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  if (senha) return <SenhaTemporaria senha={senha} email={usuario.email} aoConcluir={aoConcluir} />;

  const confirmar = () =>
    iniciar(async () => {
      const r = await redefinirSenha(usuario.id);
      if (!r.ok) return setErro(r.erro);
      toast.success("Senha redefinida.");
      setSenha(r.senha);
    });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        O sistema gera uma nova senha temporária. A senha atual deixa de valer, e no próximo acesso {usuario.nome.split(" ")[0]}{" "}
        precisará escolher uma nova.
      </p>
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={aoVoltar} disabled={enviando}>
          Voltar
        </Button>
        <Button onClick={confirmar} disabled={enviando}>
          {enviando ? "Gerando…" : "Gerar nova senha"}
        </Button>
      </div>
    </div>
  );
}
