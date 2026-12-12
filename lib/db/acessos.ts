// RN-90: registro de login e de tentativa falha (BRD seção 17).
// Grava pelo cliente base porque a tentativa falha não tem autor autenticado;
// a tabela só recebe inserções (trigger no banco).
import type { MotivoFalhaLogin } from "@/lib/generated/prisma/client";
import { prismaBase } from "./cliente";

type Acesso = {
  emailInformado: string;
  usuarioId: number | null;
  motivoFalha: MotivoFalhaLogin | null; // null = login bem-sucedido
  ip: string | null;
  userAgent: string | null;
};

export async function registrarAcesso(acesso: Acesso) {
  await prismaBase.registroAcesso.create({
    data: {
      email_informado: acesso.emailInformado.slice(0, 191),
      usuario_id: acesso.usuarioId,
      sucesso: acesso.motivoFalha === null,
      motivo_falha: acesso.motivoFalha,
      ip: acesso.ip?.slice(0, 45) ?? null,
      user_agent: acesso.userAgent?.slice(0, 255) ?? null,
    },
  });
}
