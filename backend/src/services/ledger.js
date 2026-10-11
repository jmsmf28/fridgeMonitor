import { pool } from '../db.js';
import { sendWhatsAppAlert } from './whatsapp.js';

// ------------------------------------------------------------------
// Limites físicos plausíveis para uma arca frigorífica/congelador.
// Qualquer leitura fora disto é hardware/erro de sensor, não um valor real.
// ------------------------------------------------------------------
export const PLAUSIBLE_MIN = -40;
export const PLAUSIBLE_MAX = 60;

/**
 * Regista uma leitura de temperatura para uma arca e aplica a lógica de
 * alertas (HACCP). Partilhado pelo ingest do firmware (POST /api/readings)
 * e pelo simulador do modo de demonstração.
 *
 * @param {object} device  { id, device_name, min_temp, max_temp, whatsapp_number, restaurant_name }
 * @param {number} temperature
 * @returns {Promise<{ status: number, body: object }>}
 */
export async function recordReading(device, temperature) {
  if (typeof temperature !== 'number' || Number.isNaN(temperature)) {
    return { status: 400, body: { error: 'Campo "temperature" deve ser numérico.' } };
  }

  const isValid = temperature >= PLAUSIBLE_MIN && temperature <= PLAUSIBLE_MAX;

  await pool.query(
    `INSERT INTO temperature_logs (device_id, temperature, is_valid)
     VALUES ($1, $2, $3)`,
    [device.id, temperature, isValid]
  );

  await pool.query('UPDATE devices SET last_seen_at = NOW() WHERE id = $1', [device.id]);

  if (!isValid) {
    // Um único alerta aberto por arca enquanto o sensor continuar a enviar
    // valores implausíveis — sem isto, gera-se uma linha por cada leitura má.
    const existingInvalid = await pool.query(
      `SELECT id FROM alerts WHERE device_id = $1 AND type = 'invalid_reading' AND resolved = FALSE`,
      [device.id]
    );
    if (existingInvalid.rows.length === 0) {
      await pool.query(
        `INSERT INTO alerts (device_id, type, message)
         VALUES ($1, 'invalid_reading', $2)`,
        [device.id, `Leitura fora do intervalo plausível: ${temperature}°C`]
      );
    }
    // Não guardamos isto como facto — devolvemos 202 para o ESP32 saber
    // que foi recebido, mas sinalizamos que foi tratado como erro.
    return { status: 202, body: { ok: true, warning: 'Leitura marcada como inválida.' } };
  }

  // Alerta de temperatura fora dos limites configurados para a arca (não erro de hardware)
  if (temperature > device.max_temp || temperature < device.min_temp) {
    const alertType = temperature > device.max_temp ? 'high_temp' : 'low_temp';

    // Só cria e envia um novo alerta se não houver já um aberto do mesmo tipo.
    // Isto evita enviar uma mensagem de WhatsApp a cada leitura enquanto o
    // problema persiste (ex: a cada minuto) — só uma vez até ser resolvido.
    const existing = await pool.query(
      `SELECT id FROM alerts WHERE device_id = $1 AND type = $2 AND resolved = FALSE`,
      [device.id, alertType]
    );

    if (existing.rows.length === 0) {
      const message =
        `⚠️ Alerta HACCP — ${device.restaurant_name}\n` +
        `Arca "${device.device_name}" registou ${temperature}°C, fora do intervalo seguro ` +
        `(${device.min_temp}°C a ${device.max_temp}°C).`;

      await pool.query(
        `INSERT INTO alerts (device_id, type, message) VALUES ($1, $2, $3)`,
        [device.id, alertType, message]
      );

      await sendWhatsAppAlert(device.whatsapp_number, message);
    }
  } else {
    // Temperatura normalizada — resolve quaisquer alertas abertos desta arca.
    // Assim, se voltar a sair do intervalo mais tarde, um NOVO alerta (e mensagem) é enviado.
    await pool.query(
      `UPDATE alerts SET resolved = TRUE
       WHERE device_id = $1 AND type IN ('high_temp', 'low_temp') AND resolved = FALSE`,
      [device.id]
    );
  }

  return { status: 201, body: { ok: true } };
}
