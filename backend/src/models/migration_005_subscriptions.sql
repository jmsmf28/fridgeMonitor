-- ============================================================
-- Migração: subscrições (Stripe)
-- Associa cada restaurante (cliente) a uma subscrição Stripe e guarda
-- o estado da subscrição, para decidir se o acesso está ativo.
-- subscription_status segue os estados do Stripe:
--   trialing | active | past_due | canceled | unpaid | incomplete ...
-- Corre isto na tua base de dados já existente:
--   psql temp_monitor -f backend/src/models/migration_005_subscriptions.sql
-- ============================================================

ALTER TABLE restaurants
    ADD COLUMN IF NOT EXISTS stripe_customer_id     VARCHAR(255) UNIQUE,
    ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR(255) UNIQUE,
    ADD COLUMN IF NOT EXISTS subscription_status    VARCHAR(30),
    ADD COLUMN IF NOT EXISTS current_period_end     TIMESTAMPTZ;
