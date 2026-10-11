import { pool } from '../db.js';
import { stripe } from './stripe.js';

// Escalões mensais por número de arcas. Fonte única de verdade: o checkout
// (subscriptions.js), o estado da API (routes/billing.js) e o frontend
// (GET /api/billing/plans) derivam todos daqui, para não haver dois sítios
// a discordar sobre o preço.
export const TIERS = [
  { key: 'tier1', min: 1, max: 3, monthly: 29, priceEnv: 'STRIPE_PRICE_TIER1', label: '1–3 arcas' },
  { key: 'tier2', min: 4, max: 10, monthly: 59, priceEnv: 'STRIPE_PRICE_TIER2', label: '4–10 arcas' },
  { key: 'tier3', min: 11, max: 25, monthly: 99, priceEnv: 'STRIPE_PRICE_TIER3', label: '11–25 arcas' },
];

// Acima deste número de arcas falamos com o cliente (sob consulta): não há
// escalão automático, para não cobrar o preço de topo a uma instalação grande.
export const MAX_DEVICES = 25;

// Devolve o escalão que cobre `count` arcas. Zero (conta ainda sem arcas) cai
// no primeiro escalão — é o mínimo cobrável. Acima de MAX_DEVICES não há
// escalão automático: devolve null e quem chama decide (contacto comercial).
export function tierForCount(count) {
  const n = Math.max(0, Number(count) || 0);
  if (n > MAX_DEVICES) return null;
  return TIERS.find((t) => n >= t.min && n <= t.max) || TIERS[0];
}

// Price id do Stripe para um escalão. Sem a variável própria (deploy antigo
// ainda com um único STRIPE_PRICE_ID), cai nesse valor legado para não partir
// instalações existentes.
export function priceIdForTier(key) {
  const tier = TIERS.find((t) => t.key === key);
  const id = tier ? process.env[tier.priceEnv] : null;
  return id || process.env.STRIPE_PRICE_ID || null;
}

// Nº de arcas do restaurante — mesma contagem que admin.js usa para o cliente.
export async function countDevices(restaurantId) {
  const r = await pool.query('SELECT COUNT(*)::int AS count FROM devices WHERE restaurant_id = $1', [
    restaurantId,
  ]);
  return r.rows[0]?.count ?? 0;
}

// Escalão + nº de arcas, para a API (GET /billing/status) e para o frontend.
export async function planState(restaurantId) {
  const deviceCount = await countDevices(restaurantId);
  const tier = tierForCount(deviceCount);
  return {
    deviceCount,
    key: tier?.key ?? null,
    label: tier?.label ?? 'Sob consulta',
    min: tier?.min ?? MAX_DEVICES + 1,
    max: tier?.max ?? null,
    monthly: tier?.monthly ?? null,
    overLimit: deviceCount > MAX_DEVICES,
  };
}

// Lista dos escalões para a landing (rota pública, sem autenticação). São
// valores estáticos — não dependem do Stripe estar configurado.
export function publicPlans() {
  return TIERS.map((t) => ({
    key: t.key,
    label: t.label,
    min: t.min,
    max: t.max,
    monthly: t.monthly,
  }));
}

/**
 * Alinha o preço da subscrição Stripe ao escalão do nº de arcas atual.
 *
 * Chamada depois de criar/emparelhar/desativar uma arca. Contas em trial ainda
 * não têm subscrição Stripe — sai logo. Qualquer erro é apanhado e registado
 * aqui: uma falha a ajustar o escalão NUNCA pode fazer falhar a operação da
 * arca que a despoletou (o cliente fica com a arca a funcionar; acertamos o
 * preço na próxima mudança ou no portal).
 */
export async function syncSubscriptionTier(restaurantId) {
  try {
    const r = await pool.query(
      'SELECT stripe_subscription_id FROM restaurants WHERE id = $1',
      [restaurantId]
    );
    const subscriptionId = r.rows[0]?.stripe_subscription_id;
    if (!subscriptionId || !stripe) return;

    const deviceCount = await countDevices(restaurantId);
    const tier = tierForCount(deviceCount);
    if (!tier) return; // acima do limite: tratado com contacto comercial, não aqui

    const priceId = priceIdForTier(tier.key);
    if (!priceId) return; // sem preços configurados: nada a ajustar

    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const item = subscription.items?.data?.[0];
    if (!item) return;
    if (item.price?.id === priceId) return; // já está no escalão certo

    await stripe.subscriptions.update(subscriptionId, {
      items: [{ id: item.id, price: priceId }],
      // Ajuste proporcional: o cliente paga só a diferença do período em curso.
      proration_behavior: 'create_prorations',
    });
    console.log(
      `[stripe] restaurante ${restaurantId}: escalão atualizado para ${tier.key} (${deviceCount} arcas).`
    );
  } catch (err) {
    console.error(`[stripe] falha a sincronizar o escalão do restaurante ${restaurantId}:`, err);
  }
}
