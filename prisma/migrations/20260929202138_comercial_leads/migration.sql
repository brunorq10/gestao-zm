-- CreateEnum
CREATE TYPE "estado_lead" AS ENUM ('novo', 'call_agendada', 'call_realizada', 'fechou', 'nao_fechou');

-- CreateTable
CREATE TABLE "leads" (
    "id" SERIAL NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "whatsapp" VARCHAR(20) NOT NULL,
    "email" VARCHAR(191),
    "pais" CHAR(2),
    "origem_id" INTEGER NOT NULL,
    "data_entrada" DATE NOT NULL,
    "estado" "estado_lead" NOT NULL DEFAULT 'novo',
    "call_agendada_para" TIMESTAMPTZ(3),
    "call_realizada_em" DATE,
    "desfecho_em" DATE,
    "contrato_id" INTEGER,
    "motivo_nao_fechamento_id" INTEGER,
    "motivo_nao_fechamento_detalhe" TEXT,
    "aluna_id" INTEGER,
    "observacoes" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interacoes_lead" (
    "id" SERIAL NOT NULL,
    "lead_id" INTEGER NOT NULL,
    "data" DATE NOT NULL,
    "descricao" TEXT NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "interacoes_lead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "leads_contrato_id_key" ON "leads"("contrato_id");

-- CreateIndex
CREATE INDEX "leads_estado_cancelado_em_idx" ON "leads"("estado", "cancelado_em");

-- CreateIndex
CREATE INDEX "leads_origem_id_idx" ON "leads"("origem_id");

-- CreateIndex
CREATE INDEX "leads_aluna_id_idx" ON "leads"("aluna_id");

-- CreateIndex
CREATE INDEX "leads_motivo_nao_fechamento_id_idx" ON "leads"("motivo_nao_fechamento_id");

-- CreateIndex
CREATE INDEX "leads_nome_idx" ON "leads"("nome");

-- CreateIndex
CREATE INDEX "interacoes_lead_lead_id_idx" ON "interacoes_lead"("lead_id");

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_origem_id_fkey" FOREIGN KEY ("origem_id") REFERENCES "origens_lead"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_aluna_id_fkey" FOREIGN KEY ("aluna_id") REFERENCES "alunas"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_motivo_nao_fechamento_id_fkey" FOREIGN KEY ("motivo_nao_fechamento_id") REFERENCES "motivos_nao_fechamento"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "interacoes_lead" ADD CONSTRAINT "interacoes_lead_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "interacoes_lead" ADD CONSTRAINT "interacoes_lead_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "interacoes_lead" ADD CONSTRAINT "interacoes_lead_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "interacoes_lead" ADD CONSTRAINT "interacoes_lead_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- =====================================================================
-- Complementos escritos à mão
-- =====================================================================

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['leads', 'interacoes_lead'] LOOP
    EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I CHECK ((alterado_em IS NULL) = (alterado_por IS NULL))', t, t || '_alteracao_consistente');
    EXECUTE format($f$ALTER TABLE %I ADD CONSTRAINT %I CHECK (
      (cancelado_em IS NULL AND cancelado_por IS NULL AND cancelamento_justificativa IS NULL)
      OR (cancelado_em IS NOT NULL AND cancelado_por IS NOT NULL
          AND cancelamento_justificativa IS NOT NULL AND length(btrim(cancelamento_justificativa)) > 0))$f$, t, t || '_cancelamento_consistente');
    EXECUTE format('CREATE TRIGGER %I BEFORE DELETE ON %I FOR EACH ROW EXECUTE FUNCTION impedir_exclusao()', t || '_sem_exclusao', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION impedir_exclusao()', t || '_sem_truncate', t);
  END LOOP;
END $$;

-- RN-13: cadastro mínimo.
ALTER TABLE "leads" ADD CONSTRAINT "leads_cadastro_minimo" CHECK (length(btrim("nome")) > 0 AND "whatsapp" ~ '^[0-9]{8,20}$');
-- RN-15: cada estado com o que ele exige.
ALTER TABLE "leads" ADD CONSTRAINT "leads_call_agendada" CHECK ("estado" <> 'call_agendada' OR "call_agendada_para" IS NOT NULL);
ALTER TABLE "leads" ADD CONSTRAINT "leads_call_realizada" CHECK ("estado" <> 'call_realizada' OR "call_realizada_em" IS NOT NULL);
-- RN-18: Fechou ⇔ contrato gerado; RN-16: Não fechou ⇔ motivo.
ALTER TABLE "leads" ADD CONSTRAINT "leads_fechou" CHECK (("estado" = 'fechou') = ("contrato_id" IS NOT NULL));
ALTER TABLE "leads" ADD CONSTRAINT "leads_nao_fechou" CHECK (("estado" = 'nao_fechou') = ("motivo_nao_fechamento_id" IS NOT NULL));
ALTER TABLE "leads" ADD CONSTRAINT "leads_desfecho" CHECK (("estado" IN ('fechou', 'nao_fechou')) = ("desfecho_em" IS NOT NULL));

ALTER TABLE "interacoes_lead" ADD CONSTRAINT "interacoes_lead_descricao" CHECK (length(btrim("descricao")) > 0);
