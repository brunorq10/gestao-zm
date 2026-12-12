-- AlterTable
ALTER TABLE "contratos" ADD COLUMN     "dias_pausados" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "fases_treino" ADD COLUMN     "dias_pausados" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "pausas" (
    "id" SERIAL NOT NULL,
    "contrato_id" INTEGER NOT NULL,
    "fase_id" INTEGER NOT NULL,
    "inicio" DATE NOT NULL,
    "previsao_retorno" DATE NOT NULL,
    "motivo" TEXT NOT NULL,
    "retorno" DATE,
    "dias" INTEGER,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "pausas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pausas_contrato_id_idx" ON "pausas"("contrato_id");

-- CreateIndex
CREATE INDEX "pausas_fase_id_idx" ON "pausas"("fase_id");

-- AddForeignKey
ALTER TABLE "pausas" ADD CONSTRAINT "pausas_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pausas" ADD CONSTRAINT "pausas_fase_id_fkey" FOREIGN KEY ("fase_id") REFERENCES "fases_treino"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pausas" ADD CONSTRAINT "pausas_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pausas" ADD CONSTRAINT "pausas_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pausas" ADD CONSTRAINT "pausas_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- =====================================================================
-- Complementos escritos à mão
-- =====================================================================

ALTER TABLE "pausas" ADD CONSTRAINT "pausas_alteracao_consistente" CHECK ((alterado_em IS NULL) = (alterado_por IS NULL));
ALTER TABLE "pausas" ADD CONSTRAINT "pausas_cancelamento_consistente" CHECK (
  (cancelado_em IS NULL AND cancelado_por IS NULL AND cancelamento_justificativa IS NULL)
  OR (cancelado_em IS NOT NULL AND cancelado_por IS NOT NULL
      AND cancelamento_justificativa IS NOT NULL AND length(btrim(cancelamento_justificativa)) > 0));

-- RN-83: motivo obrigatório e previsão de retorno depois do início.
ALTER TABLE "pausas" ADD CONSTRAINT "pausas_motivo" CHECK (length(btrim("motivo")) > 0);
ALTER TABLE "pausas" ADD CONSTRAINT "pausas_previsao" CHECK ("previsao_retorno" > "inicio");
-- RN-84: no retorno, os dias gravados são exatamente retorno − início.
ALTER TABLE "pausas" ADD CONSTRAINT "pausas_retorno" CHECK (
  ("retorno" IS NULL) = ("dias" IS NULL)
  AND ("retorno" IS NULL OR ("retorno" >= "inicio" AND "dias" = "retorno" - "inicio")));
-- Uma pausa aberta por contrato.
CREATE UNIQUE INDEX "pausas_uma_aberta" ON "pausas"("contrato_id") WHERE "retorno" IS NULL AND "cancelado_em" IS NULL;

ALTER TABLE "contratos" ADD CONSTRAINT "contratos_dias_pausados" CHECK ("dias_pausados" >= 0);
ALTER TABLE "fases_treino" ADD CONSTRAINT "fases_treino_dias_pausados" CHECK ("dias_pausados" >= 0);

-- RN-86: nada se exclui.
CREATE TRIGGER "pausas_sem_exclusao" BEFORE DELETE ON "pausas" FOR EACH ROW EXECUTE FUNCTION impedir_exclusao();
CREATE TRIGGER "pausas_sem_truncate" BEFORE TRUNCATE ON "pausas" FOR EACH STATEMENT EXECUTE FUNCTION impedir_exclusao();
