import { pool } from '../db.js';
import { subscriptionState } from '../services/subscriptions.js';
import { isStripeConfigured } from '../services/stripe.js';

/**
 * Bloqueia as rotas de DADOS do dono quando a subscrição do restaurante não
 * está ativa (ex: fim do período de teste sem upgrade, ou pagamento falhado).
 *
 * Responde 402 Payment Required (e não 401) de propósito: o frontend distingue
 * "não autenticado" (re-login) de "sem subscrição" (mostrar o plano).
 *
 * Só se aplica a rotas de leitura do dashboard. A INGESTÃO de leituras
 * (/api/readings) continua sempre a funcionar: preferimos não criar buracos no
 * registo de conformidade HACCP do cliente, e assim o histórico completo
 * aparece assim que ele retoma a subscrição.
 */
export async function requireActiveSubscription(req, res, next) {
  try {
    // O admin não é cliente de nenhum restaurante — não tem subscrição a validar.
    if (req.user?.isAdmin || !req.user?.restaurantId) return next();

    // Sem Stripe configurado não há forma de pagar — bloquear seria fechar a
    // porta sem chave (instalações self-hosted / desenvolvimento). Nesse caso
    // não há cobrança e o acesso fica aberto.
    if (!isStripeConfigured()) return next();

    const result = await pool.query(
      'SELECT subscription_status, current_period_end FROM restaurants WHERE id = $1',
      [req.user.restaurantId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Restaurante não encontrado.' });
    }

    const state = subscriptionState(result.rows[0]);
    if (!state.active) {
      return res.status(402).json({
        error: 'A tua subscrição não está ativa. Ativa um plano para voltares a ver as tuas arcas.',
        code: 'SUBSCRIPTION_INACTIVE',
        ...state,
      });
    }
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
}
