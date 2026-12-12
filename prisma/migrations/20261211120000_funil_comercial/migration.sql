-- Comercial em funil (11/12/2026): etapa Follow-up, dados da call e
-- objeções. As regras que usam o valor novo do enum ficam na migration
-- seguinte (o PostgreSQL não usa um valor de enum na mesma transação).
-- CreateEnum
CREATE TYPE "temperatura_lead" AS ENUM ('quente', 'morno', 'frio');

-- AlterEnum
ALTER TYPE "estado_lead" ADD VALUE 'follow_up';

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "call_anotacoes" TEXT,
ADD COLUMN     "call_plano_id" INTEGER,
ADD COLUMN     "call_temperatura" "temperatura_lead",
ADD COLUMN     "call_valor_oferecido" DECIMAL(10,2),
ADD COLUMN     "followup_inicio" DATE,
ADD COLUMN     "followup_proximo" DATE;

-- CreateTable
CREATE TABLE "objecoes" (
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

    CONSTRAINT "objecoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads_objecoes" (
    "id" SERIAL NOT NULL,
    "lead_id" INTEGER NOT NULL,
    "objecao_id" INTEGER NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "leads_objecoes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "objecoes_codigo_key" ON "objecoes"("codigo");

-- CreateIndex
CREATE INDEX "objecoes_ativo_cancelado_em_idx" ON "objecoes"("ativo", "cancelado_em");

-- CreateIndex
CREATE INDEX "leads_objecoes_lead_id_cancelado_em_idx" ON "leads_objecoes"("lead_id", "cancelado_em");

-- CreateIndex
CREATE INDEX "leads_objecoes_objecao_id_idx" ON "leads_objecoes"("objecao_id");

-- CreateIndex
CREATE INDEX "leads_call_plano_id_idx" ON "leads"("call_plano_id");

-- CreateIndex
CREATE INDEX "leads_followup_proximo_idx" ON "leads"("followup_proximo");

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_call_plano_id_fkey" FOREIGN KEY ("call_plano_id") REFERENCES "planos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "objecoes" ADD CONSTRAINT "objecoes_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "objecoes" ADD CONSTRAINT "objecoes_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "objecoes" ADD CONSTRAINT "objecoes_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leads_objecoes" ADD CONSTRAINT "leads_objecoes_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leads_objecoes" ADD CONSTRAINT "leads_objecoes_objecao_id_fkey" FOREIGN KEY ("objecao_id") REFERENCES "objecoes"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leads_objecoes" ADD CONSTRAINT "leads_objecoes_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leads_objecoes" ADD CONSTRAINT "leads_objecoes_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leads_objecoes" ADD CONSTRAINT "leads_objecoes_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;



-- =====================================================================
-- Complementos escritos à mão
-- =====================================================================

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['objecoes','leads_objecoes']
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
    -- RN-86: nada se exclui.
    EXECUTE format('CREATE TRIGGER %I BEFORE DELETE ON %I FOR EACH ROW EXECUTE FUNCTION impedir_exclusao()', t || '_sem_exclusao', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION impedir_exclusao()', t || '_sem_truncate', t);
  END LOOP;
END $$;

ALTER TABLE "objecoes" ADD CONSTRAINT "objecoes_nome" CHECK (length(btrim("nome")) > 0);
-- A mesma objeção vale uma vez por lead (a cancelada não conta).
CREATE UNIQUE INDEX "leads_objecoes_ativa_unica" ON "leads_objecoes"("lead_id", "objecao_id") WHERE "cancelado_em" IS NULL;
ALTER TABLE "leads" ADD CONSTRAINT "leads_call_valor_oferecido" CHECK ("call_valor_oferecido" IS NULL OR "call_valor_oferecido" > 0);
ALTER TABLE "leads" ADD CONSTRAINT "leads_followup_datas" CHECK ("followup_proximo" IS NULL OR ("followup_inicio" IS NOT NULL AND "followup_proximo" >= "followup_inicio"));
