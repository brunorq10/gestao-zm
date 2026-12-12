-- CreateTable
CREATE TABLE "abandonos" (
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

    CONSTRAINT "abandonos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "abandonos_contrato_id_idx" ON "abandonos"("contrato_id");

-- CreateIndex
CREATE INDEX "abandonos_inicio_idx" ON "abandonos"("inicio");

-- AddForeignKey
ALTER TABLE "abandonos" ADD CONSTRAINT "abandonos_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "abandonos" ADD CONSTRAINT "abandonos_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "abandonos" ADD CONSTRAINT "abandonos_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "abandonos" ADD CONSTRAINT "abandonos_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- =====================================================================
-- Complementos escritos à mão
-- =====================================================================

ALTER TABLE "abandonos" ADD CONSTRAINT "abandonos_alteracao_consistente" CHECK ((alterado_em IS NULL) = (alterado_por IS NULL));
ALTER TABLE "abandonos" ADD CONSTRAINT "abandonos_cancelamento_consistente" CHECK (
  (cancelado_em IS NULL AND cancelado_por IS NULL AND cancelamento_justificativa IS NULL)
  OR (cancelado_em IS NOT NULL AND cancelado_por IS NOT NULL
      AND cancelamento_justificativa IS NOT NULL AND length(btrim(cancelamento_justificativa)) > 0));

-- RN-85: marcação manual com justificativa; a volta também (decisão de 30/09/2026).
ALTER TABLE "abandonos" ADD CONSTRAINT "abandonos_justificativa" CHECK (length(btrim("justificativa")) > 0);
ALTER TABLE "abandonos" ADD CONSTRAINT "abandonos_volta" CHECK (
  ("fim" IS NULL) = ("justificativa_fim" IS NULL)
  AND ("fim" IS NULL OR ("fim" >= "inicio" AND length(btrim("justificativa_fim")) > 0)));
-- Só contrato em andamento (pausado tem motivo médico); a volta retorna a ele.
ALTER TABLE "abandonos" ADD CONSTRAINT "abandonos_estado_anterior" CHECK ("estado_anterior" IN ('ativo', 'em_onboarding', 'suspenso_inadimplencia'));
-- Uma marcação aberta por contrato.
CREATE UNIQUE INDEX "abandonos_um_aberto" ON "abandonos"("contrato_id") WHERE "fim" IS NULL AND "cancelado_em" IS NULL;

-- RN-86: nada se exclui.
CREATE TRIGGER "abandonos_sem_exclusao" BEFORE DELETE ON "abandonos" FOR EACH ROW EXECUTE FUNCTION impedir_exclusao();
CREATE TRIGGER "abandonos_sem_truncate" BEFORE TRUNCATE ON "abandonos" FOR EACH STATEMENT EXECUTE FUNCTION impedir_exclusao();
