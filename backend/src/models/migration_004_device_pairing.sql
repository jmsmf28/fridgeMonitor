-- ============================================================
-- Migração: emparelhamento de dispositivos (pairing)
-- Um dispositivo pode ser provisionado ANTES de ter dono: é criado
-- com restaurant_id NULL e um pairing_code curto. O dono introduz esse
-- código no dashboard para "reclamar" a arca. O código é consumido no
-- emparelhamento (passa a NULL) para não ser reutilizável.
-- Corre isto na tua base de dados já existente:
--   psql temp_monitor -f backend/src/models/migration_004_device_pairing.sql
-- ============================================================

-- Um dispositivo ainda não emparelhado não pertence a nenhum restaurante.
ALTER TABLE devices
    ALTER COLUMN restaurant_id DROP NOT NULL;

-- Código curto (sem o traço) impresso na etiqueta do dispositivo.
-- NULL depois de consumido no emparelhamento.
ALTER TABLE devices
    ADD COLUMN IF NOT EXISTS pairing_code VARCHAR(16) UNIQUE;

-- Data em que o dispositivo foi associado a um restaurante (auditoria).
ALTER TABLE devices
    ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;

-- Nome por omissão para arcas ainda sem dono.
ALTER TABLE devices
    ALTER COLUMN name SET DEFAULT 'Arca por emparelhar';

-- Uma arca emparelhada tem sempre dono; uma por emparelhar não tem claimed_at.
ALTER TABLE devices ADD CONSTRAINT devices_claimed_has_restaurant
    CHECK (restaurant_id IS NOT NULL OR claimed_at IS NULL);
