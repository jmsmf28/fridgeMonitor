import express from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireActiveSubscription } from '../middleware/subscription.js';

const router = express.Router();
router.use(requireAuth, requireActiveSubscription);

router.get('/', async (req, res) => {
  const result = await pool.query(
    'SELECT id, name, whatsapp_number FROM restaurants WHERE id = $1',
    [req.user.restaurantId]
  );
  res.json(result.rows[0] || {});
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
