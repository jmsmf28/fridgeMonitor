import express from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireActiveSubscription } from '../middleware/subscription.js';
import { requireDeviceToken } from '../middleware/deviceAuth.js';
import { deviceIngestLimiter, apiLimiter } from '../middleware/rateLimiter.js';
import { recordReading } from '../services/ledger.js';

const router = express.Router();

// POST /api/readings  — chamado pelo firmware ESP32 (autenticado por device token)
router.post('/readings', deviceIngestLimiter, requireDeviceToken, async (req, res) => {
  try {
    const { status, body } = await recordReading(req.device, req.body.temperature);
    res.status(status).json(body);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// GET /api/devices/:deviceId/logs — dashboard do dono do restaurante
router.get('/devices/:deviceId/logs', apiLimiter, requireAuth, requireActiveSubscription, async (req, res) => {
  const { deviceId } = req.params;
  const limit = Math.min(Number(req.query.limit) || 100, 1000);

  // Confirma que a arca pertence ao restaurante do utilizador autenticado
  const deviceCheck = await pool.query(
    'SELECT id FROM devices WHERE id = $1 AND restaurant_id = $2',
    [deviceId, req.user.restaurantId]
  );
  if (deviceCheck.rows.length === 0) {
    return res.status(404).json({ error: 'Dispositivo não encontrado.' });
  }

  const logs = await pool.query(
    `SELECT temperature, is_valid, recorded_at FROM temperature_logs
     WHERE device_id = $1 ORDER BY recorded_at DESC LIMIT $2`,
    [deviceId, limit]
  );

  res.json(logs.rows.reverse());
});

export default router;
