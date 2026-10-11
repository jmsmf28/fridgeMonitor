-- ============================================================
-- Migração: verificação de email
-- Novas contas (self-registo) começam por verificar o email.
-- Contas JÁ existentes ficam verificadas (grandfathering) para não
-- bloquear acesso a quem já usava a app.
-- Corre isto na tua base de dados já existente:
--   psql temp_monitor -f backend/src/models/migration_006_email_verification.sql
-- ============================================================

-- 1) Adiciona com default TRUE → as linhas existentes ficam verificadas.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE;
-- 2) Passa o default para FALSE → novas contas nascem por verificar.
ALTER TABLE users ALTER COLUMN email_verified SET DEFAULT FALSE;
