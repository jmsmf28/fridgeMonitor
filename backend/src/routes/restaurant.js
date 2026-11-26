import express from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireActiveSubscription } from '../middleware/subscription.js';
import { sanitizeBody, validateEmail } from '../middleware-sanitize.js';

const router = express.Router();
router.use(requireAuth, requireActiveSubscription, sanitizeBody('name', 'legalName', 'taxId', 'addressLine', 'postalCode', 'city', 'country', 'contactName', 'contactRole', 'phone', 'billingEmail', 'whatsappNumber'));

// Campos de perfil/faturação editáveis pelo cliente, com o respetivo nome na
// coluna e o comprimento máximo da coluna. `name` é o nome do restaurante
// (display); `legalName` é a razão social usada na fatura.
const PROFILE_FIELDS = {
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

const PROFILE_COLUMNS = `id, name, whatsapp_number, legal_name, tax_id, address_line,
  postal_code, city, country, contact_name, contact_role, phone, billing_email`;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.get('/', async (req, res) => {
  const result = await pool.query(
    `SELECT ${PROFILE_COLUMNS} FROM restaurants WHERE id = $1`,
    [req.user.restaurantId]
  );
  res.json(result.rows[0] || {});
});

// Atualiza o perfil/faturação do restaurante do próprio utilizador. Só grava os
// campos presentes no corpo (patch parcial); vazio → NULL (exceto `country`,
// que tem default 'Portugal'). O admin NÃO edita isto — o dono é o único autor.
router.patch('/', async (req, res) => {
  const body = req.body || {};
  const sets = [];
  const values = [];
  let i = 1;

  for (const [key, spec] of Object.entries(PROFILE_FIELDS)) {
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
      if (key === 'billingEmail' && !EMAIL_RE.test(value)) {
        return res.status(400).json({ error: 'Email de faturação inválido.' });
      }
    }

    sets.push(`${spec.column} = $${i++}`);
    values.push(value);
  }

  if (sets.length === 0) {
    return res.status(400).json({ error: 'Nada para atualizar.' });
  }

  values.push(req.user.restaurantId);

  try {
    const result = await pool.query(
      `UPDATE restaurants SET ${sets.join(', ')} WHERE id = $${i} RETURNING ${PROFILE_COLUMNS}`,
      values
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Restaurante não encontrado.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

router.patch('/whatsapp', async (req, res) => {
  const { whatsappNumber } = req.body;

  // Formato internacional E.164, ex: +351912345678. Vazio/null remove o número.
  if (whatsappNumber && !/^\+[1-9]\d{6,14}$/.test(whatsappNumber)) {
    return res.status(400).json({ error: 'Número inválido. Usa o formato internacional, ex: +351912345678.' });
  }

  await pool.query(
    'UPDATE restaurants SET whatsapp_number = $1 WHERE id = $2',
    [whatsappNumber || null, req.user.restaurantId]
  );

  res.json({ ok: true });
});

export default router;
