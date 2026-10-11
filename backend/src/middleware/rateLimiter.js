import rateLimit from 'express-rate-limit';
import crypto from 'crypto';

// O device token vem do cliente, por isso não pode ser usado diretamente como
// chave do rate limiter: um atacante poderia forjar o token de OUTRO dispositivo
// e fazer com que fosse esse (a vítima) a ser limitado. Usamos um hash como chave
// opaca — estável para o mesmo token, mas não forjável a partir da vítima.
function deviceBucketKey(req) {
  const token = req.headers['x-device-token'];
  if (token) {
    return 'tok:' + crypto.createHash('sha256').update(String(token)).digest('hex');
  }
  return 'ip:' + req.ip;
}

// Login: limite apertado para dificultar força-bruta de passwords
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 10,
  message: { error: 'Demasiadas tentativas de login. Tenta novamente mais tarde.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Mudança da própria password: limite apertado (exige a password atual, mas
// não queremos permitir força-bruta a partir de uma sessão aberta).
export const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 10,
  keyGenerator: (req) => (req.user ? 'user:' + req.user.userId : 'ip:' + req.ip),
  message: { error: 'Demasiadas tentativas. Tenta novamente mais tarde.' },
});

// API geral (dashboard do utilizador)
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 min
  max: 120,
  message: { error: 'Demasiados pedidos. Abranda um pouco.' },
});

// Ingestão de leituras dos sensores: cada arca envia no máximo
// 1 leitura a cada ~10s em condições normais; margem generosa aqui
// para não bloquear picos legítimos, mas suficiente para travar DoS.
export const deviceIngestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  keyGenerator: deviceBucketKey,
  message: { error: 'Demasiadas leituras enviadas por este dispositivo.' },
});

// Emparelhamento: limita tentativas de adivinhar códigos de emparelhamento.
// Por utilizador autenticado quando possível, senão por IP.
export const pairingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 20,
  keyGenerator: (req) => (req.user ? 'user:' + req.user.userId : 'ip:' + req.ip),
  message: { error: 'Demasiadas tentativas de emparelhamento. Tenta novamente mais tarde.' },
});
