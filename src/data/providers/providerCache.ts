import type { ProviderResult } from "../../lib/types";

type CacheEntry<T> = {
  expiresAt: number;
  promise?: Promise<ProviderResult<T>>;
  result?: ProviderResult<T>;
};

const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;

export function createProviderCache<T>(ttlMs = DEFAULT_CACHE_TTL_MS) {
  const cache = new Map<string, CacheEntry<T>>();

  return async function getCachedProviderResult(key: string, load: () => Promise<ProviderResult<T>>): Promise<ProviderResult<T>> {
    const now = Date.now();
    const cached = cache.get(key);

    if (cached?.result && cached.expiresAt > now) {
      return cached.result;
    }

    if (cached?.promise && cached.expiresAt > now) {
      return cached.promise;
    }

    const promise = load().then((result) => {
      cache.set(key, {
        expiresAt: Date.now() + ttlMs,
        result
      });
      return result;
    });

    cache.set(key, {
      expiresAt: now + ttlMs,
      promise
    });

    return promise;
  };
}
