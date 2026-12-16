import { openDB, type IDBPDatabase } from 'idb';

/** Stocare locală IndexedDB: starea aplicației, fotografii (media) și cache pentru date externe. */
let dbp: Promise<IDBPDatabase> | null = null;
function db() {
  if (!dbp) {
    dbp = openDB('pos-daily', 1, {
      upgrade(d) {
        d.createObjectStore('kv');
        d.createObjectStore('media');
        d.createObjectStore('cache');
      },
    });
  }
  return dbp;
}

export const kv = {
  get: async <T>(key: string) => (await db()).get('kv', key) as Promise<T | undefined>,
  set: async (key: string, val: unknown) => (await db()).put('kv', val, key),
  del: async (key: string) => (await db()).delete('kv', key),
};

export const media = {
  get: async (id: string) => (await db()).get('media', id) as Promise<string | undefined>,
  set: async (id: string, dataUrl: string) => (await db()).put('media', dataUrl, id),
  del: async (id: string) => (await db()).delete('media', id),
  all: async () => {
    const d = await db();
    const keys = (await d.getAllKeys('media')) as string[];
    const vals = (await d.getAll('media')) as string[];
    return keys.map((k, i) => ({ id: k, data: vals[i] }));
  },
};

export const cache = {
  async get<T>(key: string, maxAgeMs: number): Promise<{ data: T; at: number; stale: boolean } | undefined> {
    const v = (await (await db()).get('cache', key)) as { data: T; at: number } | undefined;
    if (!v) return undefined;
    return { ...v, stale: Date.now() - v.at > maxAgeMs };
  },
  set: async (key: string, data: unknown) => (await db()).put('cache', { data, at: Date.now() }, key),
};

/** Comprimă o imagine (max 1600px, JPEG) și o salvează local. Returnează id-ul media. */
export async function saveImage(file: File | Blob, max = 1600): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', 0.82);
    const id = uid();
    await media.set(id, data);
    return id;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function uid() {
  return (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`).replace(/-/g, '').slice(0, 16);
}
