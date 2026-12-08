import crypto from 'node:crypto';
import type { PaillierAggregationResult, PaillierEncryptedItem } from '../src/shared/types.ts';

// ── Server-only key material (never sent to frontend) ────────────────────────
function resolveAesKey(): Buffer {
  const envHex = process.env.EDGECARE_STORAGE_KEY?.trim();
  if (envHex && /^[0-9a-fA-F]{64}$/.test(envHex)) {
    return Buffer.from(envHex, 'hex');
  }
  return crypto.randomBytes(32);
}

function resolvePseudonymSalt(): Buffer {
  const envSalt = process.env.EDGECARE_PSEUDONYM_SALT?.trim();
  if (envSalt && envSalt.length >= 16) {
    return Buffer.from(envSalt, 'utf8');
  }
  return crypto.randomBytes(32);
}

const SERVER_AES_KEY: Buffer = resolveAesKey();
const SERVER_PSEUDONYM_SALT: Buffer = resolvePseudonymSalt();

export function pseudonymisePatientId(rawPatientId: string): string {
  const normalized = rawPatientId.trim().toUpperCase();
  const digest = crypto
    .createHmac('sha256', SERVER_PSEUDONYM_SALT)
    .update(normalized)
    .digest('hex')
    .toUpperCase();
  return `PSN-${digest.slice(0, 4)}-${digest.slice(4, 8)}`;
}

export interface AesGcmEnvelope {
  ivHex: string;
  authTagHex: string;
  ciphertextHex: string;
  algorithm: 'AES-256-GCM';
}

export function encryptPayloadAesGcm(payload: unknown): AesGcmEnvelope {
  const iv = crypto.randomBytes(12); // 96-bit recommended nonce for GCM
  const cipher = crypto.createCipheriv('aes-256-gcm', SERVER_AES_KEY, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ivHex: iv.toString('hex'),
    authTagHex: authTag.toString('hex'),
    ciphertextHex: encrypted.toString('hex'),
    algorithm: 'AES-256-GCM',
  };
}

export function decryptPayloadAesGcm(
  ciphertextHex: string,
  ivHex: string,
  authTagHex: string,
): { ok: true; data: unknown } | { ok: false; error: string } {
  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      SERVER_AES_KEY,
      Buffer.from(ivHex, 'hex'),
    );
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(ciphertextHex, 'hex')),
      decipher.final(),
    ]);
    return { ok: true, data: JSON.parse(decrypted.toString('utf8')) };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Authentication tag verification failed';
    return { ok: false, error: message };
  }
}

export function sha256ShortHash(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, 16);
}

// ── Real Paillier Partially Homomorphic Cryptosystem (BigInt) ────────────────

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) {
      result = (result * b) % mod;
    }
    e >>= 1n;
    b = (b * b) % mod;
  }
  return result;
}

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

function lcm(a: bigint, b: bigint): bigint {
  return (a / gcd(a, b)) * b;
}

function modInverse(a: bigint, m: bigint): bigint {
  let m0 = m;
  let x0 = 0n;
  let x1 = 1n;
  let aa = ((a % m) + m) % m;
  while (aa > 1n) {
    const q = aa / m0;
    let t = m0;
    m0 = aa % m0;
    aa = t;
    t = x0;
    x0 = x1 - q * x0;
    x1 = t;
  }
  if (x1 < 0n) x1 += m;
  return x1;
}

function randomBigInt(bits: number): bigint {
  const bytes = Math.ceil(bits / 8);
  const buf = crypto.randomBytes(bytes);
  // Set MSB and LSB to ensure exact bit length and odd candidate
  const extraBits = bytes * 8 - bits;
  buf[0] &= (0xff >> extraBits);
  buf[0] |= 1 << (7 - extraBits);
  buf[buf.length - 1] |= 1;
  return BigInt('0x' + buf.toString('hex'));
}

function isProbablePrime(n: bigint, rounds = 16): boolean {
  if (n < 2n) return false;
  const smallPrimes = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
  for (const p of smallPrimes) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }

  let d = n - 1n;
  let s = 0;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s += 1;
  }

  const byteLen = Math.ceil(n.toString(2).length / 8);
  for (let i = 0; i < rounds; i++) {
    let a = 0n;
    while (a < 2n || a >= n - 2n) {
      const randHex = crypto.randomBytes(byteLen).toString('hex');
      a = (BigInt('0x' + randHex) % (n - 3n)) + 2n;
    }
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let composite = true;
    for (let r = 1; r < s; r++) {
      x = modPow(x, 2n, n);
      if (x === n - 1n) {
        composite = false;
        break;
      }
    }
    if (composite) return false;
  }
  return true;
}

function generatePrime(bits: number): bigint {
  while (true) {
    const candidate = randomBigInt(bits);
    if (isProbablePrime(candidate)) return candidate;
  }
}

function randomCoprime(n: bigint): bigint {
  const byteLen = Math.ceil(n.toString(2).length / 8);
  while (true) {
    const candidate = BigInt('0x' + crypto.randomBytes(byteLen).toString('hex')) % n;
    if (candidate > 1n && gcd(candidate, n) === 1n) {
      return candidate;
    }
  }
}

interface PaillierKeyPair {
  bits: number;
  // Public key
  n: bigint;
  n2: bigint;
  g: bigint;
  // Private key (strictly server-side)
  lambda: bigint;
  mu: bigint;
}

function generatePaillierKeyPair(primeBits = 128): PaillierKeyPair {
  let p = generatePrime(primeBits);
  let q = generatePrime(primeBits);
  while (p === q || gcd(p * q, (p - 1n) * (q - 1n)) !== 1n) {
    q = generatePrime(primeBits);
  }
  const n = p * q;
  const n2 = n * n;
  const g = n + 1n;
  const lambda = lcm(p - 1n, q - 1n);
  // With g = n + 1, L((n+1)^lambda mod n^2) = lambda mod n, so mu = lambda^-1 mod n
  const mu = modInverse(lambda, n);
  return { bits: primeBits * 2, n, n2, g, lambda, mu };
}

// Lazily initialized server-only Paillier keypair
let paillierKeys: PaillierKeyPair | null = null;
function getPaillierKeys(): PaillierKeyPair {
  if (!paillierKeys) {
    paillierKeys = generatePaillierKeyPair(128); // 256-bit modulus (fast interactive BigInt demo)
  }
  return paillierKeys;
}

function paillierEncrypt(m: bigint, keys: PaillierKeyPair): bigint {
  const r = randomCoprime(keys.n);
  // g^m mod n^2 = (1 + m*n) mod n^2 when g = n + 1
  const gm = (1n + m * keys.n) % keys.n2;
  const rn = modPow(r, keys.n, keys.n2);
  return (gm * rn) % keys.n2;
}

function paillierDecrypt(c: bigint, keys: PaillierKeyPair): bigint {
  const u = modPow(c, keys.lambda, keys.n2);
  const lVal = (u - 1n) / keys.n;
  return (lVal * keys.mu) % keys.n;
}

function previewBigIntHex(val: bigint): string {
  const hex = val.toString(16).toUpperCase();
  if (hex.length <= 28) return `0x${hex}`;
  return `0x${hex.slice(0, 14)}…${hex.slice(-10)}`;
}

export function runPaillierAggregationDemo(
  metricName: string,
  entries: Array<{ label: string; pseudonymId: string; value: number }>,
  scaleFactor = 10,
): PaillierAggregationResult {
  const start = performance.now();
  const keys = getPaillierKeys();

  const items: PaillierEncryptedItem[] = [];
  let encryptedProduct = 1n;
  let plaintextSum = 0;

  for (const entry of entries) {
    const safeVal = Math.max(0, entry.value);
    const scaled = Math.round(safeVal * scaleFactor);
    const cipher = paillierEncrypt(BigInt(scaled), keys);
    // Additive homomorphism: E(m1) * E(m2) mod n^2 = E(m1 + m2)
    encryptedProduct = (encryptedProduct * cipher) % keys.n2;
    plaintextSum += safeVal;

    items.push({
      label: entry.label,
      pseudonymId: entry.pseudonymId,
      plaintextValue: Number(safeVal.toFixed(2)),
      scaledInt: scaled,
      ciphertextPreview: previewBigIntHex(cipher),
    });
  }

  // Trusted-side server decryption of ONLY the aggregated product
  const decryptedScaledSum = Number(paillierDecrypt(encryptedProduct, keys));
  const decryptedSum = Number((decryptedScaledSum / scaleFactor).toFixed(2));
  const count = Math.max(1, entries.length);
  const decryptedMean = Number((decryptedSum / count).toFixed(2));
  const roundedPlainSum = Number(plaintextSum.toFixed(2));
  const roundedPlainMean = Number((plaintextSum / count).toFixed(2));

  const computeLatencyMs = Number((performance.now() - start).toFixed(2));

  return {
    keyBits: keys.bits,
    publicKeyNPreview: previewBigIntHex(keys.n),
    publicKeyGPreview: previewBigIntHex(keys.g),
    privateKeyLocation: 'SERVER_MEMORY_ONLY_NEVER_EXPOSED',
    scaleFactor,
    metricName,
    items,
    encryptedProductPreview: previewBigIntHex(encryptedProduct),
    decryptedSum,
    decryptedMean,
    plaintextSum: roundedPlainSum,
    plaintextMean: roundedPlainMean,
    exactMatch: Math.abs(decryptedSum - roundedPlainSum) <= 0.15,
    computeLatencyMs,
  };
}
