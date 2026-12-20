// ScriptFlow Application Cache — 3-Layer Caching System
// Layer 2: In-Memory LRU Cache with TTL

interface CacheEntry<T> {
  value: T;
  expires: number;
  size: number;
}

class LRUCache<T> {
  private cache = new Map<string, CacheEntry<T>>();
  private maxSize: number;
  private defaultTtlMs: number;

  constructor(maxSize: number = 500, defaultTtlMs: number = 60_000) {
    this.maxSize = maxSize;
    this.defaultTtlMs = defaultTtlMs;
  }

  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expires) {
      this.cache.delete(key);
      return null;
    }
    // LRU: re-insert to move to end (most recently used)
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttlMs?: number): void {
    // Remove if exists (for LRU reordering)
    this.cache.delete(key);

    // Evict oldest if at capacity
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }

    this.cache.set(key, {
      value,
      expires: Date.now() + (ttlMs ?? this.defaultTtlMs),
      size: JSON.stringify(value).length,
    });
  }

  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  deleteByPrefix(prefix: string): number {
    let count = 0;
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
        count++;
      }
    }
    return count;
  }

  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }

  stats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
    };
  }
}

// --- Pre-configured caches per domain ---

// AI Config cache (7 queries per AI request → 1 cached lookup)
// Config rarely changes, cache for 5 minutes
export const aiConfigCache = new LRUCache<string>(50, 5 * 60_000);

// User session cache (hit on every authenticated request)
// Cache for 2 minutes — balances freshness with DB load
export const userCache = new LRUCache<any>(200, 2 * 60_000);

// Script content cache (hit on every editor load + AI request)
// Cache for 1 minute — scripts change often during editing
export const scriptCache = new LRUCache<any>(200, 60_000);

// Scripts list cache (hit on dashboard load)
export const scriptsListCache = new LRUCache<any>(100, 2 * 60_000);

// Subscription/plan cache (hit on every feature gate check)
// Cache for 3 minutes — subscription status changes infrequently
export const subscriptionCache = new LRUCache<any>(200, 3 * 60_000);

// General-purpose app cache for ad-hoc cached queries
export const appCache = new LRUCache<any>(300, 60_000);

// Character cache (hit on scene generation + character lists)
// Cache for 2 minutes
export const characterCache = new LRUCache<any>(100, 2 * 60_000);

// Collaborator cache (hit on permission checks)
// Cache for 1 minute
export const collaboratorCache = new LRUCache<any>(100, 60_000);

// --- Cache TTL Constants ---
export const CacheTTL = {
  AI_CONFIG: 5 * 60_000,
  USER: 2 * 60_000,
  SCRIPT: 60_000,
  SCRIPTS_LIST: 2 * 60_000,
  SUBSCRIPTION: 3 * 60_000,
  CHARACTER: 2 * 60_000,
  COLLABORATOR: 60_000,
  CDN_SHORT: 10,       // 10 seconds
  CDN_MEDIUM: 60,      // 1 minute
  CDN_LONG: 300,        // 5 minutes
  CDN_STATIC: 86400,   // 24 hours
} as const;

// --- Cached query helper (Layer 3) ---
import { db } from './db';

export function cachedQuery<T = any>(
  cache: LRUCache<any>,
  key: string,
  query: string,
  params: any[] = [],
  ttlMs?: number
): T | null {
  const cached = cache.get(key);
  if (cached !== null) return cached as T;

  try {
    const stmt = db.query(query);
    const result = params.length > 0 ? stmt.get(...params) : stmt.get();
    cache.set(key, result, ttlMs);
    return result as T;
  } catch {
    return null;
  }
}

export function cachedQueryAll<T = any>(
  cache: LRUCache<any>,
  key: string,
  query: string,
  params: any[] = [],
  ttlMs?: number
): T[] {
  const cached = cache.get(key);
  if (cached !== null) return cached as T[];

  try {
    const stmt = db.query(query);
    const result = params.length > 0 ? stmt.all(...params) : stmt.all();
    cache.set(key, result, ttlMs);
    return result as T[];
  } catch {
    return [];
  }
}

// --- CDN Cache Headers Helper (Layer 1) ---
export function cacheHeaders(maxAge: number, staleWhileRevalidate: number = 0) {
  return {
    'Cache-Control': `public, max-age=${maxAge}${staleWhileRevalidate ? `, stale-while-revalidate=${staleWhileRevalidate}` : ''}`,
  };
}

// --- Cache invalidation helpers ---

export function invalidateScript(scriptId: string) {
  scriptCache.delete(`script:${scriptId}`);
  scriptCache.delete(`script:content:${scriptId}`);
  characterCache.deleteByPrefix(`chars:${scriptId}`);
  collaboratorCache.deleteByPrefix(`collab:${scriptId}`);
}

export function invalidateUser(userId: string) {
  userCache.delete(`user:${userId}`);
  userCache.delete(`user:profile:${userId}`);
  subscriptionCache.delete(`sub:${userId}`);
}

export function invalidateAiConfig() {
  aiConfigCache.clear();
}

export function invalidateAll() {
  aiConfigCache.clear();
  userCache.clear();
  scriptCache.clear();
  subscriptionCache.clear();
  characterCache.clear();
  collaboratorCache.clear();
}

// Export the class for custom caches if needed
export { LRUCache };
