-- ============================================================
-- Migração: perfil e faturação do restaurante (cliente)
-- Os dados que faltavam para emitir faturas e ter contactos legais:
-- razão social, NIF, morada e pessoa de contacto. Todos opcionais —
-- o cliente preenche-os no dashboard em "Os meus dados".
-- Corre isto na tua base de dados já existente:
--   psql temp_monitor -f backend/src/models/migration_009_restaurant_profile.sql
-- ============================================================

ALTER TABLE restaurants
    ADD COLUMN IF NOT EXISTS legal_name    VARCHAR(200),   -- razão social / nome fiscal
    ADD COLUMN IF NOT EXISTS tax_id        VARCHAR(30),    -- NIF / NIPC
    ADD COLUMN IF NOT EXISTS address_line  VARCHAR(200),   -- rua e número
    ADD COLUMN IF NOT EXISTS postal_code   VARCHAR(20),
    ADD COLUMN IF NOT EXISTS city          VARCHAR(100),
    ADD COLUMN IF NOT EXISTS country       VARCHAR(100) DEFAULT 'Portugal',
    ADD COLUMN IF NOT EXISTS contact_name  VARCHAR(150),   -- pessoa de contacto
    ADD COLUMN IF NOT EXISTS contact_role  VARCHAR(100),   -- função / cargo
    ADD COLUMN IF NOT EXISTS phone         VARCHAR(30),
    ADD COLUMN IF NOT EXISTS billing_email VARCHAR(150);   -- email para faturas
