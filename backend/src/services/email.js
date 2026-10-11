import nodemailer from 'nodemailer';

// Envio de emails (verificação de conta, reposição de password, demo).
// Se o SMTP não estiver configurado, os emails são escritos na consola em vez
// de enviados — a app continua a funcionar em desenvolvimento.

let transporter = null;

function getTransporter() {
  if (transporter !== null) return transporter;

  if (process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  } else {
    transporter = false; // marca "não configurado" sem repetir o aviso
  }
  return transporter;
}

export async function sendMail({ to, subject, text }) {
  const tx = getTransporter();
  if (!tx) {
    console.log(`[email:dev] Para: ${to} | ${subject}\n${text}\n`);
    return { delivered: false, reason: 'smtp_not_configured' };
  }
  await tx.sendMail({
    from: process.env.SMTP_FROM || 'FridgeMonitor <no-reply@fridgemonitor.pt>',
    to,
    subject,
    text,
  });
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
