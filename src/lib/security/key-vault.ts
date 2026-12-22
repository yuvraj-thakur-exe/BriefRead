import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

export interface EncryptedSecretPayload {
  ciphertext: string;
  iv: string;
  authTag: string;
  keyVersion: string;
}

const DEFAULT_KEY_VERSION = 'v1';

const globalForVault = globalThis as unknown as {
  __briefreadyEphemeralVaultKey?: Buffer;
};

/**
 * Reports whether a durable server-side vault encryption secret is configured.
 * When false, CMS keys may only live in transient runtime memory and must never
 * be written to a database in plaintext.
 */
export function isVaultEncryptionConfigured(): boolean {
  const raw = (process.env.API_KEY_VAULT_SECRET ?? '').trim();
  return raw.length >= 16;
}

function resolveVaultKey(): Buffer {
  const raw = (process.env.API_KEY_VAULT_SECRET ?? '').trim();
  if (raw.length >= 16) {
    return createHash('sha256').update(raw, 'utf8').digest();
  }
  if (!globalForVault.__briefreadyEphemeralVaultKey) {
    globalForVault.__briefreadyEphemeralVaultKey = randomBytes(32);
  }
  return globalForVault.__briefreadyEphemeralVaultKey;
}

/**
 * Computes a server-keyed HMAC-SHA256 digest solely for duplicate-key detection
 * within a pool without storing or comparing plaintext secrets outside memory.
 */
export function hashApiKeyForDedup(plaintext: string): string {
  const trimmed = plaintext.trim();
  return createHmac('sha256', resolveVaultKey()).update(trimmed, 'utf8').digest('hex');
}

export function encryptApiKey(plaintext: string): EncryptedSecretPayload {
  const trimmed = plaintext.trim();
  if (!trimmed) {
    throw new Error('Cannot encrypt an empty API key.');
  }
  const key = resolveVaultKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    keyVersion: DEFAULT_KEY_VERSION,
  };
}

export function decryptApiKey(payload: EncryptedSecretPayload): string {
  const key = resolveVaultKey();
  const iv = Buffer.from(payload.iv, 'base64');
  const authTag = Buffer.from(payload.authTag, 'base64');
  const encrypted = Buffer.from(payload.ciphertext, 'base64');

  if (iv.length !== 12 || authTag.length !== 16) {
    throw new Error('Invalid encrypted secret envelope parameters.');
  }

  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}

export function maskSecretSuffix(secret: string): string {
  const clean = secret.trim();
  if (clean.length < 4) return '****';
  return clean.slice(-4);
}

export function constantTimeTokenMatch(provided: string, expected: string): boolean {
  const a = createHash('sha256').update(provided, 'utf8').digest();
  const b = createHash('sha256').update(expected, 'utf8').digest();
  return timingSafeEqual(a, b);
}
