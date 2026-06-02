/**
 * ShopifyCRMDash - Cache Manager
 * ===============================
 * Smart caching layer to minimize API calls and improve performance
 */

/**
 * Cache configuration with TTL (Time To Live) in milliseconds
 */
const CACHE_CONFIG = {
    CUSTOMER_INTELLIGENCE: {
        key: 'intelligence',
        ttl: 60 * 60 * 1000 // 1 hour
    },
    GLOBAL_STATS: {
        key: 'globalStats',
        ttl: 60 * 60 * 1000 // 1 hour
    },
    CHART_DATA: {
        key: 'chartData',
        ttl: 6 * 60 * 60 * 1000 // 6 hours
    },
    CUSTOMER_DATA: {
        key: 'customerData',
        ttl: 30 * 60 * 1000 // 30 minutes
    }
};

/**
 * Cache entry structure
 * @typedef {Object} CacheEntry
 * @property {*} data - Cached data
 * @property {number} timestamp - Cache creation timestamp
 * @property {number} expiresAt - Expiration timestamp
 */

/**
 * Get cached data if still valid
 * @param {string} cacheKey - Cache key (e.g., 'intelligence_12345')
 * @param {number} ttl - Time to live in milliseconds
 * @returns {Promise<*|null>} Cached data or null if expired/missing
 */
export async function getCachedData(cacheKey, ttl) {
    try {
        const result = await chrome.storage.local.get(cacheKey);

        if (!result[cacheKey]) {
            console.log(`[Cache] MISS: ${cacheKey}`);
            return null;
        }

        const entry = result[cacheKey];
        const now = Date.now();

        // Check if cache is still valid
        if (entry.expiresAt && now < entry.expiresAt) {
            const age = Math.round((now - entry.timestamp) / 1000);
            console.log(`[Cache] HIT: ${cacheKey} (age: ${age}s)`);
            return entry.data;
        }

        // Cache expired
        console.log(`[Cache] EXPIRED: ${cacheKey}`);
        await chrome.storage.local.remove(cacheKey);
        return null;

    } catch (error) {
        console.error(`[Cache] Error reading ${cacheKey}:`, error);
        return null;
    }
}

/**
 * Set cached data with TTL
 * @param {string} cacheKey - Cache key
 * @param {*} data - Data to cache
 * @param {number} ttl - Time to live in milliseconds
 * @returns {Promise<void>}
 */
export async function setCachedData(cacheKey, data, ttl) {
    try {
        const now = Date.now();
        const entry = {
            data,
            timestamp: now,
            expiresAt: now + ttl
        };

        await chrome.storage.local.set({ [cacheKey]: entry });
        console.log(`[Cache] SET: ${cacheKey} (TTL: ${Math.round(ttl / 1000)}s)`);

    } catch (error) {
        console.error(`[Cache] Error writing ${cacheKey}:`, error);
    }
}

/**
 * Invalidate specific cache entry
 * @param {string} cacheKey - Cache key to invalidate
 * @returns {Promise<void>}
 */
export async function invalidateCache(cacheKey) {
    try {
        await chrome.storage.local.remove(cacheKey);
        console.log(`[Cache] INVALIDATED: ${cacheKey}`);
    } catch (error) {
        console.error(`[Cache] Error invalidating ${cacheKey}:`, error);
    }
}

/**
 * Invalidate all cache entries matching a pattern
 * @param {string} pattern - Pattern to match (e.g., 'intelligence_')
 * @returns {Promise<void>}
 */
export async function invalidateCachePattern(pattern) {
    try {
        const allItems = await chrome.storage.local.get(null);
        const keysToRemove = Object.keys(allItems).filter(key => key.includes(pattern));

        if (keysToRemove.length > 0) {
            await chrome.storage.local.remove(keysToRemove);
            console.log(`[Cache] INVALIDATED pattern '${pattern}': ${keysToRemove.length} entries`);
        }
    } catch (error) {
        console.error(`[Cache] Error invalidating pattern ${pattern}:`, error);
    }
}

/**
 * Clear all expired cache entries
 * @returns {Promise<number>} Number of entries cleared
 */
export async function clearExpiredCache() {
    try {
        const allItems = await chrome.storage.local.get(null);
        const now = Date.now();
        let cleared = 0;

        const expiredKeys = Object.keys(allItems).filter(key => {
            const item = allItems[key];
            // Check if it's a cache entry with expiration
            if (item && typeof item === 'object' && item.expiresAt) {
                return now >= item.expiresAt;
            }
            return false;
        });

        if (expiredKeys.length > 0) {
            await chrome.storage.local.remove(expiredKeys);
            cleared = expiredKeys.length;
            console.log(`[Cache] Cleared ${cleared} expired entries`);
        }

        return cleared;

    } catch (error) {
        console.error('[Cache] Error clearing expired cache:', error);
        return 0;
    }
}

/**
 * Get cache statistics
 * @returns {Promise<Object>} Cache statistics
 */
export async function getCacheStats() {
    try {
        const allItems = await chrome.storage.local.get(null);
        const now = Date.now();

        let totalEntries = 0;
        let validEntries = 0;
        let expiredEntries = 0;
        let totalSize = 0;

        Object.keys(allItems).forEach(key => {
            const item = allItems[key];
            if (item && typeof item === 'object' && item.expiresAt) {
                totalEntries++;
                totalSize += JSON.stringify(item).length;

                if (now < item.expiresAt) {
                    validEntries++;
                } else {
                    expiredEntries++;
                }
            }
        });

        return {
            totalEntries,
            validEntries,
            expiredEntries,
            totalSizeBytes: totalSize,
            totalSizeKB: Math.round(totalSize / 1024)
        };

    } catch (error) {
        console.error('[Cache] Error getting stats:', error);
        return {
            totalEntries: 0,
            validEntries: 0,
            expiredEntries: 0,
            totalSizeBytes: 0,
            totalSizeKB: 0
        };
    }
}

/**
 * Cached wrapper for customer intelligence
 * @param {string} customerId - Customer ID
 * @param {Function} fetchFunction - Function to fetch data if cache miss
 * @returns {Promise<*>} Intelligence data
 */
export async function getCachedIntelligence(customerId, fetchFunction) {
    const cacheKey = `${CACHE_CONFIG.CUSTOMER_INTELLIGENCE.key}_${customerId}`;

    // Try cache first
    const cached = await getCachedData(cacheKey, CACHE_CONFIG.CUSTOMER_INTELLIGENCE.ttl);
    if (cached) {
        return cached;
    }

    // Cache miss - fetch fresh data
    const data = await fetchFunction();

    // Store in cache
    await setCachedData(cacheKey, data, CACHE_CONFIG.CUSTOMER_INTELLIGENCE.ttl);

    return data;
}

/**
 * Cached wrapper for global statistics
 * @param {Function} fetchFunction - Function to fetch data if cache miss
 * @returns {Promise<*>} Global stats data
 */
export async function getCachedGlobalStats(fetchFunction) {
    const cacheKey = CACHE_CONFIG.GLOBAL_STATS.key;

    // Try cache first
    const cached = await getCachedData(cacheKey, CACHE_CONFIG.GLOBAL_STATS.ttl);
    if (cached) {
        return cached;
    }

    // Cache miss - fetch fresh data
    const data = await fetchFunction();

    // Store in cache
    await setCachedData(cacheKey, data, CACHE_CONFIG.GLOBAL_STATS.ttl);

    return data;
}

/**
 * Cached wrapper for customer data
 * @param {string} phone - Customer phone number
 * @param {Function} fetchFunction - Function to fetch data if cache miss
 * @returns {Promise<*>} Customer data
 */
export async function getCachedCustomerData(phone, fetchFunction) {
    const cacheKey = `${CACHE_CONFIG.CUSTOMER_DATA.key}_${phone}`;

    // Try cache first
    const cached = await getCachedData(cacheKey, CACHE_CONFIG.CUSTOMER_DATA.ttl);
    if (cached) {
        return cached;
    }

    // Cache miss - fetch fresh data
    const data = await fetchFunction();

    // Store in cache
    await setCachedData(cacheKey, data, CACHE_CONFIG.CUSTOMER_DATA.ttl);

    return data;
}

/**
 * Invalidate customer-related caches when data is mutated
 * @param {string} customerId - Customer ID
 * @returns {Promise<void>}
 */
export async function invalidateCustomerCaches(customerId) {
    await Promise.all([
        invalidateCache(`${CACHE_CONFIG.CUSTOMER_INTELLIGENCE.key}_${customerId}`),
        invalidateCachePattern(CACHE_CONFIG.CUSTOMER_DATA.key),
        invalidateCache(CACHE_CONFIG.GLOBAL_STATS.key) // Global stats might be affected
    ]);
}

/**
 * Background refresh for stale data
 * Fetches fresh data in background if cache is older than refresh threshold
 * @param {string} cacheKey - Cache key
 * @param {number} ttl - Cache TTL
 * @param {number} refreshThreshold - Age threshold to trigger background refresh (default: 50% of TTL)
 * @param {Function} fetchFunction - Function to fetch fresh data
 * @returns {Promise<void>}
 */
export async function backgroundRefresh(cacheKey, ttl, refreshThreshold, fetchFunction) {
    try {
        const result = await chrome.storage.local.get(cacheKey);

        if (!result[cacheKey]) {
            return; // No cache entry
        }

        const entry = result[cacheKey];
        const now = Date.now();
        const age = now - entry.timestamp;
        const threshold = refreshThreshold || (ttl * 0.5);

        // If data is older than threshold but not expired, refresh in background
        if (age > threshold && now < entry.expiresAt) {
            console.log(`[Cache] Background refresh triggered for ${cacheKey}`);

            // Fetch fresh data asynchronously (don't await)
            fetchFunction().then(freshData => {
                setCachedData(cacheKey, freshData, ttl);
            }).catch(error => {
                console.warn(`[Cache] Background refresh failed for ${cacheKey}:`, error);
            });
        }

    } catch (error) {
        console.error(`[Cache] Background refresh error for ${cacheKey}:`, error);
    }
}
