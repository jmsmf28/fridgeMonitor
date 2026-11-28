import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { generatePairingCode } from '../services/pairing.js';
import { sanitizeBody, validateEmail, sanitizeNumber } from '../middleware-sanitize.js';

const router = express.Router();
// Todas as rotas de administração exigem um utilizador autenticado E admin.
router.use(requireAuth, requireAdmin, sanitizeBody('name', 'legalName', 'taxId', 'addressLine', 'postalCode', 'city', 'country', 'contactName', 'contactRole', 'phone', 'billingEmail'));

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

// Campos de perfil/faturação que o ADMIN pode corrigir (mesmos do cliente em
// routes/restaurant.js, mais o whatsapp). O cliente continua a ser o autor
// principal; o admin só retifica (ex.: dados de faturação errados).
const CLIENT_PROFILE_FIELDS = {
  name: { column: 'name', max: 150, required: true },
  legalName: { column: 'legal_name', max: 200 },
  taxId: { column: 'tax_id', max: 30 },
  addressLine: { column: 'address_line', max: 200 },
  postalCode: { column: 'postal_code', max: 20 },
  city: { column: 'city', max: 100 },
  country: { column: 'country', max: 100, fallback: 'Portugal' },
  contactName: { column: 'contact_name', max: 150 },
  contactRole: { column: 'contact_role', max: 100 },
  phone: { column: 'phone', max: 30 },
  billingEmail: { column: 'billing_email', max: 150 },
};

const CLIENT_PROFILE_COLUMNS = `id, name, whatsapp_number, legal_name, tax_id, address_line,
  postal_code, city, country, contact_name, contact_role, phone, billing_email,
  subscription_status, current_period_end, created_at`;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ------------------------------------------------------------------
// PATCH /api/admin/clients/:restaurantId — o admin retifica o perfil/
// faturação de um cliente (patch parcial, mesma validação do lado do dono).
// ------------------------------------------------------------------
router.patch('/clients/:restaurantId', async (req, res) => {
<<<<<<< HEAD
  const restaurantId = parseInt(req.params.restaurantId, 10);
  if (isNaN(restaurantId)) {
=======
  const restaurantId = Number(req.params.restaurantId);
  if (!Number.isInteger(restaurantId)) {
>>>>>>> 418c87e (Admin pode retificar o perfil/faturação de um cliente)
    return res.status(400).json({ error: 'Cliente inválido.' });
  }

  const body = req.body || {};
  const sets = [];
  const values = [];
  let i = 1;

  for (const [key, spec] of Object.entries(CLIENT_PROFILE_FIELDS)) {
    if (!(key in body)) continue;

    let value = typeof body[key] === 'string' ? body[key].trim() : body[key];

    if (value === '' || value == null) {
      if (spec.required) {
        return res.status(400).json({ error: 'O nome do restaurante é obrigatório.' });
      }
      value = spec.fallback ?? null;
    } else {
      if (typeof value !== 'string') {
        return res.status(400).json({ error: 'Valores inválidos.' });
      }
      if (value.length > spec.max) {
        return res.status(400).json({ error: `O campo "${key}" é demasiado longo.` });
      }
<<<<<<< HEAD
      if (key === 'billingEmail') {
        if (!EMAIL_RE.test(value)) {
          return res.status(400).json({ error: 'Email de faturação inválido.' });
        }
        // Verifica se o email já está em uso por OUTRO restaurante
        try {
          const emailCheck = await pool.query(
            'SELECT id FROM restaurants WHERE billing_email = $1 AND id != $2',
            [value.toLowerCase(), restaurantId]
          );
          if (emailCheck.rows.length > 0) {
            return res.status(409).json({ error: 'Este email de faturação já está em uso por outro cliente.' });
          }
        } catch (err) {
          console.error(err);
          return res.status(500).json({ error: 'Erro ao validar email.' });
        }
=======
      if (key === 'billingEmail' && !EMAIL_RE.test(value)) {
        return res.status(400).json({ error: 'Email de faturação inválido.' });
>>>>>>> 418c87e (Admin pode retificar o perfil/faturação de um cliente)
      }
    }

    sets.push(`${spec.column} = $${i++}`);
    values.push(value);
  }

  if (sets.length === 0) {
    return res.status(400).json({ error: 'Nada para atualizar.' });
  }

  values.push(restaurantId);

  try {
    const result = await pool.query(
      `UPDATE restaurants SET ${sets.join(', ')} WHERE id = $${i} RETURNING ${CLIENT_PROFILE_COLUMNS}`,
      values
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente não encontrado.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// ------------------------------------------------------------------
// GET /api/admin/clients/:restaurantId/devices — arcas de um cliente
// ------------------------------------------------------------------
router.get('/clients/:restaurantId/devices', async (req, res) => {
  const restaurantId = parseInt(req.params.restaurantId, 10);
  if (isNaN(restaurantId)) {
    return res.status(400).json({ error: 'Cliente inválido.' });
  }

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
  const restaurantId = parseInt(req.params.restaurantId, 10);
  if (isNaN(restaurantId)) {
    return res.status(400).json({ error: 'Cliente inválido.' });
  }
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
  const restaurantId = parseInt(req.params.restaurantId, 10);
  const deviceId = parseInt(req.params.deviceId, 10);
  if (isNaN(restaurantId) || isNaN(deviceId)) {
    return res.status(400).json({ error: 'Parâmetros inválidos.' });
  }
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

// ------------------------------------------------------------------
// DELETE /api/admin/clients/:restaurantId — elimina um cliente
// ------------------------------------------------------------------
router.delete('/clients/:restaurantId', async (req, res) => {
  const restaurantId = parseInt(req.params.restaurantId, 10);
  if (isNaN(restaurantId)) {
    return res.status(400).json({ error: 'Cliente inválido.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const restaurantCheck = await client.query('SELECT id, name FROM restaurants WHERE id = $1', [restaurantId]);
    if (restaurantCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Cliente não encontrado.' });
    }

    // Remover cliente e tudo o que lhe está associado (cascata na BD)
    await client.query('DELETE FROM restaurants WHERE id = $1', [restaurantId]);

    await client.query('COMMIT');
    res.json({ success: true, message: `Cliente "${restaurantCheck.rows[0].name}" eliminado com sucesso.` });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  } finally {
    client.release();
  }
});

export default router;