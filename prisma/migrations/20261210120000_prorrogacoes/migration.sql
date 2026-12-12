-- Prorrogação manual da vigência (decisão do usuário, 10/12/2026): a vigência
-- é fixa (RN-04), mas pode ser estendida com justificativa. Ver docs/ADIADO.md.

-- AlterTable
ALTER TABLE "contratos" ADD COLUMN     "dias_prorrogados" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "prorrogacoes" (
    "id" SERIAL NOT NULL,
    "contrato_id" INTEGER NOT NULL,
    "dias" INTEGER NOT NULL,
    "justificativa" TEXT NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "prorrogacoes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "prorrogacoes_contrato_id_idx" ON "prorrogacoes"("contrato_id");

-- CreateIndex
CREATE INDEX "prorrogacoes_cancelado_em_idx" ON "prorrogacoes"("cancelado_em");

-- AddForeignKey
ALTER TABLE "prorrogacoes" ADD CONSTRAINT "prorrogacoes_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "prorrogacoes" ADD CONSTRAINT "prorrogacoes_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "prorrogacoes" ADD CONSTRAINT "prorrogacoes_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "prorrogacoes" ADD CONSTRAINT "prorrogacoes_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;


-- =====================================================================
-- Complementos escritos à mão
-- =====================================================================

ALTER TABLE "prorrogacoes" ADD CONSTRAINT "prorrogacoes_alteracao_consistente" CHECK ((alterado_em IS NULL) = (alterado_por IS NULL));
ALTER TABLE "prorrogacoes" ADD CONSTRAINT "prorrogacoes_cancelamento_consistente" CHECK (
  (cancelado_em IS NULL AND cancelado_por IS NULL AND cancelamento_justificativa IS NULL)
  OR (cancelado_em IS NOT NULL AND cancelado_por IS NOT NULL
      AND cancelamento_justificativa IS NOT NULL AND length(btrim(cancelamento_justificativa)) > 0));
-- Dias positivos (até um ano por registro) e justificativa obrigatória.
ALTER TABLE "prorrogacoes" ADD CONSTRAINT "prorrogacoes_dias" CHECK ("dias" BETWEEN 1 AND 365);
ALTER TABLE "prorrogacoes" ADD CONSTRAINT "prorrogacoes_justificativa" CHECK (length(btrim("justificativa")) > 0);
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_dias_prorrogados" CHECK ("dias_prorrogados" >= 0);

-- RN-86: nada se exclui.
CREATE TRIGGER "prorrogacoes_sem_exclusao" BEFORE DELETE ON "prorrogacoes" FOR EACH ROW EXECUTE FUNCTION impedir_exclusao();
CREATE TRIGGER "prorrogacoes_sem_truncate" BEFORE TRUNCATE ON "prorrogacoes" FOR EACH STATEMENT EXECUTE FUNCTION impedir_exclusao();
