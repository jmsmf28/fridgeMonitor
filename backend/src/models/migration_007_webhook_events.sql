-- ============================================================
-- Migração 007 — Idempotência de webhooks do Stripe
-- ============================================================
-- O Stripe reentrega eventos (retentativas automáticas, reenvios manuais do
-- painel). Sem dedupe, o mesmo evento podia ser processado duas vezes. Esta
-- tabela guarda os ids já vistos; o webhook ignora os repetidos.
--
-- A coluna `id` usa o id do próprio evento Stripe (ex.: "evt_..."), que é
-- único por evento — é a chave natural da deduplicação.

CREATE TABLE IF NOT EXISTS stripe_events (
    id VARCHAR(255) PRIMARY KEY,   -- event.id do Stripe
    type VARCHAR(80),              -- event.type, só para diagnóstico
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índice para a limpeza periódica por antiguidade (server.js).
CREATE INDEX IF NOT EXISTS idx_stripe_events_received ON stripe_events(received_at);
