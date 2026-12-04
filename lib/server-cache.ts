/**
 * Lightweight in-memory TTL cache for server-side API routes.
 * Reduces repetitive Firestore document reads on the Spark free tier.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const store = new Map<string, CacheEntry<unknown>>();

export function getServerCache<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setServerCache<T>(key: string, value: T, ttlMs: number): void {
  store.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

export function deleteServerCache(key: string): void {
  store.delete(key);
}

export function invalidateServerCachePrefix(prefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}

/**
 * Detects Firestore quota exhaustion (RESOURCE_EXHAUSTED / gRPC code 8)
 * and returns a clean, production-safe message without raw internal errors.
 */
export function isFirestoreQuotaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: unknown; message?: unknown };
  if (err.code === 8 || err.code === "resource-exhausted") return true;
  const msg = typeof err.message === "string" ? err.message : "";
  return (
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.toLowerCase().includes("quota exceeded")
  );
}

export function getSafeApiError(
  error: unknown,
  fallbackMessage: string
): { status: number; message: string } {
  if (isFirestoreQuotaError(error)) {
    return {
      status: 503,
      message:
        "The server is temporarily busy. Please wait a moment and try again.",
    };
  }
  if (
    error &&
    typeof error === "object" &&
    ((error as any).name === "NoActiveYearError" || (error as any).status === 400)
  ) {
    const msg = typeof (error as any).message === "string" ? (error as any).message : fallbackMessage;
    return { status: 400, message: msg || fallbackMessage };
  }
  if (process.env.NODE_ENV === "production") {
    return { status: 500, message: fallbackMessage };
  }
  const msg =
    error && typeof error === "object" && "message" in error && typeof (error as any).message === "string"
      ? (error as any).message
      : fallbackMessage;
  return { status: 500, message: msg || fallbackMessage };
}
