import type { AxiosInstance } from 'axios';
import { env } from '../env';

/**
 * The backend wraps responses as `{ _enc: true, iv: <base64>, data: <base64> }`
 * (header `X-Response-Encrypted: true`). This turns such an envelope back into JSON.
 *
 * Scheme (verified against the live API): AES-256-CBC, key = SHA-256 of the membership
 * key. The backend only uses the membership key when the request carries the header
 * `x-encryption-scope: membership` (set on both axios clients); without it, responses
 * are encrypted with a different key and cannot be read here.
 */
// Key from .env (NEXT_PUBLIC_RESPONSE_ENCRYPTION_KEY) if set, otherwise the shared key
// from the backend team. It ships in the browser bundle either way.
const FALLBACK_RESPONSE_ENCRYPTION_KEY = 'stranger-membership-key-2026-prod';
const RESPONSE_ENCRYPTION_KEY =
  env.NEXT_PUBLIC_RESPONSE_ENCRYPTION_KEY || FALLBACK_RESPONSE_ENCRYPTION_KEY;
const RESPONSE_ENCRYPTION_KEY_SOURCE = env.NEXT_PUBLIC_RESPONSE_ENCRYPTION_KEY
  ? '.env (NEXT_PUBLIC_RESPONSE_ENCRYPTION_KEY)'
  : 'built-in fallback';

// TEMP: verification log, remove once decryption is confirmed working
let keyLogged = false;
const logKeyOnce = (): void => {
  if (keyLogged) return;
  keyLogged = true;
  console.log(
    `[decrypt] TEMP key check: using ${RESPONSE_ENCRYPTION_KEY_SOURCE} key "${RESPONSE_ENCRYPTION_KEY}"`
  );
};

const CIPHER = {
  algorithm: 'AES-CBC' as const,
  deriveKey: async (secret: string): Promise<ArrayBuffer> =>
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)),
};

export type EncryptedEnvelope = { _enc: true; iv: string; data: string };

export const isEncryptedEnvelope = (value: unknown): value is EncryptedEnvelope =>
  typeof value === 'object' &&
  value !== null &&
  (value as { _enc?: unknown })._enc === true &&
  typeof (value as { iv?: unknown }).iv === 'string' &&
  typeof (value as { data?: unknown }).data === 'string';

const base64ToBytes = (b64: string): Uint8Array<ArrayBuffer> => {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

let cachedKey: Promise<CryptoKey> | null = null;

const getKey = (): Promise<CryptoKey> => {
  logKeyOnce(); // TEMP: remove with the log above
  if (!cachedKey) {
    cachedKey = CIPHER.deriveKey(RESPONSE_ENCRYPTION_KEY).then((raw) =>
      crypto.subtle.importKey('raw', raw, { name: CIPHER.algorithm }, false, ['decrypt'])
    );
    // Don't cache a failure forever
    cachedKey.catch(() => {
      cachedKey = null;
    });
  }
  return cachedKey;
};

export const decryptEnvelope = async (envelope: EncryptedEnvelope): Promise<unknown> => {
  const key = await getKey();
  const plain = await crypto.subtle.decrypt(
    { name: CIPHER.algorithm, iv: base64ToBytes(envelope.iv) },
    key,
    base64ToBytes(envelope.data)
  );
  return JSON.parse(new TextDecoder().decode(plain));
};

/**
 * Decrypts `{ _enc: true }` responses on an axios instance. Register it before other
 * response interceptors.
 *
 * If decryption fails, the request still succeeds (the server did its job, e.g. an OTP
 * was sent) but `data` is set to `null`, so callers never see ciphertext. Callers that
 * need the body treat `null` as "no usable data" and show their normal error/empty state.
 */
export const attachResponseDecryption = (instance: AxiosInstance): void => {
  instance.interceptors.response.use(
    async (response) => {
      if (isEncryptedEnvelope(response.data)) {
        try {
          response.data = await decryptEnvelope(response.data);
        } catch (err) {
          console.warn(`Could not decrypt response from ${response.config.url}:`, err);
          response.data = null;
        }
      }
      return response;
    },
    async (error) => {
      if (isEncryptedEnvelope(error?.response?.data)) {
        try {
          error.response.data = await decryptEnvelope(error.response.data);
        } catch {
          // Callers already fall back to a default message when `message` is missing
          error.response.data = {};
        }
      }
      return Promise.reject(error);
    }
  );
};
