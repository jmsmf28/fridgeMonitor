import crypto from 'crypto';

// Alfabeto sem caracteres ambíguos (0/O, 1/I/L) — o código é lido de uma
// etiqueta e escrito à mão pelo utilizador, por isso a legibilidade importa.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const GROUP_LEN = 4;
const GROUPS = 2; // 8 caracteres no total, ex: "K7M2-9PQR"

// Gera um código de emparelhamento legível, ex: "K7M2-9PQR".
// São 8 caracteres de um alfabeto de 32 → ~40 bits de entropia. É pouco para
// um segredo de longa duração, mas adequado para um código de uso único,
// protegido por rate limiting (ver pairingLimiter). O segredo que o firmware
// usa é o device_token, não este código.
export function generatePairingCode() {
  const bytes = crypto.randomBytes(GROUP_LEN * GROUPS);
  let code = '';
  for (let i = 0; i < GROUP_LEN * GROUPS; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code.slice(0, GROUP_LEN) + '-' + code.slice(GROUP_LEN);
}

// Forma canónica gravada e consultada na base de dados: maiúsculas, sem
// traços nem espaços. Aceita o que o utilizador escrever (com traços, espaços
// ou minúsculas) e devolve a chave estável.
export function normalizePairingCode(input) {
  if (typeof input !== 'string') return '';
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}
