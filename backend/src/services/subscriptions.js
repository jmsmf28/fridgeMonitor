import { stripe, frontendUrl } from './stripe.js';
import { pool } from '../db.js';
import { countDevices, tierForCount, priceIdForTier } from './pricing.js';

// Estados Stripe que dão acesso sem prazo próprio. 'trialing' e 'demo' são
// acessos COM prazo (ver subscriptionState): valem enquanto current_period_end
// estiver no futuro. Sem essa verificação, o período de teste self-service
// nunca expirava — nenhum webhook o vem encerrar, porque não há subscrição
// Stripe associada.
const UNLIMITED_STATUSES = new Set(['active']);

// Cria (ou reutiliza) o customer Stripe do restaurante e guarda o id.
export async function ensureCustomer(restaurant) {
  if (restaurant.stripe_customer_id) return restaurant.stripe_customer_id;

  const customer = await stripe.customers.create({
    name: restaurant.name,
    metadata: { restaurantId: String(restaurant.id) },
  });

  await pool.query('UPDATE restaurants SET stripe_customer_id = $1 WHERE id = $2', [
    customer.id,
    restaurant.id,
  ]);
  return customer.id;
}

// Sessão de checkout (subscrição). O restaurantId viaja em client_reference_id
// e nos metadados da subscrição, para o webhook saber a quem associar.
// O preço é escolhido pelo escalão do nº de arcas ATUAL do restaurante: quem
// entra com 2 arcas paga o tier1; se depois crescer, syncSubscriptionTier
// ajusta a subscrição existente.
export async function createCheckoutSession(restaurant) {
  const tier = tierForCount(await countDevices(restaurant.id));
  if (!tier) {
    throw Object.assign(new Error('Acima de 25 arcas o plano é sob consulta.'), {
      code: 'OVER_DEVICE_LIMIT',
    });
  }
  const priceId = priceIdForTier(tier.key);
  if (!priceId) throw new Error('Preços Stripe não estão definidos (STRIPE_PRICE_TIER1..3).');

  const customerId = await ensureCustomer(restaurant);

  return stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: String(restaurant.id),
    subscription_data: { metadata: { restaurantId: String(restaurant.id) } },
    success_url: `${frontendUrl()}/dashboard?checkout=success`,
    cancel_url: `${frontendUrl()}/dashboard?checkout=cancel`,
  });
}

// Portal de gestão da subscrição (Stripe Billing Portal): o cliente gere
// método de pagamento, faturas e cancelamento sem passar por nós.
export async function createPortalSession(restaurant) {
  if (!restaurant.stripe_customer_id) {
    throw Object.assign(new Error('Ainda não há uma subscrição para gerir.'), { code: 'NO_CUSTOMER' });
  }
  return stripe.billingPortal.sessions.create({
    customer: restaurant.stripe_customer_id,
    return_url: `${frontendUrl()}/dashboard`,
  });
}

// Grava no restaurante o estado de uma subscrição Stripe.
export async function applySubscription(subscription) {
  const restaurantId =
    Number(subscription.metadata?.restaurantId) ||
    (await restaurantIdForCustomer(subscription.customer));

  if (!restaurantId) {
    console.warn('[stripe] subscrição sem restaurante associado:', subscription.id);
    return;
  }

  const periodEnd = subscription.current_period_end
    ? new Date(subscription.current_period_end * 1000)
    : null;

  await pool.query(
    `UPDATE restaurants
     SET stripe_subscription_id = $1, subscription_status = $2, current_period_end = $3
     WHERE id = $4`,
    [subscription.id, subscription.status, periodEnd, restaurantId]
  );
}

async function restaurantIdForCustomer(customerId) {
  const r = await pool.query('SELECT id FROM restaurants WHERE stripe_customer_id = $1', [customerId]);
  return r.rows[0]?.id ?? null;
}

// Ids de eventos Stripe mais antigos do que isto podem ser esquecidos: o Stripe
// só reenvia durante ~3 dias, por isso a janela de dedupe de 30 dias é folgada.
const EVENT_RETENTION_DAYS = 30;

/**
 * Apaga os registos de idempotência antigos. O Stripe reentrega eventos durante
 * poucos dias; guardar tudo para sempre é desnecessário. Chamada periodicamente
 * (ver server.js).
 */
export async function purgeStripeEvents() {
  const result = await pool.query(
    `DELETE FROM stripe_events WHERE received_at < NOW() - ($1 || ' days')::interval`,
    [String(EVENT_RETENTION_DAYS)]
  );
  if (result.rowCount > 0) {
    console.log(`[stripe] ${result.rowCount} evento(s) de webhook antigo(s) removido(s).`);
  }
  return result.rowCount;
}

// Estado legível da subscrição, para a API e para o gate de acesso.
// Sem estado definido (clientes criados antes da faturação existir) o acesso
// é concedido por omissão — não queremos bloquear clientes existentes só
// porque a coluna é NULL. Só estados Stripe explicitamente inativos bloqueiam.
export function subscriptionState(restaurant) {
  const status = restaurant.subscription_status || null;
  const periodEnd = restaurant.current_period_end ? new Date(restaurant.current_period_end) : null;
  const inFuture = Boolean(periodEnd && periodEnd.getTime() > Date.now());

  // 'trialing' (teste de 14 dias do registo) e 'demo' são acessos com prazo:
  // valem só enquanto o período não terminar.
  const timeBoundValid = (status === 'trialing' || status === 'demo') && inFuture;
  // status NULL = cliente anterior à faturação: mantém acesso (não bloquear
  // contas existentes só porque a coluna não está preenchida).
  const active = status === null || UNLIMITED_STATUSES.has(status) || timeBoundValid;

  return {
    status,
    active,
    isDemo: status === 'demo',
    isTrial: status === 'trialing',
    // Há uma subscrição Stripe real (logo o Billing Portal faz sentido)? Um
    // teste local ainda não tem nenhuma — nesse caso o caminho é o checkout.
    hasSubscription: Boolean(restaurant.stripe_subscription_id),
    currentPeriodEnd: periodEnd,
  };
}

/**
 * Processa um evento Stripe já verificado. Chamado pelo webhook.
 * Só nos interessam os eventos que criam/alteram a subscrição.
 */
export async function handleStripeEvent(event) {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      // Só subscrições (o mesmo endpoint pode um dia receber pagamentos únicos).
      if (session.mode !== 'subscription' || !session.subscription) break;

      const subscription = await stripe.subscriptions.retrieve(session.subscription);
      // Garante que a subscrição fica ligada ao restaurante do checkout, mesmo
      // que os metadados venham incompletos.
      if (!subscription.metadata?.restaurantId && session.client_reference_id) {
        subscription.metadata = { ...subscription.metadata, restaurantId: session.client_reference_id };
      }
      await applySubscription(subscription);
      break;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      await applySubscription(event.data.object);
      break;
    default:
      break; // eventos não tratados são ignorados (respondemos 200 na mesma)
  }
}
