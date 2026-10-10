import express from 'express';
import crypto from 'crypto';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

// Lista as arcas do restaurante do utilizador autenticado
router.get('/', async (req, res) => {
  const result = await pool.query(
    `SELECT id, name, device_type, min_temp, max_temp, is_active, last_seen_at
     FROM devices WHERE restaurant_id = $1 ORDER BY name`,
    [req.user.restaurantId]
  );
  res.json(result.rows);
});

// Regista uma nova arca e gera um device_token único.
// O token só é mostrado UMA vez aqui — o dono deve copiá-lo para o firmware do ESP32.
router.post('/', async (req, res) => {
  const { name, deviceType, minTemp, maxTemp } = req.body;
  if (!name) return res.status(400).json({ error: 'Nome é obrigatório.' });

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
