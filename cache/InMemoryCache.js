const CacheStrategy = require("./CacheStrategy");

/**
 * InMemoryCache — CacheStrategy backed by a plain JS Map.
 * Fast, zero dependencies, no persistence between restarts.
 * Ideal for development and single-instance deployments.
 *
 * To swap to Redis: replace with RedisCache(ioredis client) everywhere
 * the cache is instantiated in server.js.
 */
class InMemoryCache extends CacheStrategy {
  constructor() {
    super();
    /** @type {Map<string, { value: any, expiresAt: number }>} */
    this._store = new Map();
  }

  async get(key) {
    const entry = this._store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this._store.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key, value, ttlSeconds = 3600) {
    this._store.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000
    });
  }

  async has(key) {
    return (await this.get(key)) !== null;
  }

  async delete(key) {
    this._store.delete(key);
  }

  async clear() {
    this._store.clear();
  }

  /** @returns {number} number of live (non-expired) entries */
  size() {
    let count = 0;
    const now = Date.now();
    for (const entry of this._store.values()) {
      if (now <= entry.expiresAt) count++;
    }
    return count;
  }
}

module.exports = InMemoryCache;
