-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "perfil" AS ENUM ('administrador', 'sistema');

-- CreateEnum
CREATE TYPE "motivo_falha_login" AS ENUM ('senha_incorreta', 'usuario_inexistente', 'usuario_inativo');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" SERIAL NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "email" VARCHAR(191) NOT NULL,
    "senha_hash" VARCHAR(255),
    "perfil" "perfil" NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planos" (
    "id" SERIAL NOT NULL,
    "nome" VARCHAR(100) NOT NULL,
    "duracao_meses" INTEGER NOT NULL,
    "valor_padrao" DECIMAL(10,2) NOT NULL,
    "intervalo_troca_semanas" INTEGER NOT NULL DEFAULT 8,
    "avaliacoes_posturais_incluidas" INTEGER NOT NULL,
    "inclui_dieta" BOOLEAN NOT NULL,
    "inclui_call_entrega" BOOLEAN NOT NULL,
    "fotos_exigidas_onboarding" INTEGER NOT NULL,
    "bonus" VARCHAR(255),
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "planos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "formas_pagamento" (
    "id" SERIAL NOT NULL,
    "codigo" VARCHAR(40) NOT NULL,
    "nome" VARCHAR(80) NOT NULL,
    "quitacao_na_origem" BOOLEAN NOT NULL,
    "ordem" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "formas_pagamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "motivos_saida" (
    "id" SERIAL NOT NULL,
    "codigo" VARCHAR(40) NOT NULL,
    "nome" VARCHAR(80) NOT NULL,
    "exige_justificativa" BOOLEAN NOT NULL DEFAULT false,
    "ordem" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "motivos_saida_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "motivos_nao_fechamento" (
    "id" SERIAL NOT NULL,
    "codigo" VARCHAR(40) NOT NULL,
    "nome" VARCHAR(80) NOT NULL,
    "exige_justificativa" BOOLEAN NOT NULL DEFAULT false,
    "ordem" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "motivos_nao_fechamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "origens_lead" (
    "id" SERIAL NOT NULL,
    "codigo" VARCHAR(40) NOT NULL,
    "nome" VARCHAR(80) NOT NULL,
    "ordem" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "origens_lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id" BIGSERIAL NOT NULL,
    "operacao_id" UUID NOT NULL,
    "tabela" VARCHAR(64) NOT NULL,
    "registro_id" INTEGER NOT NULL,
    "campo" VARCHAR(64) NOT NULL,
    "valor_anterior" TEXT,
    "valor_novo" TEXT,
    "autor" INTEGER NOT NULL,
    "data_hora" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registros_acesso" (
    "id" BIGSERIAL NOT NULL,
    "usuario_id" INTEGER,
    "email_informado" VARCHAR(191) NOT NULL,
    "sucesso" BOOLEAN NOT NULL,
    "motivo_falha" "motivo_falha_login",
    "ip" VARCHAR(45),
    "user_agent" VARCHAR(255),
    "data_hora" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registros_acesso_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE INDEX "usuarios_perfil_ativo_idx" ON "usuarios"("perfil", "ativo");

-- CreateIndex
CREATE INDEX "usuarios_cancelado_em_idx" ON "usuarios"("cancelado_em");

-- CreateIndex
CREATE INDEX "planos_ativo_cancelado_em_idx" ON "planos"("ativo", "cancelado_em");

-- CreateIndex
CREATE UNIQUE INDEX "formas_pagamento_codigo_key" ON "formas_pagamento"("codigo");

-- CreateIndex
CREATE INDEX "formas_pagamento_ativo_cancelado_em_idx" ON "formas_pagamento"("ativo", "cancelado_em");

-- CreateIndex
CREATE UNIQUE INDEX "motivos_saida_codigo_key" ON "motivos_saida"("codigo");

-- CreateIndex
CREATE INDEX "motivos_saida_ativo_cancelado_em_idx" ON "motivos_saida"("ativo", "cancelado_em");

-- CreateIndex
CREATE UNIQUE INDEX "motivos_nao_fechamento_codigo_key" ON "motivos_nao_fechamento"("codigo");

-- CreateIndex
CREATE INDEX "motivos_nao_fechamento_ativo_cancelado_em_idx" ON "motivos_nao_fechamento"("ativo", "cancelado_em");

-- CreateIndex
CREATE UNIQUE INDEX "origens_lead_codigo_key" ON "origens_lead"("codigo");

-- CreateIndex
CREATE INDEX "origens_lead_ativo_cancelado_em_idx" ON "origens_lead"("ativo", "cancelado_em");

-- CreateIndex
CREATE INDEX "auditoria_tabela_registro_id_data_hora_idx" ON "auditoria"("tabela", "registro_id", "data_hora");

-- CreateIndex
CREATE INDEX "auditoria_autor_data_hora_idx" ON "auditoria"("autor", "data_hora");

-- CreateIndex
CREATE INDEX "auditoria_data_hora_idx" ON "auditoria"("data_hora");

-- CreateIndex
CREATE INDEX "registros_acesso_usuario_id_data_hora_idx" ON "registros_acesso"("usuario_id", "data_hora");

-- CreateIndex
CREATE INDEX "registros_acesso_data_hora_idx" ON "registros_acesso"("data_hora");

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "planos" ADD CONSTRAINT "planos_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "planos" ADD CONSTRAINT "planos_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "planos" ADD CONSTRAINT "planos_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "formas_pagamento" ADD CONSTRAINT "formas_pagamento_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "formas_pagamento" ADD CONSTRAINT "formas_pagamento_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "formas_pagamento" ADD CONSTRAINT "formas_pagamento_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "motivos_saida" ADD CONSTRAINT "motivos_saida_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "motivos_saida" ADD CONSTRAINT "motivos_saida_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "motivos_saida" ADD CONSTRAINT "motivos_saida_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "motivos_nao_fechamento" ADD CONSTRAINT "motivos_nao_fechamento_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "motivos_nao_fechamento" ADD CONSTRAINT "motivos_nao_fechamento_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "motivos_nao_fechamento" ADD CONSTRAINT "motivos_nao_fechamento_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "origens_lead" ADD CONSTRAINT "origens_lead_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "origens_lead" ADD CONSTRAINT "origens_lead_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "origens_lead" ADD CONSTRAINT "origens_lead_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_autor_fkey" FOREIGN KEY ("autor") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "registros_acesso" ADD CONSTRAINT "registros_acesso_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;


-- =====================================================================
-- Complementos escritos à mão (o Prisma não expressa CHECK nem trigger)
-- =====================================================================

-- Blocos de autoria e cancelamento: preenchidos juntos ou vazios juntos.
-- Cancelamento exige justificativa não vazia (RN-86, RN-87).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['usuarios','planos','formas_pagamento','motivos_saida','motivos_nao_fechamento','origens_lead']
  LOOP
    EXECUTE format(
      'ALTER TABLE %I ADD CONSTRAINT %I CHECK ((alterado_em IS NULL) = (alterado_por IS NULL))',
      t, t || '_alteracao_consistente');
    EXECUTE format(
      'ALTER TABLE %I ADD CONSTRAINT %I CHECK (
         (cancelado_em IS NULL AND cancelado_por IS NULL AND cancelamento_justificativa IS NULL)
         OR (cancelado_em IS NOT NULL AND cancelado_por IS NOT NULL
             AND cancelamento_justificativa IS NOT NULL
             AND length(btrim(cancelamento_justificativa)) > 0))',
      t, t || '_cancelamento_consistente');
  END LOOP;
END $$;

-- Usuários: e-mail normalizado; só a conta "sistema" nasce sem autor e sem senha.
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_email_minusculo" CHECK ("email" = lower("email"));
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_autor_obrigatorio" CHECK ("criado_por" IS NOT NULL OR "perfil" = 'sistema');
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_senha_conforme_perfil" CHECK (("perfil" = 'sistema') = ("senha_hash" IS NULL));

-- Planos: integridade numérica (não é regra de negócio, é sanidade do dado).
ALTER TABLE "planos" ADD CONSTRAINT "planos_valores_validos" CHECK (
  "duracao_meses" > 0 AND "valor_padrao" >= 0 AND "intervalo_troca_semanas" > 0
  AND "avaliacoes_posturais_incluidas" >= 0 AND "fotos_exigidas_onboarding" >= 0);

-- Auditoria: falha de login sempre tem motivo; sucesso nunca tem.
ALTER TABLE "registros_acesso" ADD CONSTRAINT "registros_acesso_motivo_conforme_resultado" CHECK (("sucesso") = ("motivo_falha" IS NULL));

-- RN-86: nada se exclui. Segunda barreira, abaixo da extension do Prisma:
-- vale também para SQL manual, scripts e qualquer ferramenta externa.
CREATE FUNCTION impedir_exclusao() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'RN-86: registros não são excluídos (tabela %). Cancele com justificativa.', TG_TABLE_NAME;
END;
$$;

-- Tabelas que só recebem inserções: nem alteração.
CREATE FUNCTION impedir_alteracao() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'A tabela % só recebe inserções.', TG_TABLE_NAME;
END;
$$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['usuarios','planos','formas_pagamento','motivos_saida','motivos_nao_fechamento','origens_lead','auditoria','registros_acesso']
  LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE DELETE ON %I FOR EACH ROW EXECUTE FUNCTION impedir_exclusao()', t || '_sem_exclusao', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION impedir_exclusao()', t || '_sem_truncate', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['auditoria','registros_acesso']
  LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION impedir_alteracao()', t || '_sem_alteracao', t);
  END LOOP;
END $$;

