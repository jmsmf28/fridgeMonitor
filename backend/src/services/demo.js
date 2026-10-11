import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import { recordReading } from './ledger.js';

const DEMO_DAYS = 14;
// Depois de expirar, a conta de demonstração ainda é mantida alguns dias (dá
// margem a quem esteja a testar no fim do prazo) antes de ser apagada.
const DEMO_GRACE_DAYS = 3;

// Simulador simples: mantém a temperatura a rondar um alvo (setpoint) com
// pequenos desvios, para as leituras de demonstração parecerem plausíveis.
const deviceState = new Map(); // deviceId -> última temperatura

// Gera uma password temporária legível (ex: "Gelo-Frio-4021").
function randomPassword() {
  const words = ['Gelo', 'Frio', 'Norte', 'Arca', 'Neve', 'Brisa', 'Lima', 'Cobalto', 'Serra', 'Vento'];
  const w1 = words[crypto.randomInt(words.length)];
  const w2 = words[crypto.randomInt(words.length)];
  const n = crypto.randomInt(1000, 9999);
  return `${w1}-${w2}-${n}`;
}

// Alvo de temperatura por tipo de arca (frigorífico ~3°C, congelador ~-21°C).
function setpointFor(deviceType) {
  return deviceType === 'freezer' ? -21 : 3;
}

/**
 * Cria uma conta de demonstração completa: restaurante + dono + 2 arcas
 * (uma frigorífica, uma congeladora) com umas horas de leituras simuladas,
 * para o dashboard não aparecer vazio. Marca a subscrição como 'demo' por
 * DEMO_DAYS dias.
 *
 * O email fica logo verificado (não há link de confirmação neste fluxo: as
 * credenciais são enviadas diretamente por email).
 *
 * @returns {{ email, password, restaurantId, restaurantName, expiresAt }}
 */
export async function provisionDemo() {
  const suffix = crypto.randomBytes(4).toString('hex'); // unicidade sem colidir
  const restaurantName = 'Demonstração FridgeMonitor';
  const email = `demo-${suffix}@demo.fridgemonitor.pt`;
  const password = randomPassword();

  const client = await pool.connect();
  let restaurantId;
  try {
    await client.query('BEGIN');

    const r = await client.query(
      `INSERT INTO restaurants (name, subscription_status, current_period_end)
       VALUES ($1, 'demo', NOW() + ($2 || ' days')::interval)
       RETURNING id`,
      [restaurantName, String(DEMO_DAYS)]
    );
    restaurantId = r.rows[0].id;

    const passwordHash = await bcrypt.hash(password, 12);

    await client.query(
      `INSERT INTO users (restaurant_id, email, password_hash, role, email_verified)
       VALUES ($1, $2, $3, 'owner', TRUE)`,
      [restaurantId, email, passwordHash]
    );

    const devices = [
      { name: 'Arca 1 — Cozinha', type: 'refrigeration', min: 0, max: 5 },
      { name: 'Congelador 1', type: 'freezer', min: -30, max: -18 },
    ];

    for (const d of devices) {
      const token = crypto.randomBytes(32).toString('hex');
      await client.query(
        `INSERT INTO devices (restaurant_id, name, device_token, device_type, min_temp, max_temp, claimed_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
        [restaurantId, d.name, token, d.type, d.min, d.max]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[demo] erro a criar a conta:', err);
    throw err;
  } finally {
    client.release();
  }

  // Leituras simuladas nas últimas ~3 horas (uma a cada 15 min) para as duas
  // arcas já terem histórico no dashboard. Falha suave: a conta é válida
  // mesmo que a simulação falhe.
  try {
    await seedHistory(restaurantId);
  } catch (err) {
    console.error('[demo] erro a semear histórico:', err);
  }

  const expiresAt = new Date(Date.now() + DEMO_DAYS * 24 * 60 * 60 * 1000);
  return { email, password, restaurantId, restaurantName, expiresAt };
}

async function seedHistory(restaurantId) {
  const devs = await pool.query(
    `SELECT id, device_type, min_temp, max_temp FROM devices WHERE restaurant_id = $1`,
    [restaurantId]
  );

  const now = Date.now();
  for (const device of devs.rows) {
    const target = setpointFor(device.device_type);
    for (let i = 12; i >= 0; i--) {
      const at = new Date(now - i * 15 * 60 * 1000);
      const temp = Number((target + (Math.random() * 2 - 1) * 0.8).toFixed(2));
      // Insere diretamente no histórico (sem passar pela lógica de alertas,
      // para não disparar WhatsApp em contas de demonstração).
      await pool.query(
        `INSERT INTO temperature_logs (device_id, temperature, is_valid, recorded_at)
         VALUES ($1, $2, TRUE, $3)`,
        [device.id, temp, at]
      );
      await pool.query('UPDATE devices SET last_seen_at = $1 WHERE id = $2', [at, device.id]);
    }
    deviceState.set(device.id, target);
  }
}

/**
 * Avança a simulação de uma conta de demonstração: lê o estado atual das
 * suas arcas e injeta uma leitura nova em cada, com um pequeno desvio.
 * Não envia alertas (as contas de demonstração não devem disparar WhatsApp).
 */
export async function tickDemo(restaurantId) {
  const devs = await pool.query(
    `SELECT d.id, d.name AS device_name, d.min_temp, d.max_temp, d.device_type,
            r.name AS restaurant_name
     FROM devices d JOIN restaurants r ON r.id = d.restaurant_id
     WHERE d.restaurant_id = $1`,
    [restaurantId]
  );

  for (const device of devs.rows) {
    const base = setpointFor(device.device_type);
    const prev = deviceState.get(device.id) ?? base;
    // Passeio aleatório com reversão à média, limitado a ±2°C do alvo.
    let next = prev + (Math.random() * 2 - 1) * 0.5;
    next = Math.max(base - 2, Math.min(base + 2, next));
    next = Number(next.toFixed(2));
    deviceState.set(device.id, next);

    // Reutiliza a lógica real mas com destino silencioso: whatsapp_number
    // null faz com que nenhum alerta seja enviado às contas de demonstração.
    await recordReading({ ...device, whatsapp_number: null }, next);
  }
}

/**
 * Avança todas as demonstrações ainda válidas. Chamada periodicamente por um
 * temporizador em server.js para as contas de demonstração parecerem "vivas"
 * (sem isto, a última leitura envelhece e a arca aparece offline).
 *
 * Nota: o temporizador corre no processo Node, por isso assume UMA instância do
 * backend. Com várias instâncias, mover para um job externo (cron / worker).
 */
export async function tickAllDemos() {
  const result = await pool.query(
    `SELECT id FROM restaurants
     WHERE subscription_status = 'demo' AND current_period_end > NOW()`
  );

  for (const row of result.rows) {
    try {
      await tickDemo(row.id);
    } catch (err) {
      // Uma demo com problemas não deve parar as outras.
      console.error(`[demo] erro a avançar a demonstração ${row.id}:`, err);
    }
  }
}

/**
 * Apaga as contas de demonstração já expiradas (com um período de tolerância),
 * para não se acumularem para sempre. As tabelas ligadas (users, devices,
 * temperature_logs, alerts) caem por ON DELETE CASCADE.
 *
 * Só toca em contas com subscription_status = 'demo': uma conta self-service
 * expirada é um cliente em potencial (pode ativar a subscrição a qualquer
 * momento) e NUNCA deve ser apagada automaticamente.
 *
 * @returns {number} número de restaurantes de demonstração removidos
 */
export async function purgeExpiredDemos() {
  const result = await pool.query(
    `DELETE FROM restaurants
     WHERE subscription_status = 'demo'
       AND current_period_end < NOW() - ($1 || ' days')::interval
     RETURNING id`,
    [String(DEMO_GRACE_DAYS)]
  );
  if (result.rowCount > 0) {
    console.log(`[demo] ${result.rowCount} conta(s) de demonstração expirada(s) removida(s).`);
  }
  return result.rowCount;
}
