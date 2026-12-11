import crypto from 'node:crypto';

const PREFIX = 'enc:v1:';
const IV_BYTES = 12;
const TAG_BYTES = 16;

export function deriveSecretsKey(rawKey = '', fallbackSeed = '') {
  const trimmed = String(rawKey || '').trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  const source = trimmed || `${String(fallbackSeed || 'vouchdrop-dev-key')}:vouchdrop-secrets-v1`;
  return crypto.createHash('sha256').update(source, 'utf8').digest();
}

export function createSecretBox({ encryptionKey = '', fallbackSeed = '' } = {}) {
  const keyBuf = deriveSecretsKey(encryptionKey, fallbackSeed);

  function isEncrypted(value) {
    return typeof value === 'string' && value.startsWith(PREFIX);
  }

  function encrypt(plaintext) {
    const str = String(plaintext ?? '');
    if (!str) return '';
    if (isEncrypted(str)) return str;
    const iv = crypto.randomBytes(IV_BYTES);
    const cipher = crypto.createCipheriv('aes-256-gcm', keyBuf, iv, { authTagLength: TAG_BYTES });
    const encrypted = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${PREFIX}${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  function decrypt(stored) {
    const str = String(stored ?? '');
    if (!str) return '';
    if (!isEncrypted(str)) return str; // Graceful backwards-compatible plaintext passthrough
    const parts = str.slice(PREFIX.length).split(':');
    if (parts.length !== 3) return '';
    try {
      const iv = Buffer.from(parts[0], 'hex');
      const tag = Buffer.from(parts[1], 'hex');
      const ciphertext = Buffer.from(parts[2], 'hex');
      if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) return '';
      const decipher = crypto.createDecipheriv('aes-256-gcm', keyBuf, iv, { authTagLength: TAG_BYTES });
      decipher.setAuthTag(tag);
      const out = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      return out.toString('utf8');
    } catch {
      return '';
    }
  }

  return { encrypt, decrypt, isEncrypted };
}
