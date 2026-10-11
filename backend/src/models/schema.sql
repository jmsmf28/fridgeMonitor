-- ============================================================
-- Schema PostgreSQL: Sistema de Monitorização de Temperaturas
-- ============================================================

CREATE TABLE restaurants (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    whatsapp_number VARCHAR(20), -- formato internacional, ex: +351912345678, para alertas
    -- Subscrição (Stripe). NULL em subscription_status = sem estado definido,
    -- tratado como ativo por omissão (contas antigas / admin).
    stripe_customer_id VARCHAR(255) UNIQUE,
    stripe_subscription_id VARCHAR(255) UNIQUE,
    subscription_status VARCHAR(30),   -- trialing | active | demo | past_due | canceled ...
    current_period_end TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Utilizadores (donos / gestores) que se autenticam via JWT.
-- restaurant_id é NULL para o super-admin, que não é cliente de nenhum
-- restaurante (administra os clientes, mas não é um deles).
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    restaurant_id INTEGER REFERENCES restaurants(id) ON DELETE CASCADE,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL, -- bcrypt
    role VARCHAR(20) NOT NULL DEFAULT 'owner', -- owner | staff
    is_admin BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE = super-admin (sem restaurante)
    email_verified BOOLEAN NOT NULL DEFAULT FALSE, -- contas self-service confirmam o email
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Cada arca frigorífica é um "device" com o seu próprio token único.
-- Isto isola o impacto se um dispositivo for comprometido.
-- restaurant_id é NULL enquanto a arca ainda não foi emparelhada:
-- um dispositivo pode ser provisionado antes de ter dono e é reclamado
-- depois com o pairing_code no dashboard.
CREATE TABLE devices (
    id SERIAL PRIMARY KEY,
    restaurant_id INTEGER REFERENCES restaurants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL DEFAULT 'Arca por emparelhar',
    device_token VARCHAR(64) UNIQUE NOT NULL, -- token secreto que o firmware envia
    pairing_code VARCHAR(16) UNIQUE,          -- código curto da etiqueta; NULL depois de emparelhado
    device_type VARCHAR(20) NOT NULL DEFAULT 'refrigeration'
        CHECK (device_type IN ('refrigeration', 'freezer')),
    min_temp NUMERIC(5,2) DEFAULT 0,     -- limite mínimo aceitável (HACCP: 0°C p/ refrigeração, -30°C p/ congelação)
    max_temp NUMERIC(5,2) DEFAULT 5,     -- limite máximo aceitável (HACCP: 5°C p/ refrigeração, -18°C p/ congelação)
    is_active BOOLEAN DEFAULT TRUE,
    last_seen_at TIMESTAMPTZ,
    claimed_at TIMESTAMPTZ,              -- quando foi associado a um restaurante
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Uma arca emparelhada tem dono; uma por emparelhar não.
-- (Garante invariantes básicas sem bloquear dispositivos sem dono.)
ALTER TABLE devices ADD CONSTRAINT devices_claimed_has_restaurant
    CHECK (restaurant_id IS NOT NULL OR claimed_at IS NULL);

CREATE TABLE temperature_logs (
    id BIGSERIAL PRIMARY KEY,
    device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    temperature NUMERIC(6,2) NOT NULL,
    is_valid BOOLEAN DEFAULT TRUE,        -- false = leitura fora do intervalo plausível
    recorded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_logs_device_time ON temperature_logs(device_id, recorded_at DESC);

-- Regista alertas disparados (temperatura fora do intervalo, device offline, etc.)
CREATE TABLE alerts (
    id SERIAL PRIMARY KEY,
    device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    type VARCHAR(30) NOT NULL,   -- 'high_temp' | 'low_temp' | 'invalid_reading' | 'offline'
    message TEXT,
    resolved BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
