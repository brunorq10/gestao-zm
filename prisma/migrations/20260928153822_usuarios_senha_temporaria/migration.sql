-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "troca_senha_obrigatoria" BOOLEAN NOT NULL DEFAULT false;

-- A conta técnica "sistema" não tem senha, então nunca tem troca pendente.
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_troca_senha_conforme_perfil"
  CHECK ("perfil" <> 'sistema' OR NOT "troca_senha_obrigatoria");
