-- CreateTable
CREATE TABLE "onboardings" (
    "id" SERIAL NOT NULL,
    "contrato_id" INTEGER NOT NULL,
    "cadastro_mfit_em" DATE,
    "anamnese_em" DATE,
    "fotos_em" DATE,
    "contrato_assinado_em" DATE,
    "prazo_entrega" DATE,
    "data_call_entrega" DATE,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "onboardings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "onboardings_contrato_id_key" ON "onboardings"("contrato_id");

-- CreateIndex
CREATE INDEX "onboardings_cancelado_em_idx" ON "onboardings"("cancelado_em");

-- AddForeignKey
ALTER TABLE "onboardings" ADD CONSTRAINT "onboardings_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "onboardings" ADD CONSTRAINT "onboardings_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "onboardings" ADD CONSTRAINT "onboardings_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "onboardings" ADD CONSTRAINT "onboardings_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- =====================================================================
-- Complementos escritos à mão
-- =====================================================================

-- Blocos de autoria e cancelamento (mesma regra das demais tabelas).
ALTER TABLE "onboardings" ADD CONSTRAINT "onboardings_alteracao_consistente" CHECK ((alterado_em IS NULL) = (alterado_por IS NULL));
ALTER TABLE "onboardings" ADD CONSTRAINT "onboardings_cancelamento_consistente" CHECK (
  (cancelado_em IS NULL AND cancelado_por IS NULL AND cancelamento_justificativa IS NULL)
  OR (cancelado_em IS NOT NULL AND cancelado_por IS NOT NULL
      AND cancelamento_justificativa IS NOT NULL AND length(btrim(cancelamento_justificativa)) > 0));

-- RN-37: há prazo de entrega se, e somente se, os quatro itens estão concluídos.
ALTER TABLE "onboardings" ADD CONSTRAINT "onboardings_prazo_com_quatro_itens" CHECK (
  ("prazo_entrega" IS NOT NULL) = ("cadastro_mfit_em" IS NOT NULL AND "anamnese_em" IS NOT NULL
                                    AND "fotos_em" IS NOT NULL AND "contrato_assinado_em" IS NOT NULL));

-- RN-86: nada se exclui.
CREATE TRIGGER "onboardings_sem_exclusao" BEFORE DELETE ON "onboardings" FOR EACH ROW EXECUTE FUNCTION impedir_exclusao();
CREATE TRIGGER "onboardings_sem_truncate" BEFORE TRUNCATE ON "onboardings" FOR EACH STATEMENT EXECUTE FUNCTION impedir_exclusao();

-- RN-36: contratos que já existem ganham o seu checklist (autoria do contrato).
INSERT INTO "onboardings" ("contrato_id", "criado_por", "criado_em")
SELECT "id", "criado_por", "criado_em" FROM "contratos";
