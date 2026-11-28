import express from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireActiveSubscription } from '../middleware/subscription.js';
import { apiLimiter } from '../middleware/rateLimiter.js';
import { streamHaccpReport } from '../services/pdfReport.js';
import { sanitizeBody } from '../middleware-sanitize.js';

const router = express.Router();
router.use(requireAuth, requireActiveSubscription, sanitizeBody('deviceId'));

// GET /api/devices/:deviceId/report/pdf?month=9&year=2026
router.get('/devices/:deviceId/report/pdf', apiLimiter, requireAuth, requireActiveSubscription, async (req, res) => {
  const { deviceId } = req.params;
  const now = new Date();
  const month = Number(req.query.month) || now.getMonth() + 1;
  const year = Number(req.query.year) || now.getFullYear();

  if (month < 1 || month > 12) {
    return res.status(400).json({ error: 'Mês inválido.' });
  }

  try {
    const deviceResult = await pool.query(
      `SELECT d.*, r.name AS restaurant_name
       FROM devices d
       JOIN restaurants r ON r.id = d.restaurant_id
       WHERE d.id = $1 AND d.restaurant_id = $2`,
      [deviceId, req.user.restaurantId]
    );

    if (deviceResult.rows.length === 0) {
      return res.status(404).json({ error: 'Dispositivo não encontrado.' });
    }
    const device = deviceResult.rows[0];

    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 1);

    const logsResult = await pool.query(
      `SELECT temperature, is_valid, recorded_at FROM temperature_logs
       WHERE device_id = $1 AND recorded_at >= $2 AND recorded_at < $3
       ORDER BY recorded_at ASC`,
      [deviceId, start, end]
    );

    streamHaccpReport(res, {
      restaurantName: device.restaurant_name,
      device,
      logs: logsResult.rows,
      month,
      year,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao gerar relatório.' });
  }
});

export default router;
