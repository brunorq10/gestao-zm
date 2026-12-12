-- Comercial em funil (11/12/2026): regras da etapa Follow-up.

-- Follow-up tem início e próximo contato.
ALTER TABLE "leads" ADD CONSTRAINT "leads_follow_up" CHECK ("estado" <> 'follow_up' OR ("followup_inicio" IS NOT NULL AND "followup_proximo" IS NOT NULL));

-- RN-16: o motivo do não fechamento é obrigatório no follow-up e no Perdido.
-- Depois de um Fechou pelo follow-up, o motivo inicial fica registrado.
ALTER TABLE "leads" DROP CONSTRAINT "leads_nao_fechou";
ALTER TABLE "leads" ADD CONSTRAINT "leads_nao_fechou" CHECK ("estado" NOT IN ('follow_up', 'nao_fechou') OR "motivo_nao_fechamento_id" IS NOT NULL);
