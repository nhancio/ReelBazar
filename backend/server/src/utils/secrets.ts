import crypto from 'node:crypto';

const ALGO = 'aes-256-gcm';
const DEV_KEY = crypto.createHash('sha256').update('rava-dev-token-key').digest();

function key(): Buffer {
  const raw = (process.env.TOKEN_ENCRYPTION_KEY ?? '').trim();
  if (raw) {
    const buf = /^[0-9a-fA-F]{64}$/.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
    if (buf.length === 32) return buf;
    throw new Error('TOKEN_ENCRYPTION_KEY must decode to 32 bytes');
  }
  if (process.env.NODE_ENV === 'production') throw new Error('TOKEN_ENCRYPTION_KEY required in production');
  return DEV_KEY;
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((b) => b.toString('base64url')).join('.');
}

export function decryptSecret(value: string): string {
  const [ivB, tagB, dataB] = value.split('.');
  if (!ivB || !tagB || !dataB) throw new Error('Malformed secret');
  const decipher = crypto.createDecipheriv(ALGO, key(), Buffer.from(ivB, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagB, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(dataB, 'base64url')), decipher.final()]).toString('utf8');
}
