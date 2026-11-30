type CacheEntry<T = unknown> = {
  value: T
  expiresAt: number
  createdAt: number
}

const MAX_CACHE_ENTRIES = 500
const DEFAULT_TTL_MS = 15_000

const globalForCache = globalThis as unknown as {
  __swaplyCacheStore?: Map<string, CacheEntry>
  __swaplyCacheHits?: number
  __swaplyCacheMisses?: number
}

const store =
  globalForCache.__swaplyCacheStore || (globalForCache.__swaplyCacheStore = new Map<string, CacheEntry>())

function recordHit() {
  globalForCache.__swaplyCacheHits = (globalForCache.__swaplyCacheHits || 0) + 1
}

function recordMiss() {
  globalForCache.__swaplyCacheMisses = (globalForCache.__swaplyCacheMisses || 0) + 1
}

function pruneExpired() {
  const now = Date.now()
  for (const [key, entry] of store.entries()) {
    if (entry.expiresAt <= now) {
      store.delete(key)
    }
  }
  if (store.size > MAX_CACHE_ENTRIES) {
    const excess = store.size - MAX_CACHE_ENTRIES
    let removed = 0
    for (const key of store.keys()) {
      store.delete(key)
      removed += 1
      if (removed >= excess) break
    }
  }
}

export function getCache<T>(key: string): T | null {
  const entry = store.get(key)
  if (!entry) {
    recordMiss()
    return null
  }
  if (entry.expiresAt <= Date.now()) {
    store.delete(key)
    recordMiss()
    return null
  }
  recordHit()
  return entry.value as T
}

export function setCache<T>(key: string, value: T, ttlMs: number = DEFAULT_TTL_MS): void {
  if (store.size >= MAX_CACHE_ENTRIES) {
    pruneExpired()
  }
  const now = Date.now()
  store.set(key, {
    value,
    createdAt: now,
    expiresAt: now + Math.max(500, ttlMs),
  })
}

export function getOrSetCache<T>(key: string, ttlMs: number, loader: () => T): T {
  const hit = getCache<T>(key)
  if (hit !== null) {
    return hit
  }
  const value = loader()
  setCache(key, value, ttlMs)
  return value
}

export function invalidateCachePrefix(prefix: string): number {
  let cleared = 0
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key)
      cleared += 1
    }
  }
  return cleared
}

export function clearAllCache(): number {
  const count = store.size
  store.clear()
  return count
}

export function getCacheStats() {
  pruneExpired()
  const hits = globalForCache.__swaplyCacheHits || 0
  const misses = globalForCache.__swaplyCacheMisses || 0
  const total = hits + misses
  return {
    entries: store.size,
    hits,
    misses,
    hitRate: total > 0 ? Math.round((hits / total) * 100) : 0,
  }
}
