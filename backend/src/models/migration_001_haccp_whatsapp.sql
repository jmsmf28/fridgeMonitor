-- ============================================================
-- Migração: HACCP report (device_type) + alertas WhatsApp
-- Corre isto na tua base de dados já existente:
--   psql temp_monitor -f backend/src/models/migration_001_haccp_whatsapp.sql
-- ============================================================

ALTER TABLE devices
    ADD COLUMN IF NOT EXISTS device_type VARCHAR(20) NOT NULL DEFAULT 'refrigeration'
    CHECK (device_type IN ('refrigeration', 'freezer'));

ALTER TABLE restaurants
    ADD COLUMN IF NOT EXISTS whatsapp_number VARCHAR(20);

-- Opcional: ajusta os limites das arcas que já tens para os valores HACCP.
-- Revê manualmente antes de correr, pois isto sobrepõe-se aos limites atuais.
-- UPDATE devices SET min_temp = 0, max_temp = 5 WHERE device_type = 'refrigeration';
-- UPDATE devices SET min_temp = -30, max_temp = -18 WHERE device_type = 'freezer';
