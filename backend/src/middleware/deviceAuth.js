import { pool } from '../db.js';

// Cada arca (ESP32) autentica-se com um token único e secreto,
// enviado no header 'X-Device-Token'. Não é apenas um "device ID" —
// um ID pode ser adivinhado/enumerado; o token não é.
export async function requireDeviceToken(req, res, next) {
  const token = req.headers['x-device-token'];

  if (!token) {
    return res.status(401).json({ error: 'Device token em falta.' });
  }

  try {
    const result = await pool.query(
      `SELECT d.id, d.name AS device_name, d.restaurant_id, d.min_temp, d.max_temp, d.is_active,
              r.name AS restaurant_name, r.whatsapp_number
       FROM devices d
       LEFT JOIN restaurants r ON r.id = d.restaurant_id
       WHERE d.device_token = $1`,
      [token]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Device token inválido.' });
    }

    const device = result.rows[0];

    // Ainda não emparelhada: recebemos a leitura, mas não a guardamos nem
    // alertamos — não há dono. 409 diz ao firmware que precisa de emparelhar.
    if (device.restaurant_id === null) {
      return res.status(409).json({ error: 'Dispositivo ainda não emparelhado.' });
    }

    if (!device.is_active) {
      return res.status(403).json({ error: 'Dispositivo desativado.' });
    }

    req.device = device;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
}
