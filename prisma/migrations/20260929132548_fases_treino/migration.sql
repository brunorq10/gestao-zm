-- CreateTable
CREATE TABLE "fases_treino" (
    "id" SERIAL NOT NULL,
    "contrato_id" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "data_inicio" DATE NOT NULL,
    "fotos_em" DATE,
    "anamnese_em" DATE,
    "montagem_em" DATE,
    "dieta_enviada_em" DATE,
    "call_entrega_em" DATE,
    "observacoes" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "fases_treino_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fases_previsao_original" (
    "id" SERIAL NOT NULL,
    "contrato_id" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "inicio_previsto" DATE NOT NULL,
    "fim_previsto" DATE NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "fases_previsao_original_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ajustes_fase" (
    "id" SERIAL NOT NULL,
    "fase_id" INTEGER NOT NULL,
    "data" DATE NOT NULL,
    "descricao" TEXT NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "ajustes_fase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avaliacoes_posturais" (
    "id" SERIAL NOT NULL,
    "contrato_id" INTEGER NOT NULL,
    "fase_id" INTEGER NOT NULL,
    "data" DATE NOT NULL,
    "alem_do_saldo" BOOLEAN NOT NULL DEFAULT false,
    "justificativa" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "avaliacoes_posturais_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fases_treino_contrato_id_numero_idx" ON "fases_treino"("contrato_id", "numero");

-- CreateIndex
CREATE INDEX "fases_treino_cancelado_em_idx" ON "fases_treino"("cancelado_em");

-- CreateIndex
CREATE INDEX "fases_previsao_original_contrato_id_numero_idx" ON "fases_previsao_original"("contrato_id", "numero");

-- CreateIndex
CREATE INDEX "ajustes_fase_fase_id_idx" ON "ajustes_fase"("fase_id");

-- CreateIndex
CREATE INDEX "avaliacoes_posturais_contrato_id_idx" ON "avaliacoes_posturais"("contrato_id");

-- CreateIndex
CREATE INDEX "avaliacoes_posturais_fase_id_idx" ON "avaliacoes_posturais"("fase_id");

-- AddForeignKey
ALTER TABLE "fases_treino" ADD CONSTRAINT "fases_treino_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fases_treino" ADD CONSTRAINT "fases_treino_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fases_treino" ADD CONSTRAINT "fases_treino_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fases_treino" ADD CONSTRAINT "fases_treino_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fases_previsao_original" ADD CONSTRAINT "fases_previsao_original_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fases_previsao_original" ADD CONSTRAINT "fases_previsao_original_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fases_previsao_original" ADD CONSTRAINT "fases_previsao_original_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fases_previsao_original" ADD CONSTRAINT "fases_previsao_original_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ajustes_fase" ADD CONSTRAINT "ajustes_fase_fase_id_fkey" FOREIGN KEY ("fase_id") REFERENCES "fases_treino"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ajustes_fase" ADD CONSTRAINT "ajustes_fase_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ajustes_fase" ADD CONSTRAINT "ajustes_fase_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ajustes_fase" ADD CONSTRAINT "ajustes_fase_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "avaliacoes_posturais" ADD CONSTRAINT "avaliacoes_posturais_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "avaliacoes_posturais" ADD CONSTRAINT "avaliacoes_posturais_fase_id_fkey" FOREIGN KEY ("fase_id") REFERENCES "fases_treino"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "avaliacoes_posturais" ADD CONSTRAINT "avaliacoes_posturais_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "avaliacoes_posturais" ADD CONSTRAINT "avaliacoes_posturais_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "avaliacoes_posturais" ADD CONSTRAINT "avaliacoes_posturais_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- =====================================================================
-- Complementos escritos à mão
-- =====================================================================

-- Blocos de autoria e cancelamento (mesma regra das demais tabelas).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['fases_treino', 'fases_previsao_original', 'ajustes_fase', 'avaliacoes_posturais'] LOOP
    EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I CHECK ((alterado_em IS NULL) = (alterado_por IS NULL))', t, t || '_alteracao_consistente');
    EXECUTE format($f$ALTER TABLE %I ADD CONSTRAINT %I CHECK (
      (cancelado_em IS NULL AND cancelado_por IS NULL AND cancelamento_justificativa IS NULL)
      OR (cancelado_em IS NOT NULL AND cancelado_por IS NOT NULL
          AND cancelamento_justificativa IS NOT NULL AND length(btrim(cancelamento_justificativa)) > 0))$f$, t, t || '_cancelamento_consistente');
    -- RN-86: nada se exclui.
    EXECUTE format('CREATE TRIGGER %I BEFORE DELETE ON %I FOR EACH ROW EXECUTE FUNCTION impedir_exclusao()', t || '_sem_exclusao', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION impedir_exclusao()', t || '_sem_truncate', t);
  END LOOP;
END $$;

-- RN-47, RN-49: uma fase por número em cada contrato (entre as não canceladas).
ALTER TABLE "fases_treino" ADD CONSTRAINT "fases_treino_numero_positivo" CHECK ("numero" >= 1);
CREATE UNIQUE INDEX "fases_treino_contrato_numero_unico" ON "fases_treino"("contrato_id", "numero") WHERE "cancelado_em" IS NULL;

-- RN-53 a RN-55: o que acontece na fase não é anterior ao seu início.
ALTER TABLE "fases_treino" ADD CONSTRAINT "fases_treino_datas_na_fase" CHECK (
  ("fotos_em" IS NULL OR "fotos_em" >= "data_inicio")
  AND ("anamnese_em" IS NULL OR "anamnese_em" >= "data_inicio")
  AND ("montagem_em" IS NULL OR "montagem_em" >= "data_inicio")
  AND ("dieta_enviada_em" IS NULL OR "dieta_enviada_em" >= "data_inicio")
  AND ("call_entrega_em" IS NULL OR "call_entrega_em" >= "data_inicio"));

-- RN-56: ajuste sempre com descrição.
ALTER TABLE "ajustes_fase" ADD CONSTRAINT "ajustes_fase_descricao_preenchida" CHECK (length(btrim("descricao")) > 0);

-- RN-52, RN-87: avaliação além do saldo só com justificativa.
ALTER TABLE "avaliacoes_posturais" ADD CONSTRAINT "avaliacoes_posturais_justificativa_alem_do_saldo" CHECK (
  NOT "alem_do_saldo" OR ("justificativa" IS NOT NULL AND length(btrim("justificativa")) > 0));

-- Seção 18: a previsão original nunca muda. Só aceita o cancelamento (uma vez),
-- quando a data do 1º treino é corrigida (RN-58) ou a entrega desfeita (RN-57).
ALTER TABLE "fases_previsao_original" ADD CONSTRAINT "fases_previsao_original_periodo" CHECK ("numero" >= 1 AND "fim_previsto" > "inicio_previsto");
CREATE UNIQUE INDEX "fases_previsao_original_contrato_numero_unico" ON "fases_previsao_original"("contrato_id", "numero") WHERE "cancelado_em" IS NULL;

CREATE FUNCTION previsao_original_so_cancela() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.cancelado_em IS NOT NULL
     OR NEW.contrato_id <> OLD.contrato_id OR NEW.numero <> OLD.numero
     OR NEW.inicio_previsto <> OLD.inicio_previsto OR NEW.fim_previsto <> OLD.fim_previsto
     OR NEW.criado_em <> OLD.criado_em OR NEW.criado_por <> OLD.criado_por THEN
    RAISE EXCEPTION 'Seção 18: a previsão original não muda; só pode ser cancelada com justificativa.';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "fases_previsao_original_so_cancela" BEFORE UPDATE ON "fases_previsao_original" FOR EACH ROW EXECUTE FUNCTION previsao_original_so_cancela();

-- RN-45: contratos que já receberam o treino inicial ganham a Fase 1 e a
-- previsão original (autoria de quem registrou por último no contrato).
INSERT INTO "fases_treino" ("contrato_id", "numero", "data_inicio", "criado_por")
SELECT "id", 1, "data_primeiro_treino", COALESCE("alterado_por", "criado_por")
FROM "contratos" WHERE "data_primeiro_treino" IS NOT NULL AND "cancelado_em" IS NULL;

INSERT INTO "fases_previsao_original" ("contrato_id", "numero", "inicio_previsto", "fim_previsto", "criado_por")
SELECT c."id", k + 1,
       c."data_primeiro_treino" + k * c."intervalo_troca_semanas" * 7,
       LEAST(c."data_primeiro_treino" + (k + 1) * c."intervalo_troca_semanas" * 7,
             (c."data_primeiro_treino" + make_interval(months => c."duracao_meses"))::date),
       COALESCE(c."alterado_por", c."criado_por")
FROM "contratos" c
CROSS JOIN LATERAL generate_series(0, 200) AS k
WHERE c."data_primeiro_treino" IS NOT NULL AND c."cancelado_em" IS NULL
  AND c."data_primeiro_treino" + k * c."intervalo_troca_semanas" * 7
      < (c."data_primeiro_treino" + make_interval(months => c."duracao_meses"))::date;
