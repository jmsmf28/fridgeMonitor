import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { loginLimiter, changePasswordLimiter } from '../middleware/rateLimiter.js';
import { sendMail, verificationEmail, passwordResetEmail, demoCredentialsEmail } from '../services/email.js';
import { signEmailVerification, verifyEmailToken, signPasswordReset, verifyPasswordResetToken } from '../services/tokens.js';
import { frontendUrl } from '../services/stripe.js';
import { provisionDemo } from '../services/demo.js';
import { sanitizeBody, validateEmail } from '../middleware-sanitize.js';

const router = express.Router();

// Todo o registo self-service começa com este período de teste (sem cartão).
const TRIAL_DAYS = 14;

// Versão dos documentos legais aceite no registo. Tem de coincidir com a que os
// ficheiros Termos.jsx / Privacy.jsx mostram; quando o texto mudar de forma
// relevante, sobe aqui (e as contas antigas ficam registadas com a versão
// anterior — permite pedir re-consentimento seletivamente).
const TERMS_VERSION = '2026-10';

// Assina o token de confirmação e envia o email. Falha suave: quem chama decide
// se o erro é fatal (nunca é — a conta existe à mesma).
async function sendVerificationEmail(user) {
  const token = signEmailVerification(user);
  const link = `${frontendUrl()}/verify-email?token=${token}`;
  const { subject, text } = verificationEmail(link);
  await sendMail({ to: user.email, subject, text });
}

router.post('/login', loginLimiter, sanitizeBody('email', 'password'), validateEmail, async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email e password são obrigatórios.' });
  }

  try {
    const result = await pool.query(
      'SELECT id, restaurant_id, email, password_hash, role, is_admin, email_verified FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );

    // Resposta genérica em caso de falha (não revelar se foi o email ou a password)
    const invalidCredsResponse = () =>
      res.status(401).json({ error: 'Credenciais inválidas.' });

    if (result.rows.length === 0) return invalidCredsResponse();

    const user = result.rows[0];
    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) return invalidCredsResponse();

    // Conta self-service cujo email ainda não foi confirmado: não deixa entrar.
    // (Contas pré-existentes foram marcadas como verificadas na migração.)
    if (!user.email_verified) {
      return res.status(403).json({
        error: 'Confirma o teu email antes de entrar. Verifica a caixa de entrada.',
        code: 'EMAIL_NOT_VERIFIED',
      });
    }

    const token = jwt.sign(
      { userId: user.id, restaurantId: user.restaurant_id, role: user.role, isAdmin: user.is_admin },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        restaurantId: user.restaurant_id,
        role: user.role,
        isAdmin: user.is_admin,
        emailVerified: user.email_verified,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// Registo self-service: cria restaurante + dono, envia email de confirmação.
// Não devolve token — o utilizador tem de confirmar o email antes de entrar.
router.post('/register', loginLimiter, sanitizeBody('email', 'password', 'restaurantName', 'acceptedTerms'), validateEmail, async (req, res) => {
  const { email, password, restaurantName, acceptedTerms } = req.body;

  if (!email || !password || !restaurantName) {
    return res.status(400).json({ error: 'Campos em falta.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'A password deve ter pelo menos 8 caracteres.' });
  }
  // Sem consentimento explícito não criamos conta: o RGPD exige uma ação
  // afirmativa, não uma omissão.
  if (acceptedTerms !== true) {
    return res
      .status(400)
      .json({ error: 'Tens de aceitar os Termos de Serviço e a Política de Privacidade.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // O restaurante nasce em período de teste; ao fim de TRIAL_DAYS o acesso
    // aos dados fica bloqueado (402) até haver subscrição ativa — ver
    // middleware/subscription.js.
    const restaurantResult = await client.query(
      `INSERT INTO restaurants (name, subscription_status, current_period_end)
       VALUES ($1, 'trialing', NOW() + ($2 || ' days')::interval) RETURNING id`,
      [restaurantName.trim(), String(TRIAL_DAYS)]
    );
    const restaurantId = restaurantResult.rows[0].id;

    const passwordHash = await bcrypt.hash(password, 12);

    const userResult = await client.query(
      `INSERT INTO users (restaurant_id, email, password_hash, role, email_verified,
                          accepted_terms_at, accepted_terms_version)
       VALUES ($1, $2, $3, 'owner', FALSE, NOW(), $4) RETURNING id, email`,
      [restaurantId, email.toLowerCase().trim(), passwordHash, TERMS_VERSION]
    );

    await client.query('COMMIT');

    // Envia o email de confirmação (falha suave: a conta já existe).
    try {
      await sendVerificationEmail(userResult.rows[0]);
    } catch (mailErr) {
      console.error('[auth] falha a enviar o email de verificação:', mailErr);
    }

    res.status(201).json({ pending: true, email: userResult.rows[0].email });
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

// Confirma o email a partir do token do link.
router.post('/verify-email', async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: 'Token em falta.' });

  try {
    const payload = verifyEmailToken(token);
    const result = await pool.query(
      'UPDATE users SET email_verified = TRUE WHERE id = $1 RETURNING id',
      [payload.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Conta não encontrada.' });
    }
    res.json({ ok: true });
  } catch (err) {
    // jwt lança para tokens expirados/adulterados; um `purpose` errado não conta.
    return res.status(400).json({ error: 'Link de confirmação inválido ou expirado.' });
  }
});

// Reenvia o email de confirmação para uma conta ainda não verificada.
// Responde sempre 200 para não revelar se o email existe nem o seu estado.
router.post('/resend-verification', loginLimiter, async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email é obrigatório.' });

  try {
    const result = await pool.query(
      'SELECT id, email, email_verified FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );
    const user = result.rows[0];

    // Só reenvia se for uma conta que ainda não confirmou. Contas já
    // verificadas e emails inexistentes caem no mesmo 200 genérico.
    if (user && !user.email_verified) {
      try {
        await sendVerificationEmail(user);
      } catch (mailErr) {
        console.error('[auth] falha a reenviar o email de verificação:', mailErr);
      }
    }

    res.json({ ok: true, message: 'Se a conta existir por confirmar, enviámos um novo link.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// Pede a reposição de password. Responde sempre 200 (não revela se o email existe).
router.post('/forgot-password', loginLimiter, async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email é obrigatório.' });

  try {
    const result = await pool.query(
      'SELECT id, email, password_hash FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );

    if (result.rows.length > 0) {
      const user = result.rows[0];
      const token = signPasswordReset(user);
      const link = `${frontendUrl()}/reset-password?token=${token}`;
      const { subject, text } = passwordResetEmail(link);
      await sendMail({ to: user.email, subject, text });
    }

    res.json({ ok: true, message: 'Se o email existir, enviámos instruções.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// Define a nova password a partir do token do link (uso único).
router.post('/reset-password', async (req, res) => {
  const { token, password } = req.body;
  if (!token || !password) return res.status(400).json({ error: 'Campos em falta.' });
  if (password.length < 8) {
    return res.status(400).json({ error: 'A password deve ter pelo menos 8 caracteres.' });
  }

  try {
    // O userId do token é apenas usado para localizar a linha (a verificação
    // real — assinatura, propósito e fingerprint — acontece a seguir).
    const decoded = jwt.decode(token) || {};
    const userRow = await pool.query('SELECT id, password_hash FROM users WHERE id = $1', [
      decoded.userId ?? 0,
    ]);
    if (userRow.rows.length === 0) {
      return res.status(400).json({ error: 'Link inválido ou expirado.' });
    }

    // Valida o token contra o hash ATUAL — depois de mudar a password, o
    // fingerprint muda e o token fica inutilizável (uso único).
    verifyPasswordResetToken(token, userRow.rows[0].password_hash);

    const passwordHash = await bcrypt.hash(password, 12);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      passwordHash,
      userRow.rows[0].id,
    ]);

    res.json({ ok: true });
  } catch (err) {
    return res.status(400).json({ error: 'Link inválido, expirado ou já utilizado.' });
  }
});

// Muda a password do próprio utilizador autenticado (admin e donos). Exige a
// password atual — para um cliente que a esqueceu, o caminho é o email
// (/forgot-password). O JWT é stateless, por isso a sessão atual mantém-se
// válida até expirar.
router.post('/change-password', requireAuth, changePasswordLimiter, async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Campos em falta.' });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'A password deve ter pelo menos 8 caracteres.' });
  }
  if (newPassword === currentPassword) {
    return res.status(400).json({ error: 'A nova password tem de ser diferente da atual.' });
  }

  try {
    const result = await pool.query('SELECT password_hash FROM users WHERE id = $1', [
      req.user.userId,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Conta não encontrada.' });
    }

    const matches = await bcrypt.compare(currentPassword, result.rows[0].password_hash);
    if (!matches) {
      return res.status(400).json({ error: 'A password atual está incorreta.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      passwordHash,
      req.user.userId,
    ]);

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// Cria uma conta de demonstração (14 dias, sem cartão) e envia as credenciais.
router.post('/demo', loginLimiter, async (req, res) => {
  const toEmail = (req.body?.email || '').toLowerCase().trim();
  if (!toEmail) return res.status(400).json({ error: 'Indica um email para receberes o acesso.' });

  try {
    const demo = await provisionDemo();
    const { subject, text } = demoCredentialsEmail(
      demo.email,
      demo.password,
      `${frontendUrl()}/login`
    );
    await sendMail({ to: toEmail, subject, text });

    // Sem provedor de email configurado, devolvemos as credenciais diretamente
    // para não bloquear o teste em desenvolvimento.
    const devFallback = !process.env.RESEND_API_KEY
      ? { email: demo.email, password: demo.password }
      : undefined;

    res.status(201).json({ ok: true, expiresAt: demo.expiresAt, ...(devFallback ? { demo: devFallback } : {}) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Não foi possível criar a demonstração.' });
  }
});

export default router;
