import Stripe from 'stripe';

const secretKey = process.env.STRIPE_SECRET_KEY;

// Cliente Stripe — null quando não configurado (dev sem chaves). Quem chama
// deve verificar `isStripeConfigured()` e degradar com uma mensagem clara em
// vez de rebentar. A app continua a funcionar sem Stripe (ex: em testes).
export const stripe = secretKey
  ? new Stripe(secretKey, { apiVersion: '2024-06-20' })
  : null;

export function isStripeConfigured() {
  return Boolean(stripe);
}

// URL base do frontend, para redirects (checkout, portal, links de email).
export function frontendUrl() {
  const raw = process.env.FRONTEND_ORIGIN;
  if (!raw) {
    throw new Error('FRONTEND_ORIGIN não está definido.');
  }
  return raw.replace(/\/$/, '');
}
