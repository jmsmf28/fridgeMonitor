import express from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { stripe, isStripeConfigured } from '../services/stripe.js';
import {
  createCheckoutSession,
  createPortalSession,
  subscriptionState,
  handleStripeEvent,
} from '../services/subscriptions.js';
import { planState, publicPlans } from '../services/pricing.js';
import { sanitizeBody, validateEmail } from '../middleware-sanitize.js';

const router = express.Router();

async function loadRestaurant(restaurantId) {
  const r = await pool.query(
    `SELECT id, name, stripe_customer_id, stripe_subscription_id, subscription_status, current_period_end
     FROM restaurants WHERE id = $1`,
    [restaurantId]
  );
  return r.rows[0] || null;
}

// GET /api/billing/plans — escalões de preço (PÚBLICO, sem autenticação).
// A landing usa isto para mostrar os preços; os valores são estáticos, por isso
// a resposta é útil mesmo sem o Stripe configurado.
router.get('/plans', (req, res) => {
  res.json({ plans: publicPlans() });
});

// GET /api/billing/status — estado da subscrição do restaurante do utilizador
router.get('/status', requireAuth, async (req, res) => {
  if (!isStripeConfigured()) {
    // O plano (escalão + nº de arcas) não depende do Stripe: mostramo-lo na
    // mesma, para o painel indicar o escalão atual mesmo sem pagamentos ativos.
    const plan = req.user.restaurantId
      ? await planState(req.user.restaurantId).catch(() => null)
      : null;
    return res.json({ configured: false, ...subscriptionState({}), ...(plan ? { plan } : {}) });
  }
  try {
    const restaurant = await loadRestaurant(req.user.restaurantId);
    if (!restaurant) return res.status(404).json({ error: 'Restaurante não encontrado.' });
    const plan = await planState(req.user.restaurantId);
    res.json({ configured: true, ...subscriptionState(restaurant), plan });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// POST /api/billing/checkout — devolve o URL da sessão de checkout Stripe
router.post('/checkout', requireAuth, sanitizeBody('restaurantId'), async (req, res) => {
  if (!isStripeConfigured()) {
    return res.status(503).json({ error: 'Pagamentos ainda não estão configurados.' });
  }
  if (!req.user.restaurantId) {
    return res.status(400).json({ error: 'Esta conta não está associada a um restaurante.' });
  }
  try {
    const restaurantId = parseInt(req.body.restaurantId, 10);
    if (isNaN(restaurantId)) {
      return res.status(400).json({ error: 'Restaurant ID inválido.' });
    }

    // Authorization check: ensure user owns the restaurant
    if (restaurantId !== req.user.restaurantId) {
      return res.status(403).json({ error: 'Acesso negado.' });
    }

    const restaurant = await loadRestaurant(restaurantId);
    if (!restaurant) return res.status(404).json({ error: 'Restaurante não encontrado.' });

    const session = await createCheckoutSession(restaurant);
    res.json({ url: session.url });
  } catch (err) {
    if (err.code === 'OVER_DEVICE_LIMIT') {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Não foi possível iniciar o pagamento.' });
  }
});

// POST /api/billing/portal — devolve o URL do portal de gestão da subscrição
router.post('/portal', requireAuth, async (req, res) => {
  if (!isStripeConfigured()) {
    return res.status(503).json({ error: 'Pagamentos ainda não estão configurados.' });
  }
  try {
    const restaurant = await loadRestaurant(req.user.restaurantId);
    if (!restaurant) return res.status(404).json({ error: 'Restaurante não encontrado.' });

    const session = await createPortalSession(restaurant);
    res.json({ url: session.url });
  } catch (err) {
    if (err.code === 'NO_CUSTOMER') {
      return res.status(400).json({ error: 'Ainda não tens uma subscrição para gerir.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Não foi possível abrir a gestão da subscrição.' });
  }
});

// POST /api/billing/webhook — eventos do Stripe (montado em server.js com
// corpo cru, ANTES do express.json, para a assinatura poder ser verificada).
export async function webhookHandler(req, res) {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
    return res.status(503).json({ error: 'Webhook não configurado.' });
  }

  const signature = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('[stripe] assinatura do webhook inválida:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    // Idempotência: o Stripe reentrega eventos (retentativas, reenvios manuais).
    // O INSERT falha com 23505 se já processámos este event.id — nesse caso
    // confirmamos sem reprocessar. Feito ANTES de handleStripeEvent para que
    // uma reentrega não volte a escrever no restaurante.
    const claim = await pool.query(
      `INSERT INTO stripe_events (id, type) VALUES ($1, $2)
       ON CONFLICT (id) DO NOTHING RETURNING id`,
      [event.id, event.type]
    );
    if (claim.rows.length === 0) {
      return res.json({ received: true, duplicate: true });
    }

    await handleStripeEvent(event);
    res.json({ received: true });
  } catch (err) {
    // Se falhámos depois de marcar o evento como visto, libertamos a marca para
    // que a retentativa do Stripe o possa processar de novo.
    if (event?.id) {
      await pool.query('DELETE FROM stripe_events WHERE id = $1', [event.id]).catch(() => {});
    }
    console.error('[stripe] erro a processar webhook:', err);
    // 500 pede ao Stripe para tentar de novo mais tarde.
    res.status(500).end();
  }
}

export default router;
