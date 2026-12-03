"use client";

interface ClientCacheEntry<T> {
  data: T;
  expiresAt: number;
}

const clientCache = new Map<string, ClientCacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

export const CLIENT_CACHE_TTL_MS = 60 * 1000; // 60 seconds

export function getClientCache<T>(key: string): T | null {
  const entry = clientCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    clientCache.delete(key);
    return null;
  }
  return entry.data as T;
}

export function setClientCache<T>(key: string, data: T, ttlMs: number = CLIENT_CACHE_TTL_MS): void {
  clientCache.set(key, {
    data,
    expiresAt: Date.now() + ttlMs,
  });
}

export function invalidateClientCache(prefix?: string): void {
  if (!prefix) {
    clientCache.clear();
    return;
  }
  for (const key of clientCache.keys()) {
    if (key.startsWith(prefix)) {
      clientCache.delete(key);
    }
  }
}

/**
 * Fetches JSON from `url` and caches successful responses in memory for `ttlMs` (default 60s)
 * across client-side navigations in the same session.
 */
export async function cachedFetchJson<T = any>(
  url: string,
  options?: { forceRefresh?: boolean; ttlMs?: number }
): Promise<{ ok: boolean; status: number; data: T }> {
  const ttlMs = options?.ttlMs ?? CLIENT_CACHE_TTL_MS;

  if (!options?.forceRefresh) {
    const cached = getClientCache<T>(url);
    if (cached !== null) {
      return { ok: true, status: 200, data: cached };
    }
    const existingInflight = inflightRequests.get(url);
    if (existingInflight) {
      return existingInflight as Promise<{ ok: boolean; status: number; data: T }>;
    }
  }

  const reqPromise = (async () => {
    const res = await fetch(url);
    const data = (await res.json()) as T;
    if (res.ok) {
      setClientCache(url, data, ttlMs);
    }
    return { ok: res.ok, status: res.status, data };
  })();

  inflightRequests.set(url, reqPromise);
  try {
    return await reqPromise;
  } finally {
    inflightRequests.delete(url);
  }
}
