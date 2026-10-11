import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { generatePairingCode } from '../services/pairing.js';

const router = express.Router();
// Todas as rotas de administração exigem um utilizador autenticado E admin.
router.use(requireAuth, requireAdmin);

// ------------------------------------------------------------------
// Fabricante: provisiona uma arca SEM dono, pronta a emparelhar.
// Gera o device_token (que vai para o firmware, de fábrica) e o
// pairing_code (que vai impresso na etiqueta). Ninguém além do admin vê
// estes valores — o dono só conhece o código de emparelhamento.
// ------------------------------------------------------------------
router.post('/devices', async (req, res) => {
  const { label, deviceType } = req.body;
  const type = deviceType === 'freezer' ? 'freezer' : 'refrigeration';
  const haccpDefaults = type === 'freezer' ? { min: -30, max: -18 } : { min: 0, max: 5 };

  try {
    const deviceToken = crypto.randomBytes(32).toString('hex');
    const pairingCode = generatePairingCode();

    const result = await pool.query(
      `INSERT INTO devices (restaurant_id, name, device_token, pairing_code, device_type, min_temp, max_temp)
       VALUES (NULL, $1, $2, $3, $4, $5, $6)
       RETURNING id, name, device_type, min_temp, max_temp, created_at`,
      [label?.trim() || 'Arca por emparelhar', deviceToken, pairingCode.replace('-', ''), type, haccpDefaults.min, haccpDefaults.max]
    );

    // Devolve o par código↔token: o código imprime-se na etiqueta, o token
    // grava-se no firmware. Só aparecem UMA vez (o código é consumido depois).
    res.status(201).json({ ...result.rows[0], device_token: deviceToken, pairing_code: pairingCode });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// ------------------------------------------------------------------
// Lista as arcas provisionadas mas ainda sem dono (por emparelhar).
// ------------------------------------------------------------------
router.get('/devices/unclaimed', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, device_type, pairing_code IS NOT NULL AS has_code, last_seen_at, created_at
       FROM devices WHERE restaurant_id IS NULL ORDER BY created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// ------------------------------------------------------------------
// GET /api/admin/clients — lista todos os clientes (restaurantes)
// com nº de arcas e última atividade (last_seen_at mais recente).
// ------------------------------------------------------------------
router.get('/clients', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.id, r.name, r.whatsapp_number, r.created_at,
              r.legal_name, r.tax_id, r.address_line, r.postal_code, r.city, r.country,
              r.contact_name, r.contact_role, r.phone, r.billing_email,
              r.subscription_status, r.current_period_end,
              COUNT(d.id) AS device_count,
              MAX(d.last_seen_at) AS last_seen_at
       FROM restaurants r
       LEFT JOIN devices d ON d.restaurant_id = r.id
       GROUP BY r.id
       ORDER BY r.name`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// ------------------------------------------------------------------
// POST /api/admin/clients — adiciona um cliente novo (restaurante + dono)
// ------------------------------------------------------------------
router.post('/clients', async (req, res) => {
  const { restaurantName, email, password } = req.body;

  if (!restaurantName || !email || !password) {
    return res.status(400).json({ error: 'Campos em falta.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'A password deve ter pelo menos 8 caracteres.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const restaurantResult = await client.query(
      'INSERT INTO restaurants (name) VALUES ($1) RETURNING id',
      [restaurantName.trim()]
    );
    const restaurantId = restaurantResult.rows[0].id;

    const passwordHash = await bcrypt.hash(password, 12);

    const userResult = await client.query(
      `INSERT INTO users (restaurant_id, email, password_hash, role)
       VALUES ($1, $2, $3, 'owner') RETURNING id, email`,
      [restaurantId, email.toLowerCase().trim(), passwordHash]
    );

    await client.query('COMMIT');
    res.status(201).json({
      restaurantId,
      restaurantName: restaurantName.trim(),
      user: userResult.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Este email já está registado.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  } finally {
    client.release();
  }
});

// ------------------------------------------------------------------
// GET /api/admin/clients/:restaurantId/devices — arcas de um cliente
// ------------------------------------------------------------------
router.get('/clients/:restaurantId/devices', async (req, res) => {
  const restaurantId = Number(req.params.restaurantId);

  try {
    const restaurantCheck = await pool.query('SELECT id FROM restaurants WHERE id = $1', [restaurantId]);
    if (restaurantCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente não encontrado.' });
    }

    const result = await pool.query(
      `SELECT id, name, device_type, min_temp, max_temp, is_active, last_seen_at
       FROM devices WHERE restaurant_id = $1 ORDER BY name`,
      [restaurantId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// ------------------------------------------------------------------
// POST /api/admin/clients/:restaurantId/devices — adiciona arca ao cliente
// (mesma lógica do POST /api/devices do dono, mas para UM restaurante indicado)
// ------------------------------------------------------------------
router.post('/clients/:restaurantId/devices', async (req, res) => {
  const restaurantId = Number(req.params.restaurantId);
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
  if (finalMin >= finalMax) {
    return res.status(400).json({ error: 'A temperatura mínima tem de ser menor que a máxima.' });
  }

  try {
    const restaurantCheck = await pool.query('SELECT id FROM restaurants WHERE id = $1', [restaurantId]);
    if (restaurantCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente não encontrado.' });
    }

    const deviceToken = crypto.randomBytes(32).toString('hex'); // 64 chars, único por arca

    const result = await pool.query(
      `INSERT INTO devices (restaurant_id, name, device_token, device_type, min_temp, max_temp)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, device_token, device_type, min_temp, max_temp`,
      [restaurantId, name.trim(), deviceToken, type, finalMin, finalMax]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// ------------------------------------------------------------------
// GET /api/admin/clients/:restaurantId/devices/:deviceId/logs — leituras
// ------------------------------------------------------------------
router.get('/clients/:restaurantId/devices/:deviceId/logs', async (req, res) => {
  const restaurantId = Number(req.params.restaurantId);
  const deviceId = Number(req.params.deviceId);
  const limit = Math.min(Number(req.query.limit) || 100, 1000);

  try {
    const deviceCheck = await pool.query(
      'SELECT id FROM devices WHERE id = $1 AND restaurant_id = $2',
      [deviceId, restaurantId]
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
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

export default router;