import type { VaultMeta } from './types';
import { media } from './db';

/**
 * P•OS Vault — criptare locală AES-256-GCM cu cheie derivată din parolă (PBKDF2-SHA256, 310 000 iterații).
 * Parola nu este stocată nicăieri. Fără parolă, conținutul nu poate fi recuperat.
 * Fișierele criptate se păstrează în IndexedDB (cheia „vault:<id>”) și NU se sincronizează în cloud.
 */
const enc = new TextEncoder(); const dec = new TextDecoder();
const b64 = (b: ArrayBuffer | Uint8Array) => { const u = b instanceof Uint8Array ? b : new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const CHECK = 'POS-VAULT-OK';

async function derive(pass: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function createVault(pass: string): Promise<{ meta: VaultMeta; key: CryptoKey }> {
  const salt = crypto.getRandomValues(new Uint8Array(16)); const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(pass, salt);
  const check = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(CHECK));
  return { meta: { salt: b64(salt), iv: b64(iv), check: b64(check) }, key };
}

export async function unlockVault(pass: string, meta: VaultMeta): Promise<CryptoKey> {
  const key = await derive(pass, unb64(meta.salt));
  try {
    const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(meta.iv) }, key, unb64(meta.check));
    if (dec.decode(out) !== CHECK) throw new Error();
  } catch { throw new Error('Parolă incorectă'); }
  return key;
}

export async function storeEncrypted(key: CryptoKey, id: string, file: Blob) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await file.arrayBuffer());
  await media.set(`vault:${id}`, JSON.stringify({ iv: b64(iv), ct: b64(ct) }));
}

export async function readEncrypted(key: CryptoKey, id: string, mime: string): Promise<Blob> {
  const raw = await media.get(`vault:${id}`); if (!raw) throw new Error('Fișier lipsă');
  const { iv, ct } = JSON.parse(raw);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(ct));
  return new Blob([pt], { type: mime });
}

export const deleteEncrypted = (id: string) => media.del(`vault:${id}`);

/** Cheia rămâne doar în memorie, pe durata sesiunii; se blochează automat după inactivitate. */
let sessionKey: CryptoKey | null = null; let lockTimer: number | undefined;
export const vaultSession = {
  get: () => sessionKey,
  set(k: CryptoKey | null) { sessionKey = k; window.clearTimeout(lockTimer); if (k) lockTimer = window.setTimeout(() => (sessionKey = null), 5 * 60 * 1000); },
};
