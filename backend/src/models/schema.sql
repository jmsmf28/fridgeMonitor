-- ============================================================
-- Schema PostgreSQL: Sistema de Monitorização de Temperaturas
-- ============================================================

CREATE TABLE restaurants (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    whatsapp_number VARCHAR(20), -- formato internacional, ex: +351912345678, para alertas
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Utilizadores (donos / gestores) que se autenticam via JWT
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL, -- bcrypt
    role VARCHAR(20) NOT NULL DEFAULT 'owner', -- owner | staff
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Cada arca frigorífica é um "device" com o seu próprio token único.
-- Isto isola o impacto se um dispositivo for comprometido.
CREATE TABLE devices (
    id SERIAL PRIMARY KEY,
    restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,          -- ex: "Arca 1 - Cozinha"
    device_token VARCHAR(64) UNIQUE NOT NULL, -- token secreto gerado no backend
    device_type VARCHAR(20) NOT NULL DEFAULT 'refrigeration'
        CHECK (device_type IN ('refrigeration', 'freezer')),
    min_temp NUMERIC(5,2) DEFAULT 0,     -- limite mínimo aceitável (HACCP: 0°C p/ refrigeração, -30°C p/ congelação)
    max_temp NUMERIC(5,2) DEFAULT 5,     -- limite máximo aceitável (HACCP: 5°C p/ refrigeração, -18°C p/ congelação)
    is_active BOOLEAN DEFAULT TRUE,
    last_seen_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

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
