-- Consentimento RGPD no registo self-service.
-- Guardamos QUANDO (data/hora) e QUAL versão dos Termos/Política o utilizador
-- aceitou. É a prova do consentimento exigida pelo RGPD; a versão permite-nos
-- saber, mais tarde, quem aceitou texto antigo e precisa de re-consentimento.

ALTER TABLE users ADD COLUMN IF NOT EXISTS accepted_terms_at      TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS accepted_terms_version TEXT;
