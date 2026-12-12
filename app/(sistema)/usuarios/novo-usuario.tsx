"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { USUARIO_VAZIO } from "./esquema";
import { FormularioUsuario } from "./formulario-usuario";
import { SenhaTemporaria } from "./senha-temporaria";

export function NovoUsuario({ rotulo = "Novo usuário" }: { rotulo?: string }) {
  const [aberto, setAberto] = useState(false);
  const [gerada, setGerada] = useState<{ senha: string; email: string } | null>(null);

  function alternar(abrir: boolean) {
    setAberto(abrir);
    if (!abrir) setGerada(null);
  }

  return (
    <Dialog open={aberto} onOpenChange={alternar}>
      <DialogTrigger asChild>
        <Button>
          <Plus /> {rotulo}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{gerada ? "Senha temporária" : "Novo usuário"}</DialogTitle>
          <DialogDescription>
            {gerada ? "Usuário cadastrado." : "Por enquanto, todo usuário tem acesso total ao sistema (perfil administrador)."}
          </DialogDescription>
        </DialogHeader>
        {aberto &&
          (gerada ? (
            <SenhaTemporaria senha={gerada.senha} email={gerada.email} aoConcluir={() => alternar(false)} />
          ) : (
            <FormularioUsuario
              id={null}
              inicial={USUARIO_VAZIO}
              aoSalvar={({ senha, email }) => senha && setGerada({ senha, email })}
              aoVoltar={() => alternar(false)}
            />
          ))}
      </DialogContent>
    </Dialog>
  );
}
