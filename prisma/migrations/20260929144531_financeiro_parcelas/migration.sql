-- CreateEnum
CREATE TYPE "tipo_parcela" AS ENUM ('entrada_unica', 'mensal', 'cobranca_estorno');

-- CreateEnum
CREATE TYPE "tipo_recebimento" AS ENUM ('baixa', 'estorno', 'estorno_operadora');

-- CreateTable
CREATE TABLE "parcelas" (
    "id" SERIAL NOT NULL,
    "contrato_id" INTEGER NOT NULL,
    "condicao_pagamento_id" INTEGER NOT NULL,
    "tipo" "tipo_parcela" NOT NULL,
    "numero" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "vencimento" DATE NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "multa" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "recebimento_origem_id" INTEGER,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "parcelas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recebimentos" (
    "id" SERIAL NOT NULL,
    "parcela_id" INTEGER NOT NULL,
    "tipo" "tipo_recebimento" NOT NULL,
    "estorno_de_id" INTEGER,
    "data" DATE NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "valor_encargos" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "valor_liquido" DECIMAL(10,2),
    "forma_pagamento_id" INTEGER NOT NULL,
    "automatico" BOOLEAN NOT NULL DEFAULT false,
    "observacao" TEXT,
    "justificativa" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "recebimentos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "parcelas_recebimento_origem_id_key" ON "parcelas"("recebimento_origem_id");

-- CreateIndex
CREATE INDEX "parcelas_contrato_id_idx" ON "parcelas"("contrato_id");

-- CreateIndex
CREATE INDEX "parcelas_condicao_pagamento_id_idx" ON "parcelas"("condicao_pagamento_id");

-- CreateIndex
CREATE INDEX "parcelas_vencimento_cancelado_em_idx" ON "parcelas"("vencimento", "cancelado_em");

-- CreateIndex
CREATE UNIQUE INDEX "recebimentos_estorno_de_id_key" ON "recebimentos"("estorno_de_id");

-- CreateIndex
CREATE INDEX "recebimentos_parcela_id_idx" ON "recebimentos"("parcela_id");

-- CreateIndex
CREATE INDEX "recebimentos_data_idx" ON "recebimentos"("data");

-- CreateIndex
CREATE INDEX "recebimentos_forma_pagamento_id_idx" ON "recebimentos"("forma_pagamento_id");

-- AddForeignKey
ALTER TABLE "parcelas" ADD CONSTRAINT "parcelas_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "parcelas" ADD CONSTRAINT "parcelas_condicao_pagamento_id_fkey" FOREIGN KEY ("condicao_pagamento_id") REFERENCES "contrato_condicoes_pagamento"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "parcelas" ADD CONSTRAINT "parcelas_recebimento_origem_id_fkey" FOREIGN KEY ("recebimento_origem_id") REFERENCES "recebimentos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "parcelas" ADD CONSTRAINT "parcelas_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "parcelas" ADD CONSTRAINT "parcelas_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "parcelas" ADD CONSTRAINT "parcelas_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "recebimentos" ADD CONSTRAINT "recebimentos_parcela_id_fkey" FOREIGN KEY ("parcela_id") REFERENCES "parcelas"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "recebimentos" ADD CONSTRAINT "recebimentos_forma_pagamento_id_fkey" FOREIGN KEY ("forma_pagamento_id") REFERENCES "formas_pagamento"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "recebimentos" ADD CONSTRAINT "recebimentos_estorno_de_id_fkey" FOREIGN KEY ("estorno_de_id") REFERENCES "recebimentos"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "recebimentos" ADD CONSTRAINT "recebimentos_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "recebimentos" ADD CONSTRAINT "recebimentos_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "recebimentos" ADD CONSTRAINT "recebimentos_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- =====================================================================
-- Complementos escritos à mão
-- =====================================================================

-- Blocos de autoria e cancelamento (mesma regra das demais tabelas) e RN-86.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['parcelas', 'recebimentos'] LOOP
    EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I CHECK ((alterado_em IS NULL) = (alterado_por IS NULL))', t, t || '_alteracao_consistente');
    EXECUTE format($f$ALTER TABLE %I ADD CONSTRAINT %I CHECK (
      (cancelado_em IS NULL AND cancelado_por IS NULL AND cancelamento_justificativa IS NULL)
      OR (cancelado_em IS NOT NULL AND cancelado_por IS NOT NULL
          AND cancelamento_justificativa IS NOT NULL AND length(btrim(cancelamento_justificativa)) > 0))$f$, t, t || '_cancelamento_consistente');
    EXECUTE format('CREATE TRIGGER %I BEFORE DELETE ON %I FOR EACH ROW EXECUTE FUNCTION impedir_exclusao()', t || '_sem_exclusao', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION impedir_exclusao()', t || '_sem_truncate', t);
  END LOOP;
END $$;

-- Parcelas: valores e numeração coerentes.
ALTER TABLE "parcelas" ADD CONSTRAINT "parcelas_valores" CHECK ("valor" > 0 AND "multa" >= 0 AND "multa" <= "valor");
ALTER TABLE "parcelas" ADD CONSTRAINT "parcelas_numeracao" CHECK ("numero" >= 1 AND "numero" <= "total");
ALTER TABLE "parcelas" ADD CONSTRAINT "parcelas_entrada_unica" CHECK ("tipo" <> 'entrada_unica' OR ("numero" = 1 AND "total" = 1));
-- RN-71: cobrança de estorno sempre aponta o estorno que a gerou (e só ela).
ALTER TABLE "parcelas" ADD CONSTRAINT "parcelas_cobranca_estorno" CHECK (("tipo" = 'cobranca_estorno') = ("recebimento_origem_id" IS NOT NULL));
ALTER TABLE "parcelas" ADD CONSTRAINT "parcelas_multa_so_na_cobranca" CHECK ("tipo" = 'cobranca_estorno' OR "multa" = 0);
CREATE UNIQUE INDEX "parcelas_parte_numero_unico" ON "parcelas"("condicao_pagamento_id", "numero") WHERE "cancelado_em" IS NULL AND "tipo" <> 'cobranca_estorno';

-- Recebimentos.
ALTER TABLE "recebimentos" ADD CONSTRAINT "recebimentos_valores" CHECK (
  "valor" > 0 AND "valor_encargos" >= 0 AND ("valor_liquido" IS NULL OR "valor_liquido" >= 0));
-- RN-72: estorno aponta a baixa que anula e traz justificativa; baixa não aponta nada.
ALTER TABLE "recebimentos" ADD CONSTRAINT "recebimentos_estorno" CHECK (
  ("tipo" = 'baixa') = ("estorno_de_id" IS NULL)
  AND ("tipo" = 'baixa' OR ("justificativa" IS NOT NULL AND length(btrim("justificativa")) > 0)));
-- RN-60: só a entrada quitada na origem nasce automática (e é baixa).
ALTER TABLE "recebimentos" ADD CONSTRAINT "recebimentos_automatico" CHECK (NOT "automatico" OR "tipo" = 'baixa');
-- RN-63: baixa manual sempre com o líquido; a automática fica "a conferir".
ALTER TABLE "recebimentos" ADD CONSTRAINT "recebimentos_liquido_na_baixa_manual" CHECK ("automatico" OR "tipo" <> 'baixa' OR "valor_liquido" IS NOT NULL);

-- Contratos existentes: parcelas geradas das partes ativas (mesma regra de
-- lib/regras/parcelas.ts), com a autoria da parte.
INSERT INTO "parcelas" ("contrato_id", "condicao_pagamento_id", "tipo", "numero", "total", "vencimento", "valor", "criado_por")
SELECT p."contrato_id", p."id", 'entrada_unica', 1, 1, p."data_primeiro_vencimento", p."valor", p."criado_por"
FROM "contrato_condicoes_pagamento" p JOIN "contratos" c ON c."id" = p."contrato_id"
WHERE p."cancelado_em" IS NULL AND c."cancelado_em" IS NULL AND p."quitacao_na_origem";

INSERT INTO "parcelas" ("contrato_id", "condicao_pagamento_id", "tipo", "numero", "total", "vencimento", "valor", "criado_por")
SELECT p."contrato_id", p."id", 'mensal', k, p."quantidade_parcelas",
       (p."data_primeiro_vencimento" + make_interval(months => k - 1))::date,
       CASE WHEN k < p."quantidade_parcelas" THEN trunc(p."valor" / p."quantidade_parcelas", 2)
            ELSE p."valor" - trunc(p."valor" / p."quantidade_parcelas", 2) * (p."quantidade_parcelas" - 1) END,
       p."criado_por"
FROM "contrato_condicoes_pagamento" p JOIN "contratos" c ON c."id" = p."contrato_id"
CROSS JOIN LATERAL generate_series(1, p."quantidade_parcelas") AS k
WHERE p."cancelado_em" IS NULL AND c."cancelado_em" IS NULL AND NOT p."quitacao_na_origem";

-- RN-60: a entrada quitada na origem já nasce paga; o líquido fica a conferir.
INSERT INTO "recebimentos" ("parcela_id", "tipo", "data", "valor", "forma_pagamento_id", "automatico", "criado_por")
SELECT pa."id", 'baixa', pa."vencimento", pa."valor", p."forma_pagamento_id", true, pa."criado_por"
FROM "parcelas" pa JOIN "contrato_condicoes_pagamento" p ON p."id" = pa."condicao_pagamento_id"
WHERE pa."tipo" = 'entrada_unica';
