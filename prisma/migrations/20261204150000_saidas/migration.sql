-- Saídas (despesas da consultoria) — 04/12/2026. Regras decididas com o
-- usuário (o BRD não trata despesas); ver docs/ADIADO.md.

-- CreateEnum
CREATE TYPE "forma_pagamento_despesa" AS ENUM ('pix', 'boleto', 'cartao_credito', 'debito_automatico', 'transferencia', 'dinheiro');

-- CreateTable
CREATE TABLE "categorias_despesa" (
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

    CONSTRAINT "categorias_despesa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "despesas_fixas" (
    "id" SERIAL NOT NULL,
    "descricao" VARCHAR(120) NOT NULL,
    "categoria_id" INTEGER NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "dia_vencimento" INTEGER NOT NULL,
    "forma" "forma_pagamento_despesa" NOT NULL,
    "pagamento_automatico" BOOLEAN NOT NULL,
    "inicio" DATE NOT NULL,
    "fim" DATE,
    "observacao" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "despesas_fixas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "despesas" (
    "id" SERIAL NOT NULL,
    "descricao" VARCHAR(120) NOT NULL,
    "categoria_id" INTEGER NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "vencimento" DATE NOT NULL,
    "forma" "forma_pagamento_despesa" NOT NULL,
    "pagamento_automatico" BOOLEAN NOT NULL,
    "pago_em" DATE,
    "despesa_fixa_id" INTEGER,
    "competencia" DATE,
    "observacao" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_por" INTEGER NOT NULL,
    "alterado_em" TIMESTAMPTZ(3),
    "alterado_por" INTEGER,
    "cancelado_em" TIMESTAMPTZ(3),
    "cancelado_por" INTEGER,
    "cancelamento_justificativa" TEXT,

    CONSTRAINT "despesas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categorias_despesa_codigo_key" ON "categorias_despesa"("codigo");

-- CreateIndex
CREATE INDEX "categorias_despesa_ativo_cancelado_em_idx" ON "categorias_despesa"("ativo", "cancelado_em");

-- CreateIndex
CREATE INDEX "despesas_fixas_cancelado_em_idx" ON "despesas_fixas"("cancelado_em");

-- CreateIndex
CREATE INDEX "despesas_vencimento_idx" ON "despesas"("vencimento");

-- CreateIndex
CREATE INDEX "despesas_pago_em_idx" ON "despesas"("pago_em");

-- CreateIndex
CREATE INDEX "despesas_categoria_id_idx" ON "despesas"("categoria_id");

-- CreateIndex
CREATE INDEX "despesas_cancelado_em_idx" ON "despesas"("cancelado_em");

-- CreateIndex
CREATE UNIQUE INDEX "despesas_despesa_fixa_id_competencia_key" ON "despesas"("despesa_fixa_id", "competencia");

-- AddForeignKey
ALTER TABLE "categorias_despesa" ADD CONSTRAINT "categorias_despesa_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "categorias_despesa" ADD CONSTRAINT "categorias_despesa_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "categorias_despesa" ADD CONSTRAINT "categorias_despesa_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "despesas_fixas" ADD CONSTRAINT "despesas_fixas_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "despesas_fixas" ADD CONSTRAINT "despesas_fixas_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "despesas_fixas" ADD CONSTRAINT "despesas_fixas_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "despesas_fixas" ADD CONSTRAINT "despesas_fixas_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categorias_despesa"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_criado_por_fkey" FOREIGN KEY ("criado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_alterado_por_fkey" FOREIGN KEY ("alterado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_cancelado_por_fkey" FOREIGN KEY ("cancelado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categorias_despesa"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_despesa_fixa_id_fkey" FOREIGN KEY ("despesa_fixa_id") REFERENCES "despesas_fixas"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;


-- =====================================================================
-- Complementos escritos à mão
-- =====================================================================

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['categorias_despesa','despesas_fixas','despesas']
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

-- Categorias: mesma sanidade das outras listas.
ALTER TABLE "categorias_despesa" ADD CONSTRAINT "categorias_despesa_nome" CHECK (length(btrim("nome")) > 0);
ALTER TABLE "categorias_despesa" ADD CONSTRAINT "categorias_despesa_sem_justificativa" CHECK ("exige_justificativa" = false);

-- Despesa fixa: valor positivo, dia válido, meses no dia 1, fim depois do início.
ALTER TABLE "despesas_fixas" ADD CONSTRAINT "despesas_fixas_descricao" CHECK (length(btrim("descricao")) > 0);
ALTER TABLE "despesas_fixas" ADD CONSTRAINT "despesas_fixas_valor" CHECK ("valor" > 0);
ALTER TABLE "despesas_fixas" ADD CONSTRAINT "despesas_fixas_dia" CHECK ("dia_vencimento" BETWEEN 1 AND 31);
ALTER TABLE "despesas_fixas" ADD CONSTRAINT "despesas_fixas_meses" CHECK (
  extract(day FROM "inicio") = 1 AND ("fim" IS NULL OR (extract(day FROM "fim") = 1 AND "fim" >= "inicio")));

-- Lançamento: valor positivo; competência só (e sempre) no gerado da fixa.
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_descricao" CHECK (length(btrim("descricao")) > 0);
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_valor" CHECK ("valor" > 0);
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_competencia" CHECK (
  ("despesa_fixa_id" IS NULL) = ("competencia" IS NULL) AND ("competencia" IS NULL OR extract(day FROM "competencia") = 1));

-- Categorias iniciais (as mesmas do seed). Só se a conta "sistema" já existir;
-- num banco novo, o seed as cria.
INSERT INTO "categorias_despesa" ("codigo", "nome", "ordem", "criado_por")
SELECT v.codigo, v.nome, v.ordem, u.id
FROM (VALUES
  ('marketing', 'Marketing', 1),
  ('treinamento', 'Treinamento', 2),
  ('impostos', 'Impostos', 3),
  ('ferramentas', 'Ferramentas e software', 4),
  ('pessoal', 'Pessoal', 5),
  ('estrutura', 'Estrutura', 6),
  ('outros', 'Outros', 7)
) AS v(codigo, nome, ordem)
CROSS JOIN (SELECT id FROM "usuarios" WHERE "email" = 'sistema@sistema.local') u
ON CONFLICT ("codigo") DO NOTHING;
