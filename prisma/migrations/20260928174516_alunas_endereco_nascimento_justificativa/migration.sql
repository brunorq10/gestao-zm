-- Decisões de 28/09/2026: estado, cidade e data de nascimento obrigatórios
-- na aluna; justificativa gravada na auditoria para operações que exigem
-- motivo (reverter cancelamento — RN-87; data retroativa — RN-58).
--
-- Colunas obrigatórias sem valor padrão: seguro porque ainda não há aluna
-- cadastrada em nenhum ambiente.

-- AlterTable
ALTER TABLE "alunas" ADD COLUMN     "cidade" VARCHAR(120) NOT NULL,
ADD COLUMN     "cidade_ibge" INTEGER,
ADD COLUMN     "data_nascimento" DATE NOT NULL,
ADD COLUMN     "estado" VARCHAR(60) NOT NULL;

-- AlterTable
ALTER TABLE "auditoria" ADD COLUMN     "justificativa" TEXT;

-- =====================================================================
-- Complementos escritos à mão
-- =====================================================================

-- No Brasil: UF em sigla e município com código do IBGE.
-- No exterior: texto livre, sem código IBGE.
ALTER TABLE "alunas" ADD CONSTRAINT "alunas_endereco_conforme_pais" CHECK (
  ("pais" = 'BR' AND "estado" ~ '^[A-Z]{2}$' AND "cidade_ibge" IS NOT NULL)
  OR ("pais" <> 'BR' AND "cidade_ibge" IS NULL));

ALTER TABLE "alunas" ADD CONSTRAINT "alunas_endereco_preenchido" CHECK (
  length(btrim("estado")) > 0 AND length(btrim("cidade")) > 0);

-- Sanidade da data (a checagem "não pode ser futura" fica na aplicação:
-- CHECK com a data de hoje não é confiável no PostgreSQL).
ALTER TABLE "alunas" ADD CONSTRAINT "alunas_nascimento_plausivel" CHECK ("data_nascimento" >= DATE '1900-01-01');

-- Justificativa, quando existe, não pode ser texto em branco.
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_justificativa_preenchida" CHECK (
  "justificativa" IS NULL OR length(btrim("justificativa")) > 0);
