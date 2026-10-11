// Teste de fumo do fluxo self-service (registo → confirmação → demo → billing).
// Requer o backend a correr (npm start) e a BD acessível.
//
//   node scripts/smoke-selfservice.mjs
//
// Cria dados temporários e apaga-os no fim. Não usar contra produção.

import crypto from 'crypto';
import { pool } from '../src/db.js';
import { signEmailVerification } from '../src/services/tokens.js';

const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3000';

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function req(method, path, body, token) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

const createdRestaurantIds = [];

async function main() {
  // 0) o servidor está vivo?
  const health = await fetch(`${BASE}/health`).catch(() => null);
  if (!health || !health.ok) {
    console.error(`Backend não está a responder em ${BASE}. Arranca-o com "npm start" e tenta de novo.`);
    process.exit(1);
  }

  const suffix = crypto.randomBytes(4).toString('hex');
  const email = `smoke-${suffix}@example.test`;
  const password = 'PasswordForte123';

  console.log('\n1) Registo cria conta pendente (sem token)');
  const reg = await req('POST', '/api/auth/register', {
    email,
    password,
    restaurantName: 'Smoke Teste',
  });
  check('registo devolve 201', reg.status === 201, `status ${reg.status}`);
  check('registo não devolve token', !reg.data.token);

  if (reg.status === 201) {
    const r = await pool.query('SELECT restaurant_id FROM users WHERE email = $1', [email]);
    if (r.rows[0]?.restaurant_id) createdRestaurantIds.push(r.rows[0].restaurant_id);
  }

  console.log('\n2) Login bloqueado enquanto o email não é confirmado');
  const blocked = await req('POST', '/api/auth/login', { email, password });
  check('login devolve 403', blocked.status === 403, `status ${blocked.status}`);
  check('código EMAIL_NOT_VERIFIED', blocked.data.code === 'EMAIL_NOT_VERIFIED', blocked.data.code);

  console.log('\n2.1) Reenvio do email de confirmação');
  const resend = await req('POST', '/api/auth/resend-verification', { email });
  check('resend devolve 200', resend.status === 200, `status ${resend.status}`);
  const resendUnknown = await req('POST', '/api/auth/resend-verification', {
    email: `ninguem-${suffix}@example.test`,
  });
  check('resend não revela emails inexistentes (200 na mesma)', resendUnknown.status === 200, `status ${resendUnknown.status}`);

  console.log('\n3) Confirmação de email (token assinado localmente)');
  const u = await pool.query('SELECT id, restaurant_id FROM users WHERE email = $1', [email]);
  if (u.rows[0]) {
    const token = signEmailVerification(u.rows[0]);
    const verified = await req('POST', '/api/auth/verify-email', { token });
    check('verify-email devolve ok', verified.status === 200 && verified.data.ok);

    const login = await req('POST', '/api/auth/login', { email, password });
    check('login passa a funcionar', login.status === 200 && Boolean(login.data.token), `status ${login.status}`);
    check('email fica confirmado no token', login.data.user?.emailVerified === true);

    if (login.data.token) {
      console.log('\n3.1) Estado inicial: em período de teste');
      const status0 = await req('GET', '/api/billing/status', null, login.data.token);
      check('billing/status reporta o teste', status0.data.isTrial === true, JSON.stringify(status0.data));

      // O bloqueio por subscrição só existe quando o Stripe está configurado
      // (sem chaves não há forma de pagar — ver middleware/subscription.js).
      if (status0.data.configured) {
        console.log('\n3.2) Teste expirado → acesso aos dados bloqueado (402)');
        await pool.query(
          `UPDATE restaurants SET current_period_end = NOW() - INTERVAL '1 day' WHERE id = $1`,
          [u.rows[0].restaurant_id]
        );
        const gated = await req('GET', '/api/devices', null, login.data.token);
        check('GET /api/devices devolve 402', gated.status === 402, `status ${gated.status}`);
        check('código SUBSCRIPTION_INACTIVE', gated.data.code === 'SUBSCRIPTION_INACTIVE', gated.data.code);

        await pool.query(
          `UPDATE restaurants SET current_period_end = NOW() + INTERVAL '1 day' WHERE id = $1`,
          [u.rows[0].restaurant_id]
        );
        const reopened = await req('GET', '/api/devices', null, login.data.token);
        check('volta a 200 depois de renovar', reopened.status === 200, `status ${reopened.status}`);
      } else {
        console.log('  (Stripe por configurar: o bloqueio de subscrição não se aplica — teste ignorado)');
      }
    }
  }

  console.log('\n4) Recuperação de password não revela se o email existe');
  const forgot = await req('POST', '/api/auth/forgot-password', { email: `ninguem-${suffix}@example.test` });
  check('forgot-password devolve 200 na mesma', forgot.status === 200, `status ${forgot.status}`);

  console.log('\n5) Demonstração entra sem confirmação de email');
  const demo = await req('POST', '/api/auth/demo', { email: `dest-${suffix}@example.test` });
  check('demo devolve 201', demo.status === 201, `status ${demo.status}`);
  const creds = demo.data.demo; // presente sem RESEND_API_KEY configurado
  if (creds?.email) {
    const demoLogin = await req('POST', '/api/auth/login', {
      email: creds.email,
      password: creds.password,
    });
    check('login na conta de demonstração', demoLogin.status === 200, `status ${demoLogin.status}`);

    if (demoLogin.data.token) {
      const devices = await req('GET', '/api/devices', null, demoLogin.data.token);
      check('demo vê as suas 2 arcas', Array.isArray(devices.data) && devices.data.length === 2, `${devices.data?.length} arcas`);

      const billing = await req('GET', '/api/billing/status', null, demoLogin.data.token);
      check('billing/status responde (configured=false sem chaves)', billing.status === 200, `status ${billing.status}`);
      check('demo está inativa=false / ativa', billing.data.active === true, JSON.stringify(billing.data));

      const checkout = await req('POST', '/api/billing/checkout', null, demoLogin.data.token);
      check('checkout devolve 503 sem Stripe configurado', checkout.status === 503, `status ${checkout.status}`);
    }
    const dr = await pool.query('SELECT restaurant_id FROM users WHERE email = $1', [creds.email]);
    if (dr.rows[0]?.restaurant_id) createdRestaurantIds.push(dr.rows[0].restaurant_id);
  } else {
    console.log('  (sem RESEND_API_KEY: as credenciais deviam vir na resposta — verifica o backend)');
    const dr = await pool.query(
      "SELECT restaurant_id FROM users WHERE email LIKE 'demo-%@demo.fridgemonitor.pt' ORDER BY id DESC LIMIT 1"
    );
    if (dr.rows[0]?.restaurant_id) createdRestaurantIds.push(dr.rows[0].restaurant_id);
  }

  console.log('\n6) Validação de inputs');
  const short = await req('POST', '/api/auth/register', {
    email: `x-${suffix}@example.test`,
    password: 'curta',
    restaurantName: 'X',
  });
  check('password curta é rejeitada', short.status === 400, `status ${short.status}`);
}

async function cleanup() {
  if (createdRestaurantIds.length === 0) return;
  // users/devices têm ON DELETE CASCADE a partir de restaurants.
  await pool.query('DELETE FROM restaurants WHERE id = ANY($1::int[])', [createdRestaurantIds]);
  console.log(`\nLimpeza: ${createdRestaurantIds.length} restaurante(s) de teste removido(s).`);
}

try {
  await main();
} catch (err) {
  console.error('\nErro inesperado:', err.message);
  failed++;
} finally {
  await cleanup();
  await pool.end();
  console.log(`\n${passed} passaram, ${failed} falharam.`);
  process.exit(failed === 0 ? 0 : 1);
}
