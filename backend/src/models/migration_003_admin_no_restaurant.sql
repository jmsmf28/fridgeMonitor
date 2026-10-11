-- ============================================================
-- Migração: admin sem restaurante
-- Um administrador NÃO é um cliente: não tem restaurante nem arcas.
-- Torna restaurant_id opcional (NULL = utilizador de administração).
-- Corre isto na tua base de dados já existente:
--   psql temp_monitor -f backend/src/models/migration_003_admin_no_restaurant.sql
-- ============================================================

ALTER TABLE users
    ALTER COLUMN restaurant_id DROP NOT NULL;