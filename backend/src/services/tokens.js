import jwt from 'jsonwebtoken';
import crypto from 'crypto';

// Tokens de uso único para verificação de email e reposição de password.
// São JWTs assinados com o JWT_SECRET, com um `purpose` que os distingue dos
// tokens de sessão (um token de reset não pode ser usado como token de login).
// Evita uma tabela nova; a validade curta + o fingerprint da password tornam
// a reposição de uso único (mudar a password invalida o token).

const SECRET = () => process.env.JWT_SECRET;

function fingerprint(passwordHash) {
  return crypto.createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);
}

export function signEmailVerification(user) {
  return jwt.sign({ purpose: 'verify_email', userId: user.id }, SECRET(), { expiresIn: '24h' });
}

export function verifyEmailToken(token) {
  const payload = jwt.verify(token, SECRET());
  if (payload.purpose !== 'verify_email') throw new Error('purpose');
  return payload;
}

export function signPasswordReset(user) {
  return jwt.sign(
    { purpose: 'reset_password', userId: user.id, ph: fingerprint(user.password_hash) },
    SECRET(),
    { expiresIn: '1h' }
  );
}

// Devolve o payload se o token for válido E ainda corresponder à password
// atual (uso único). Lança se estiver expirado, adulterado ou já usado.
export function verifyPasswordResetToken(token, currentPasswordHash) {
  const payload = jwt.verify(token, SECRET());
  if (payload.purpose !== 'reset_password') throw new Error('purpose');
  if (payload.ph !== fingerprint(currentPasswordHash)) throw new Error('used');
  return payload;
}
