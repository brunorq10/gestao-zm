import type { Metadata } from "next";
import Link from "next/link";
import { BotaoSair } from "@/components/estrutura/botao-sair";
import { TelaAcesso } from "@/components/estrutura/tela-acesso";
import { Button } from "@/components/ui/button";
import { exigirUsuarioParaTrocarSenha } from "@/lib/auth/sessao";
import { FormularioTroca } from "./formulario-troca";

export const metadata: Metadata = { title: "Trocar senha — Método ZM" };

// Fora da moldura do sistema de propósito: com senha temporária, esta é a
// única tela acessível até a troca.
export default async function PaginaTrocarSenha() {
  const usuario = await exigirUsuarioParaTrocarSenha();
  const obrigatoria = usuario.troca_senha_obrigatoria;

  return (
    <TelaAcesso
      titulo={obrigatoria ? "Defina sua senha" : "Trocar senha"}
      descricao={
        obrigatoria
          ? `Olá, ${usuario.nome.split(" ")[0]}. Você entrou com uma senha temporária. Escolha a sua para continuar.`
          : "Informe a senha atual e escolha a nova."
      }
    >
      <div className="flex flex-col gap-3">
        <FormularioTroca obrigatoria={obrigatoria} />
        {obrigatoria ? (
          <BotaoSair variant="ghost" className="w-full">
            Sair
          </BotaoSair>
        ) : (
          <Button variant="ghost" asChild className="w-full">
            <Link href="/">Voltar</Link>
          </Button>
        )}
      </div>
    </TelaAcesso>
  );
}
