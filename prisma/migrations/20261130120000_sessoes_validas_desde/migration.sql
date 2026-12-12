-- Encerrar sessões de verdade (decisão de 30/11/2026): sessão emitida antes
-- deste instante deixa de valer. Nulo = nenhum corte.
ALTER TABLE "usuarios" ADD COLUMN "sessoes_validas_desde" TIMESTAMPTZ(3);
