-- CreateEnum
CREATE TYPE "estado_contrato" AS ENUM ('em_onboarding', 'ativo', 'pausado', 'suspenso_inadimplencia', 'encerrado', 'cancelado_rescisao', 'abandonado');

-- CreateTable
CREATE TABLE "alunas" (
    "id" SERIAL NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "cpf" CHAR(11) NOT NULL,
    "email" VARCHAR(191) NOT NULL,
    "pais" CHAR(2) NOT NULL,
    "whatsapp" VARCHAR(20) NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "alunas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contratos" (
    "id" SERIAL NOT NULL,
    "aluna_id" INTEGER NOT NULL,
    "plano_id" INTEGER NOT NULL,
    "contrato_anterior_id" INTEGER,
    "plano_nome" VARCHAR(100) NOT NULL,
    "plano_valor_padrao" DECIMAL(10,2) NOT NULL,
    "duracao_meses" INTEGER NOT NULL,
    "intervalo_troca_semanas" INTEGER NOT NULL,
    "avaliacoes_posturais_incluidas" INTEGER NOT NULL,
    "inclui_dieta" BOOLEAN NOT NULL,
    "inclui_call_entrega" BOOLEAN NOT NULL,
    "fotos_exigidas_onboarding" INTEGER NOT NULL,
    "valor_vendido" DECIMAL(10,2) NOT NULL,
    "valor_vendido_justificativa" TEXT,
    "data_fechamento" DATE NOT NULL,
    "data_primeiro_pagamento" DATE,
    "data_primeiro_treino" DATE,
    "estado" "estado_contrato" NOT NULL DEFAULT 'em_onboarding',
    "data_encerramento" DATE,
    "motivo_saida_id" INTEGER,
    "motivo_saida_justificativa" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "contratos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contrato_condicoes_pagamento" (
    "id" SERIAL NOT NULL,
    "contrato_id" INTEGER NOT NULL,
    "forma_pagamento_id" INTEGER NOT NULL,
    "quitacao_na_origem" BOOLEAN NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "quantidade_parcelas" INTEGER NOT NULL,
    "data_primeiro_vencimento" DATE NOT NULL,
    "ordem" INTEGER NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "contrato_condicoes_pagamento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "alunas_cpf_key" ON "alunas"("cpf");

-- CreateIndex
CREATE INDEX "alunas_nome_idx" ON "alunas"("nome");

-- CreateIndex
CREATE INDEX "alunas_cancelado_em_idx" ON "alunas"("cancelado_em");

-- CreateIndex
CREATE UNIQUE INDEX "contratos_contrato_anterior_id_key" ON "contratos"("contrato_anterior_id");

-- CreateIndex
CREATE INDEX "contratos_aluna_id_idx" ON "contratos"("aluna_id");

-- CreateIndex
CREATE INDEX "contratos_plano_id_idx" ON "contratos"("plano_id");

-- CreateIndex
CREATE INDEX "contratos_estado_cancelado_em_idx" ON "contratos"("estado", "cancelado_em");

-- CreateIndex
CREATE INDEX "contratos_data_primeiro_treino_idx" ON "contratos"("data_primeiro_treino");

-- CreateIndex
CREATE INDEX "contratos_data_primeiro_pagamento_idx" ON "contratos"("data_primeiro_pagamento");

-- CreateIndex
CREATE INDEX "contratos_motivo_saida_id_idx" ON "contratos"("motivo_saida_id");

-- CreateIndex
CREATE INDEX "contrato_condicoes_pagamento_contrato_id_cancelado_em_idx" ON "contrato_condicoes_pagamento"("contrato_id", "cancelado_em");

-- CreateIndex
CREATE INDEX "contrato_condicoes_pagamento_forma_pagamento_id_idx" ON "contrato_condicoes_pagamento"("forma_pagamento_id");

-- AddForeignKey
ALTER TABLE "alunas" ADD CONSTRAINT "alunas_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "alunas" ADD CONSTRAINT "alunas_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "alunas" ADD CONSTRAINT "alunas_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_aluna_id_fkey" FOREIGN KEY ("aluna_id") REFERENCES "alunas"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_plano_id_fkey" FOREIGN KEY ("plano_id") REFERENCES "planos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_motivo_saida_id_fkey" FOREIGN KEY ("motivo_saida_id") REFERENCES "motivos_saida"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_contrato_anterior_id_fkey" FOREIGN KEY ("contrato_anterior_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contrato_condicoes_pagamento" ADD CONSTRAINT "contrato_condicoes_pagamento_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contrato_condicoes_pagamento" ADD CONSTRAINT "contrato_condicoes_pagamento_forma_pagamento_id_fkey" FOREIGN KEY ("forma_pagamento_id") REFERENCES "formas_pagamento"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contrato_condicoes_pagamento" ADD CONSTRAINT "contrato_condicoes_pagamento_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contrato_condicoes_pagamento" ADD CONSTRAINT "contrato_condicoes_pagamento_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contrato_condicoes_pagamento" ADD CONSTRAINT "contrato_condicoes_pagamento_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- =====================================================================
-- Complementos escritos à mão (o Prisma não expressa CHECK nem trigger)
-- Atenção: CHECK com resultado NULL é aceito pelo PostgreSQL — por isso
-- as regras sobre texto opcional usam coalesce/IS NOT NULL.
-- =====================================================================

-- Blocos de autoria e cancelamento (mesma regra da primeira migration).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['alunas','contratos','contrato_condicoes_pagamento']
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

-- Alunas: formatos normalizados (a aplicação limpa a máscara antes de gravar).
ALTER TABLE "alunas" ADD CONSTRAINT "alunas_cpf_formato" CHECK ("cpf" ~ '^[0-9]{11}$');
ALTER TABLE "alunas" ADD CONSTRAINT "alunas_pais_formato" CHECK ("pais" ~ '^[A-Z]{2}$');
ALTER TABLE "alunas" ADD CONSTRAINT "alunas_whatsapp_formato" CHECK ("whatsapp" ~ '^[0-9]{8,20}$');
ALTER TABLE "alunas" ADD CONSTRAINT "alunas_email_minusculo" CHECK ("email" = lower("email"));

-- Contratos: condições copiadas do plano com a mesma sanidade numérica.
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_valores_validos" CHECK (
  "valor_vendido" >= 0 AND "plano_valor_padrao" >= 0 AND "duracao_meses" > 0
  AND "intervalo_troca_semanas" > 0 AND "avaliacoes_posturais_incluidas" >= 0
  AND "fotos_exigidas_onboarding" >= 0);

-- RN-24, RN-87: valor vendido diferente do padrão do plano exige justificativa.
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_valor_diferente_justificado" CHECK (
  "valor_vendido" = "plano_valor_padrao"
  OR length(btrim(coalesce("valor_vendido_justificativa", ''))) > 0);

-- RN-31: só fica Ativo depois da entrega do treino inicial.
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_ativo_exige_primeiro_treino" CHECK (
  "estado" <> 'ativo' OR "data_primeiro_treino" IS NOT NULL);

-- RN-34: encerrado ou rescindido ⇔ data de encerramento e motivo preenchidos.
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_encerramento_consistente" CHECK (
  ("estado" IN ('encerrado', 'cancelado_rescisao'))
  = ("data_encerramento" IS NOT NULL AND "motivo_saida_id" IS NOT NULL));

-- RN-33: renovação não aponta para si mesma.
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_renovacao_distinta" CHECK (
  "contrato_anterior_id" IS NULL OR "contrato_anterior_id" <> "id");

-- Condições de pagamento.
ALTER TABLE "contrato_condicoes_pagamento" ADD CONSTRAINT "contrato_condicoes_pagamento_valores_validos" CHECK (
  "valor" > 0 AND "quantidade_parcelas" >= 1 AND "ordem" >= 1);

-- RN-86: nada se exclui — as novas tabelas entram nas mesmas triggers.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['alunas','contratos','contrato_condicoes_pagamento']
  LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE DELETE ON %I FOR EACH ROW EXECUTE FUNCTION impedir_exclusao()', t || '_sem_exclusao', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION impedir_exclusao()', t || '_sem_truncate', t);
  END LOOP;
END $$;
