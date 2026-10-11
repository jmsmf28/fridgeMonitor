// Envio de emails (verificação de conta, reposição de password, demo).
// Usa a API HTTPS do Resend (https://resend.com). Se a chave não estiver
// configurada, os emails são escritos na consola em vez de enviados — a app
// continua a funcionar em desenvolvimento.

export async function sendMail({ to, subject, text }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log(`[email:dev] Para: ${to} | ${subject}\n${text}\n`);
    return { delivered: false, reason: 'resend_not_configured' };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM || 'FridgeMonitor <onboarding@resend.dev>',
      to: [to],
      subject,
      text,
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Resend respondeu ${res.status}: ${detail}`);
  }
  return { delivered: true };
}

export function verificationEmail(link) {
  return {
    subject: 'Confirma o teu email — FridgeMonitor',
    text:
      `Bem-vindo ao FridgeMonitor!\n\n` +
      `Confirma o teu email abrindo este link (válido por 24 horas):\n${link}\n\n` +
      `Se não foste tu a criar esta conta, ignora este email.`,
  };
}

export function demoCredentialsEmail(email, password, loginUrl) {
  return {
    subject: 'A tua conta de demonstração — FridgeMonitor',
    text:
      `A tua conta de demonstração está pronta, válida por 14 dias.\n\n` +
      `Entra em ${loginUrl}\nEmail: ${email}\nPassword: ${password}\n\n` +
      `Sem custos e sem cartão. Quando quiseres avançar para um plano, faz upgrade no painel.`,
  };
}

export function passwordResetEmail(link) {
  return {
    subject: 'Repor password — FridgeMonitor',
    text:
      `Recebemos um pedido para repor a password da tua conta.\n\n` +
      `Abre este link para definir uma nova password (válido por 1 hora):\n${link}\n\n` +
      `Se não foste tu, ignora este email — a tua password mantém-se.`,
  };
}
