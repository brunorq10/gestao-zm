-- CreateTable
CREATE TABLE "suspensoes" (
    "id" SERIAL NOT NULL,
    "contrato_id" INTEGER NOT NULL,
    "inicio" DATE NOT NULL,
    "justificativa" TEXT NOT NULL,
    "estado_anterior" "estado_contrato" NOT NULL,
    "fim" DATE,
    "justificativa_fim" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "suspensoes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "suspensoes_contrato_id_idx" ON "suspensoes"("contrato_id");

-- AddForeignKey
ALTER TABLE "suspensoes" ADD CONSTRAINT "suspensoes_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "suspensoes" ADD CONSTRAINT "suspensoes_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "suspensoes" ADD CONSTRAINT "suspensoes_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "suspensoes" ADD CONSTRAINT "suspensoes_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- =====================================================================
-- Complementos escritos à mão
-- =====================================================================

ALTER TABLE "suspensoes" ADD CONSTRAINT "suspensoes_alteracao_consistente" CHECK ((alterado_em IS NULL) = (alterado_por IS NULL));
ALTER TABLE "suspensoes" ADD CONSTRAINT "suspensoes_cancelamento_consistente" CHECK (
  (cancelado_em IS NULL AND cancelado_por IS NULL AND cancelamento_justificativa IS NULL)
  OR (cancelado_em IS NOT NULL AND cancelado_por IS NOT NULL
      AND cancelamento_justificativa IS NOT NULL AND length(btrim(cancelamento_justificativa)) > 0));

-- RN-68: suspensão com justificativa; RN-70: reativação também (decisão de 29/09/2026).
ALTER TABLE "suspensoes" ADD CONSTRAINT "suspensoes_justificativa" CHECK (length(btrim("justificativa")) > 0);
ALTER TABLE "suspensoes" ADD CONSTRAINT "suspensoes_reativacao" CHECK (
  ("fim" IS NULL) = ("justificativa_fim" IS NULL)
  AND ("fim" IS NULL OR ("fim" >= "inicio" AND length(btrim("justificativa_fim")) > 0)));
-- Só se suspende contrato em andamento; a reativação volta a ele.
ALTER TABLE "suspensoes" ADD CONSTRAINT "suspensoes_estado_anterior" CHECK ("estado_anterior" IN ('ativo', 'em_onboarding'));
-- Uma suspensão aberta por contrato.
CREATE UNIQUE INDEX "suspensoes_uma_aberta" ON "suspensoes"("contrato_id") WHERE "fim" IS NULL AND "cancelado_em" IS NULL;

-- RN-86: nada se exclui.
CREATE TRIGGER "suspensoes_sem_exclusao" BEFORE DELETE ON "suspensoes" FOR EACH ROW EXECUTE FUNCTION impedir_exclusao();
CREATE TRIGGER "suspensoes_sem_truncate" BEFORE TRUNCATE ON "suspensoes" FOR EACH STATEMENT EXECUTE FUNCTION impedir_exclusao();
