import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { loginLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email e password são obrigatórios.' });
  }

  try {
    const result = await pool.query(
      'SELECT id, restaurant_id, email, password_hash, role FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );

    // Resposta genérica em caso de falha (não revelar se foi o email ou a password)
    const invalidCredsResponse = () =>
      res.status(401).json({ error: 'Credenciais inválidas.' });

    if (result.rows.length === 0) return invalidCredsResponse();

    const user = result.rows[0];
    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) return invalidCredsResponse();

    const token = jwt.sign(
      { userId: user.id, restaurantId: user.restaurant_id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    res.json({
      token,
      user: { id: user.id, email: user.email, restaurantId: user.restaurant_id, role: user.role },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// Registo simples — em produção considera restringir isto (convite/admin only)
router.post('/register', loginLimiter, async (req, res) => {
  const { email, password, restaurantName } = req.body;

  if (!email || !password || !restaurantName) {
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
      [restaurantName]
    );
    const restaurantId = restaurantResult.rows[0].id;

    const passwordHash = await bcrypt.hash(password, 12);

    const userResult = await client.query(
      `INSERT INTO users (restaurant_id, email, password_hash, role)
       VALUES ($1, $2, $3, 'owner') RETURNING id, email`,
      [restaurantId, email.toLowerCase().trim(), passwordHash]
    );

    await client.query('COMMIT');
    res.status(201).json({ user: userResult.rows[0], restaurantId });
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

export default router;
