import express from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireDeviceToken } from '../middleware/deviceAuth.js';
import { deviceIngestLimiter, apiLimiter } from '../middleware/rateLimiter.js';
import { sendWhatsAppAlert } from '../services/whatsapp.js';

const router = express.Router();

// ------------------------------------------------------------------
// Limites físicos plausíveis para uma arca frigorífica/congelador.
// Qualquer leitura fora disto é hardware/erro de sensor, não um valor real.
// ------------------------------------------------------------------
const PLAUSIBLE_MIN = -40;
const PLAUSIBLE_MAX = 60;

// POST /api/readings  — chamado pelo firmware ESP32 (autenticado por device token)
router.post('/readings', deviceIngestLimiter, requireDeviceToken, async (req, res) => {
  const { temperature } = req.body;

  if (typeof temperature !== 'number' || Number.isNaN(temperature)) {
    return res.status(400).json({ error: 'Campo "temperature" deve ser numérico.' });
  }

  const isValid = temperature >= PLAUSIBLE_MIN && temperature <= PLAUSIBLE_MAX;

  try {
    await pool.query(
      `INSERT INTO temperature_logs (device_id, temperature, is_valid)
       VALUES ($1, $2, $3)`,
      [req.device.id, temperature, isValid]
    );

    await pool.query('UPDATE devices SET last_seen_at = NOW() WHERE id = $1', [req.device.id]);

    if (!isValid) {
      // Um único alerta aberto por arca enquanto o sensor continuar a enviar
      // valores implausíveis — sem isto, gera-se uma linha por cada leitura má.
      const existingInvalid = await pool.query(
        `SELECT id FROM alerts WHERE device_id = $1 AND type = 'invalid_reading' AND resolved = FALSE`,
        [req.device.id]
      );
      if (existingInvalid.rows.length === 0) {
        await pool.query(
          `INSERT INTO alerts (device_id, type, message)
           VALUES ($1, 'invalid_reading', $2)`,
          [req.device.id, `Leitura fora do intervalo plausível: ${temperature}°C`]
        );
      }
      // Não guardamos isto como facto — devolvemos 202 para o ESP32 saber
      // que foi recebido, mas sinalizamos que foi tratado como erro.
      return res.status(202).json({ ok: true, warning: 'Leitura marcada como inválida.' });
    }

    // Alerta de temperatura fora dos limites configurados para a arca (não erro de hardware)
    if (temperature > req.device.max_temp || temperature < req.device.min_temp) {
      const alertType = temperature > req.device.max_temp ? 'high_temp' : 'low_temp';

      // Só cria e envia um novo alerta se não houver já um aberto do mesmo tipo.
      // Isto evita enviar uma mensagem de WhatsApp a cada leitura enquanto o
      // problema persiste (ex: a cada minuto) — só uma vez até ser resolvido.
      const existing = await pool.query(
        `SELECT id FROM alerts WHERE device_id = $1 AND type = $2 AND resolved = FALSE`,
        [req.device.id, alertType]
      );

      if (existing.rows.length === 0) {
        const message =
          `⚠️ Alerta HACCP — ${req.device.restaurant_name}\n` +
          `Arca "${req.device.device_name}" registou ${temperature}°C, fora do intervalo seguro ` +
          `(${req.device.min_temp}°C a ${req.device.max_temp}°C).`;

        await pool.query(
          `INSERT INTO alerts (device_id, type, message) VALUES ($1, $2, $3)`,
          [req.device.id, alertType, message]
        );

        await sendWhatsAppAlert(req.device.whatsapp_number, message);
      }
    } else {
      // Temperatura normalizada — resolve quaisquer alertas abertos desta arca.
      // Assim, se voltar a sair do intervalo mais tarde, um NOVO alerta (e mensagem) é enviado.
      await pool.query(
        `UPDATE alerts SET resolved = TRUE
         WHERE device_id = $1 AND type IN ('high_temp', 'low_temp') AND resolved = FALSE`,
        [req.device.id]
      );
    }

    res.status(201).json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// GET /api/devices/:deviceId/logs — dashboard do dono do restaurante
router.get('/devices/:deviceId/logs', apiLimiter, requireAuth, async (req, res) => {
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
