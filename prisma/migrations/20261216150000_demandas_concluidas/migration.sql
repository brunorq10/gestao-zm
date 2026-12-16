-- "Fazer hoje" do Início (decisão do usuário, 16/12/2026): marcação de demanda
-- feita, válida só no dia. Ver docs/ADIADO.md.

-- CreateTable
CREATE TABLE "demandas_concluidas" (
    "id" SERIAL NOT NULL,
    "chave" VARCHAR(60) NOT NULL,
    "dia" DATE NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "demandas_concluidas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "demandas_concluidas_dia_cancelado_em_idx" ON "demandas_concluidas"("dia", "cancelado_em");

-- AddForeignKey
ALTER TABLE "demandas_concluidas" ADD CONSTRAINT "demandas_concluidas_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "demandas_concluidas" ADD CONSTRAINT "demandas_concluidas_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "demandas_concluidas" ADD CONSTRAINT "demandas_concluidas_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;


-- =====================================================================
-- Complementos escritos à mão
-- =====================================================================

-- Uma marcação viva por demanda e dia.
CREATE UNIQUE INDEX "demandas_concluidas_viva_unica" ON "demandas_concluidas"("chave", "dia") WHERE "cancelado_em" IS NULL;

ALTER TABLE "demandas_concluidas" ADD CONSTRAINT "demandas_concluidas_alteracao_consistente" CHECK ((alterado_em IS NULL) = (alterado_por IS NULL));
ALTER TABLE "demandas_concluidas" ADD CONSTRAINT "demandas_concluidas_cancelamento_consistente" CHECK (
  (cancelado_em IS NULL AND cancelado_por IS NULL AND cancelamento_justificativa IS NULL)
  OR (cancelado_em IS NOT NULL AND cancelado_por IS NOT NULL
      AND cancelamento_justificativa IS NOT NULL AND length(btrim(cancelamento_justificativa)) > 0));

-- RN-86: nada se exclui.
CREATE TRIGGER "demandas_concluidas_sem_exclusao" BEFORE DELETE ON "demandas_concluidas" FOR EACH ROW EXECUTE FUNCTION impedir_exclusao();
CREATE TRIGGER "demandas_concluidas_sem_truncate" BEFORE TRUNCATE ON "demandas_concluidas" FOR EACH STATEMENT EXECUTE FUNCTION impedir_exclusao();
