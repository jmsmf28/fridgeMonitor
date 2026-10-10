import twilio from 'twilio';

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_WHATSAPP_FROM; // ex: 'whatsapp:+14155238886' (sandbox) ou o teu número aprovado

const client = accountSid && authToken ? twilio(accountSid, authToken) : null;

/**
 * Envia um alerta por WhatsApp. Falha em silêncio (com log) se o Twilio
 * não estiver configurado ou o restaurante não tiver número guardado —
 * um alerta falhado nunca deve impedir o registo da leitura de temperatura.
 */
export async function sendWhatsAppAlert(toNumber, message) {
  if (!client) {
    console.warn('[WhatsApp] Twilio não configurado (ver TWILIO_* no .env). Mensagem não enviada:', message);
    return;
  }
  if (!toNumber) {
    console.warn('[WhatsApp] Restaurante sem número configurado — alerta não enviado.');
    return;
  }

  try {
    await client.messages.create({
      from: fromNumber,
      to: `whatsapp:${toNumber}`,
      body: message,
    });
  } catch (err) {
    console.error('[WhatsApp] Falha ao enviar alerta:', err.message);
  }
}
