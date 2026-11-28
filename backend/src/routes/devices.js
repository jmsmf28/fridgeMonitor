import express from 'express';
import crypto from 'crypto';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireActiveSubscription } from '../middleware/subscription.js';
import { pairingLimiter } from '../middleware/rateLimiter.js';
import { normalizePairingCode } from '../services/pairing.js';
import { MAX_DEVICES, countDevices, syncSubscriptionTier } from '../services/pricing.js';
import { sanitizeBody } from '../middleware-sanitize.js';

const router = express.Router();
router.use(requireAuth, requireActiveSubscription, sanitizeBody('name', 'deviceType', 'minTemp', 'maxTemp'));

// Bloqueia a criação/emparelhamento acima do tecto do plano (25 arcas). Acima
// disto é sob consulta — não deixamos crescer sem um acordo comercial.
async function overDeviceLimit(restaurantId) {
  return (await countDevices(restaurantId)) >= MAX_DEVICES;
}

// Lista as arcas do restaurante do utilizador autenticado
router.get('/', async (req, res) => {
  const result = await pool.query(
    `SELECT id, name, device_type, min_temp, max_temp, is_active, last_seen_at
     FROM devices WHERE restaurant_id = $1 ORDER BY name`,
    [req.user.restaurantId]
  );
  res.json(result.rows);
});

// POST /api/devices/claim — emparelha uma arca pré-provisionada com o
// restaurante do utilizador autenticado, usando o código da etiqueta.
// O firmware vem de fábrica com o seu device_token; o dono só introduz o
// código e dá um nome. A operação é atómica e o código é consumido.
router.post('/claim', pairingLimiter, async (req, res) => {
  const { pairingCode, name, deviceType, minTemp, maxTemp } = req.body;

  const code = normalizePairingCode(pairingCode);
  if (!code) {
    return res.status(400).json({ error: 'Introduz o código de emparelhamento.' });
  }

  if (await overDeviceLimit(req.user.restaurantId)) {
    return res
      .status(400)
      .json({ error: `O plano cobre até ${MAX_DEVICES} arcas. Fala connosco para mais.` });
  }

  const type = deviceType === 'freezer' ? 'freezer' : 'refrigeration';
  const haccpDefaults = type === 'freezer' ? { min: -30, max: -18 } : { min: 0, max: 5 };
  const finalMin = minTemp !== undefined && minTemp !== '' ? Number(minTemp) : haccpDefaults.min;
  const finalMax = maxTemp !== undefined && maxTemp !== '' ? Number(maxTemp) : haccpDefaults.max;

  if (!Number.isFinite(finalMin) || !Number.isFinite(finalMax)) {
    return res.status(400).json({ error: 'Temperaturas mínima/máxima têm de ser números válidos.' });
  }
  if (finalMin >= finalMax) {
    return res.status(400).json({ error: 'A temperatura mínima tem de ser menor que a máxima.' });
  }

  // Evita emparelhar a MESMA arca duas vezes (ex: dono a clicar duas vezes,
  // ou duas pessoas com o mesmo código): o UPDATE só afeta a linha se ainda
  // não tiver dono, por isso o segundo pedido não encontra nada.
  // Se o dono não der nome, usa um genérico — nunca a etiqueta interna de
  // fábrica, que não lhe diz respeito.
  try {
    const result = await pool.query(
      `UPDATE devices
       SET restaurant_id = $1, claimed_at = NOW(), pairing_code = NULL,
           name = COALESCE(NULLIF($2, ''), 'Arca'),
           device_type = $3, min_temp = $4, max_temp = $5
       WHERE pairing_code = $6 AND restaurant_id IS NULL
       RETURNING id, name, device_type, min_temp, max_temp`,
      [req.user.restaurantId, name ? name.trim() : '', type, finalMin, finalMax, code]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Código de emparelhamento inválido ou já utilizado.',
      });
    }

    res.status(201).json(result.rows[0]);
    // Ajusta o escalão ao novo nº de arcas (falha suave — nunca afeta a resposta).
    syncSubscriptionTier(req.user.restaurantId);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// POST /api/devices — método legado: cria uma arca JÁ pertencente ao
// restaurante e devolve o device_token. Útil para instalações antigas/manuais
// (ex: firmware que ainda não foi provisionado de fábrica). O fluxo novo é o
// de emparelhamento (POST /api/devices/claim) com arcas pré-provisionadas.
// O token só é mostrado UMA vez aqui — o dono deve copiá-lo para o firmware do ESP32.
router.post('/', async (req, res) => {
  const { name, deviceType, minTemp, maxTemp } = req.body;
  if (!name) return res.status(400).json({ error: 'Nome é obrigatório.' });

  if (await overDeviceLimit(req.user.restaurantId)) {
    return res
      .status(400)
      .json({ error: `O plano cobre até ${MAX_DEVICES} arcas. Fala connosco para mais.` });
  }

  const type = deviceType === 'freezer' ? 'freezer' : 'refrigeration';

  // Defaults alinhados com as regras HACCP para o frio.
  const haccpDefaults = type === 'freezer' ? { min: -30, max: -18 } : { min: 0, max: 5 };

  const finalMin = minTemp !== undefined && minTemp !== '' ? Number(minTemp) : haccpDefaults.min;
  const finalMax = maxTemp !== undefined && maxTemp !== '' ? Number(maxTemp) : haccpDefaults.max;

  if (!Number.isFinite(finalMin) || !Number.isFinite(finalMax)) {
    return res.status(400).json({ error: 'Temperaturas mínima/máxima têm de ser números válidos.' });
  }
  // Sem isto, uma arca fica com min >= max e dispara um alerta em cada leitura.
  if (finalMin >= finalMax) {
    return res.status(400).json({ error: 'A temperatura mínima tem de ser menor que a máxima.' });
  }

  const deviceToken = crypto.randomBytes(32).toString('hex'); // 64 chars, único por arca

  const result = await pool.query(
    `INSERT INTO devices (restaurant_id, name, device_token, device_type, min_temp, max_temp)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, device_token, device_type, min_temp, max_temp`,
    [req.user.restaurantId, name, deviceToken, type, finalMin, finalMax]
  );

  res.status(201).json(result.rows[0]);
  syncSubscriptionTier(req.user.restaurantId);
});

// GET /api/devices/:deviceId/logs — obtém logs de temperatura de um dispositivo
router.get('/:deviceId/logs', async (req, res) => {
  const deviceId = parseInt(req.params.deviceId, 10);
  if (isNaN(deviceId)) {
    return res.status(400).json({ error: 'ID de dispositivo inválido.' });
  }

  // Authorisation check: ensure device belongs to user's restaurant
  try {
    const deviceCheck = await pool.query(
      'SELECT id FROM devices WHERE id = $1 AND restaurant_id = $2',
      [deviceId, req.user.restaurantId]
    );
    if (deviceCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Acesso negado ou dispositivo não encontrado.' });
    }
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Erro interno.' });
  }

  const limit = Math.min(Number(req.query.limit) || 60, 1000);

  try {
    const result = await pool.query(
      `SELECT temperature, is_valid, recorded_at FROM temperature_logs
       WHERE device_id = $1 ORDER BY recorded_at DESC LIMIT $2`,
      [deviceId, limit]
    );

    res.json(result.rows.reverse());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// Revoga/desativa uma arca (ex: dispositivo perdido ou comprometido)
router.patch('/:deviceId/deactivate', async (req, res) => {
  const result = await pool.query(
    `UPDATE devices SET is_active = FALSE
     WHERE id = $1 AND restaurant_id = $2 RETURNING id`,
    [req.params.deviceId, req.user.restaurantId]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Dispositivo não encontrado.' });
  res.json({ ok: true });
});

// Gera um NOVO token para uma arca (rotação — invalida o anterior)
router.post('/:deviceId/rotate-token', async (req, res) => {
  const newToken = crypto.randomBytes(32).toString('hex');
  const result = await pool.query(
    `UPDATE devices SET device_token = $1
     WHERE id = $2 AND restaurant_id = $3 RETURNING id, device_token`,
    [newToken, req.params.deviceId, req.user.restaurantId]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Dispositivo não encontrado.' });
  res.json(result.rows[0]);
});

export default router;
