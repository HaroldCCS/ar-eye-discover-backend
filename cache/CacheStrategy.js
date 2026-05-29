/**
 * CacheStrategy — abstract interface for cache implementations.
 *
 * Swap the concrete implementation at startup by passing a different class
 * to the factory in server.js. Example implementations:
 *   - InMemoryCache  (default, zero deps)
 *   - RedisCache     (production, requires ioredis)
 *   - DynamoDBCache  (serverless, requires @aws-sdk/client-dynamodb)
 */
class CacheStrategy {
  /**
   * @param {string} key
   * @returns {Promise<any | null>} stored value, or null if miss / expired
   */
  async get(key) {
    throw new Error("CacheStrategy.get() must be implemented");
  }

  /**
   * @param {string} key
   * @param {any}    value
   * @param {number} [ttlSeconds=3600]
   * @returns {Promise<void>}
   */
  async set(key, value, ttlSeconds = 3600) {
    throw new Error("CacheStrategy.set() must be implemented");
  }

  /**
   * @param {string} key
   * @returns {Promise<boolean>}
   */
  async has(key) {
    throw new Error("CacheStrategy.has() must be implemented");
  }

  /**
   * @param {string} key
   * @returns {Promise<void>}
   */
  async delete(key) {
    throw new Error("CacheStrategy.delete() must be implemented");
  }

  /** @returns {Promise<void>} */
  async clear() {
    throw new Error("CacheStrategy.clear() must be implemented");
  }
}

module.exports = CacheStrategy;
