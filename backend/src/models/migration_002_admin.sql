-- ============================================================
-- Migração: super-admin no painel
-- Adiciona a coluna is_admin aos utilizadores.
-- Corre isto na tua base de dados já existente:
--   psql temp_monitor -f backend/src/models/migration_002_admin.sql
--
-- Depois, marca o TEU email como admin (faz isto UMA vez):
--   psql temp_monitor -c "UPDATE users SET is_admin=TRUE WHERE email='<o-teu-email>';"
-- ============================================================

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;