-- DropIndex
DROP INDEX "contratos_contrato_anterior_id_key";

-- RN-33: cada contrato tem no máximo uma renovação viva. Renovação lançada por
-- engano e cancelada (RN-35) não impede registrar a correta.
CREATE UNIQUE INDEX "contratos_uma_renovacao_viva" ON "contratos"("contrato_anterior_id") WHERE "contrato_anterior_id" IS NOT NULL AND "cancelado_em" IS NULL;
-- Índice comum para a consulta "renovado por".
CREATE INDEX "contratos_contrato_anterior_id_idx" ON "contratos"("contrato_anterior_id");
