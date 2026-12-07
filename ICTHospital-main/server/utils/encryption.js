const crypto = require('crypto');

const ENC_PREFIX = 'enc:v1:';
const ENC_REGEX = /^enc:v1:([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]+)$/;

let testEphemeralMasterKey = null;

/**
 * Resolves the 32-byte master encryption key strictly from ENCRYPTION_KEY env.
 * Uses an ephemeral random key when NODE_ENV === 'test'.
 */
const getMasterKey = () => {
  const raw = (process.env.ENCRYPTION_KEY || '').trim();
  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return Buffer.from(raw, 'hex');
    }
    try {
      const b64 = Buffer.from(raw, 'base64');
      if (b64.length === 32 && b64.toString('base64').replace(/=+$/, '') === raw.replace(/=+$/, '')) {
        return b64;
      }
    } catch (_) {
      // Fall through to SHA-256 derivation for passphrase keys
    }
    if (raw.length < 16) {
      throw new Error('ENCRYPTION_KEY must be at least 16 characters (recommended: 64-character hex string).');
    }
    return crypto.createHash('sha256').update(raw, 'utf8').digest();
  }

  if (process.env.NODE_ENV === 'test') {
    if (!testEphemeralMasterKey) {
      testEphemeralMasterKey = crypto.randomBytes(32);
    }
    return testEphemeralMasterKey;
  }

  throw new Error('ENCRYPTION_KEY environment variable is required. Set a 64-char hex key in server/.env.');
};

// Derive distinct purpose-bound keys via HKDF (encryption vs blind indexing)
const getAesKey = () =>
  Buffer.from(
    crypto.hkdfSync('sha256', getMasterKey(), 'icthospital-aes-salt-v1', 'icthospital:aes-256-gcm:v1', 32)
  );

const getHmacKey = () =>
  Buffer.from(
    crypto.hkdfSync('sha256', getMasterKey(), 'icthospital-hmac-salt-v1', 'icthospital:hmac-sha256:blind-index:v1', 32)
  );

const isEncrypted = (value) => typeof value === 'string' && ENC_REGEX.test(value);

/**
 * Encrypts a non-empty string using AES-256-GCM with a fresh random 96-bit IV.
 */
const encryptString = (value) => {
  if (value === null || value === undefined || value === '') return '';
  const str = String(value);
  if (!str) return '';
  if (isEncrypted(str)) return str;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENC_PREFIX}${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
};

/**
 * Decrypts an enc:v1 AES-256-GCM payload back to UTF-8 string.
 * Legacy unencrypted values pass through unchanged.
 */
const decryptString = (value) => {
  if (typeof value !== 'string' || !value) return value;
  const match = value.match(ENC_REGEX);
  if (!match) return value;

  try {
    const iv = Buffer.from(match[1], 'base64url');
    const authTag = Buffer.from(match[2], 'base64url');
    const ciphertext = Buffer.from(match[3], 'base64url');

    const decipher = crypto.createDecipheriv('aes-256-gcm', getAesKey(), iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch (err) {
    throw new Error('Failed to decrypt protected field (invalid ENCRYPTION_KEY or tampered ciphertext).');
  }
};

/**
 * Encrypts an arbitrary JSON-serializable object/value for Mixed fields.
 */
const encryptJson = (value) => {
  if (value === null || value === undefined || value === '') return value;
  if (isEncrypted(value)) return value;
  return encryptString(JSON.stringify({ __encJson: value }));
};

/**
 * Decrypts an encrypted JSON Mixed field back to its original JS structure.
 */
const decryptJson = (value) => {
  if (typeof value !== 'string' || !isEncrypted(value)) return value;
  const raw = decryptString(value);
  try {
    const parsed = JSON.parse(raw);
    if (parsed && Object.prototype.hasOwnProperty.call(parsed, '__encJson')) {
      return parsed.__encJson;
    }
    return parsed;
  } catch (_) {
    return raw;
  }
};

const normalizeForBlindIndex = (value, normalizer = 'default') => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (normalizer === 'email') return raw.toLowerCase();
  if (normalizer === 'phone') {
    const digits = raw.replace(/\D/g, '');
    return digits.length > 0 ? digits : raw.toLowerCase();
  }
  if (normalizer === 'cnic') {
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 13) {
      return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12, 13)}`;
    }
    return raw.toLowerCase();
  }
  return raw.toLowerCase();
};

/**
 * Generates a keyed deterministic HMAC-SHA256 blind index for searching encrypted columns.
 */
const blindIndex = (value, context = 'default', normalizer = 'default') => {
  if (value === null || value === undefined || value === '') return '';
  if (isEncrypted(value)) return '';
  const normalized = normalizeForBlindIndex(value, normalizer);
  if (!normalized) return '';
  return crypto
    .createHmac('sha256', getHmacKey())
    .update(`${context}:${normalized}`, 'utf8')
    .digest('hex');
};

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = {
  ENC_PREFIX,
  isEncrypted,
  encryptString,
  decryptString,
  encryptJson,
  decryptJson,
  blindIndex,
  normalizeForBlindIndex,
  escapeRegex,
};
