// Browser Web Crypto API AES-256-GCM demonstration
// Key is generated with extractable = false so private key material can NEVER be exported or displayed.

export interface BrowserAesDemoState {
  keyFingerprint: string; // Non-secret session label only
  ivHex: string;
  ciphertextHex: string;
  tamperedCiphertextHex: string | null;
  plaintextLength: number;
  ciphertextLength: number;
  encryptLatencyMs: number;
}

let sessionKeyPromise: Promise<CryptoKey> | null = null;
let sessionKeyLabel = '';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.trim();
  const buf = new ArrayBuffer(Math.floor(clean.length / 2));
  const out = new Uint8Array(buf);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function getNonExtractableKey(): Promise<{ key: CryptoKey; label: string }> {
  if (!window.crypto?.subtle) {
    throw new Error('Browser Web Crypto API (crypto.subtle) is unavailable in this context.');
  }
  if (!sessionKeyPromise) {
    sessionKeyPromise = window.crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false, // CRITICAL: non-extractable so private key material can never be read or rendered
      ['encrypt', 'decrypt'],
    );
    const idBytes = window.crypto.getRandomValues(new Uint8Array(4));
    sessionKeyLabel = `NON-EXTRACTABLE-SUBTLE-${bytesToHex(idBytes).toUpperCase()}`;
  }
  const key = await sessionKeyPromise;
  return { key, label: sessionKeyLabel };
}

export async function browserAesEncrypt(plaintext: string): Promise<BrowserAesDemoState> {
  const t0 = performance.now();
  const { key, label } = await getNonExtractableKey();
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);

  const encryptedBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    key,
    encoded,
  );

  const cipherBytes = new Uint8Array(encryptedBuf);
  const encryptLatencyMs = Number((performance.now() - t0).toFixed(2));

  return {
    keyFingerprint: label,
    ivHex: bytesToHex(iv),
    ciphertextHex: bytesToHex(cipherBytes),
    tamperedCiphertextHex: null,
    plaintextLength: encoded.byteLength,
    ciphertextLength: cipherBytes.byteLength,
    encryptLatencyMs,
  };
}

export function flipCiphertextByte(ciphertextHex: string): string {
  const bytes = hexToBytes(ciphertextHex);
  if (bytes.length > 0) {
    const idx = Math.min(3, bytes.length - 1);
    bytes[idx] = bytes[idx] ^ 0xff;
  }
  return bytesToHex(bytes);
}

export async function browserAesDecrypt(
  ciphertextHex: string,
  ivHex: string,
): Promise<{ ok: true; plaintext: string; latencyMs: number } | { ok: false; error: string }> {
  try {
    const t0 = performance.now();
    const { key } = await getNonExtractableKey();
    const iv = hexToBytes(ivHex);
    const cipherBytes = hexToBytes(ciphertextHex);

    const decryptedBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, tagLength: 128 },
      key,
      cipherBytes,
    );

    const plaintext = new TextDecoder().decode(decryptedBuf);
    return {
      ok: true,
      plaintext,
      latencyMs: Number((performance.now() - t0).toFixed(2)),
    };
  } catch {
    return {
      ok: false,
      error:
        'OperationError: AES-256-GCM authentication tag verification failed. Ciphertext or IV was modified.',
    };
  }
}
