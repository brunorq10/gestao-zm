-- Sexo do aluno (pedido de 04/12/2026, indicadores de Alunos).
-- Masculino ou feminino; obrigatório no cadastro (validado na aplicação).
-- Nulo só nos cadastros anteriores: aparecem como "Não informado" até a edição.
CREATE TYPE "Sexo" AS ENUM ('masculino', 'feminino');

ALTER TABLE "alunas" ADD COLUMN "sexo" "Sexo";

CREATE INDEX "alunas_sexo_idx" ON "alunas"("sexo");
