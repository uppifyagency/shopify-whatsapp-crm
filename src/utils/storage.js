/**
 * ShopifyCRM - Storage Module (Piano 115%)
 * =========================================
 * Secure Chrome storage wrapper with AES-GCM encryption and schema migrations
 */

import { STORAGE_KEYS, DEFAULT_SETTINGS, API, APP_META } from './constants.js';
import { Crypto } from './crypto.js';

/**
 * Storage utility for Chrome extension
 */
export const Storage = {
    _masterKey: null,

    /**
     * Get values from storage
     * @param {string|string[]} keys - Key(s) to retrieve
     * @returns {Promise<Object>}
     */
    async get(keys) {
        try {
            return await chrome.storage.local.get(keys);
        } catch (error) {
            console.error('[Storage] Get error:', error);
            return {};
        }
    },

    /**
     * Set values in storage
     * @param {Object} data - Key-value pairs to store
     * @returns {Promise<boolean>}
     */
    async set(data) {
        try {
            await chrome.storage.local.set(data);
            return true;
        } catch (error) {
            console.error('[Storage] Set error:', error);
            return false;
        }
    },

    /**
     * Remove values from storage
     * @param {string|string[]} keys - Key(s) to remove
     * @returns {Promise<boolean>}
     */
    async remove(keys) {
        try {
            await chrome.storage.local.remove(keys);
            return true;
        } catch (error) {
            console.error('[Storage] Remove error:', error);
            return false;
        }
    },

    // ============ SECURITY ============

    /**
     * Get or initialize the encryption key
     * @private
     */
    async _getEncryptionKey() {
        if (this._masterKey) return this._masterKey;

        const meta = await this.get(STORAGE_KEYS.META);
        let keyBase64 = meta[STORAGE_KEYS.META]?.masterKey;

        if (!keyBase64) {
            console.log('[Storage] 🔑 Generating new Master Key...');
            const newKey = await Crypto.generateMasterKey();
            keyBase64 = await Crypto.exportKey(newKey);

            const currentMeta = meta[STORAGE_KEYS.META] || {};
            await this.set({
                [STORAGE_KEYS.META]: {
                    ...currentMeta,
                    masterKey: keyBase64,
                    keyGeneratedAt: Date.now()
                }
            });
            this._masterKey = newKey;
        } else {
            this._masterKey = await Crypto.importKey(keyBase64);
        }

        return this._masterKey;
    },

    // ============ CREDENTIALS (ENCRYPTED) ============

    /**
     * Get Shopify credentials (decrypted)
     * @returns {Promise<{store: string, token: string} | null>}
     */
    async getCredentials() {
        const result = await this.get(STORAGE_KEYS.CREDENTIALS);
        const creds = result[STORAGE_KEYS.CREDENTIALS];

        if (!creds) return null;

        const decrypted = { ...creds };

        // Decrypt token if exists
        if (typeof creds.token === 'string' && creds.token.startsWith('{')) {
            try {
                const key = await this._getEncryptionKey();
                decrypted.token = await Crypto.decrypt(creds.token, key);
            } catch (error) {
                console.error('[Storage] Token decryption failed:', error);
                decrypted.token = null;
            }
        }

        // Decrypt clientSecret if exists
        if (typeof creds.clientSecret === 'string' && creds.clientSecret.startsWith('{')) {
            try {
                const key = await this._getEncryptionKey();
                decrypted.clientSecret = await Crypto.decrypt(creds.clientSecret, key);
            } catch (error) {
                console.error('[Storage] Client Secret decryption failed:', error);
                decrypted.clientSecret = null;
            }
        }

        return decrypted;
    },

    /**
     * Save Shopify credentials (encrypted)
     * @param {string} store - Shopify store domain
     * @param {string} token - Admin API access token
     * @returns {Promise<boolean>}
     */
    async setCredentials(store, token, clientId = null, clientSecret = null) {
        if (!store) return false;

        const normalizedStore = store.replace(/^https?:\/\//, '').replace(/\/$/, '');

        try {
            const key = await this._getEncryptionKey();
            const dataToSave = {
                store: normalizedStore,
                savedAt: Date.now(),
                encrypted: true
            };

            if (token) {
                dataToSave.token = await Crypto.encrypt(token, key);
            }

            if (clientId) {
                dataToSave.clientId = clientId;
            }

            if (clientSecret) {
                dataToSave.clientSecret = await Crypto.encrypt(clientSecret, key);
            }

            return await this.set({
                [STORAGE_KEYS.CREDENTIALS]: dataToSave
            });
        } catch (error) {
            console.error('[Storage] Encryption failed:', error);
            return false;
        }
    },

    /**
     * Check if credentials are configured
     */
    async hasCredentials() {
        const creds = await this.getCredentials();
        return !!(creds?.store && (creds?.token || (creds?.clientId && creds?.clientSecret)));
    },

    // ============ SETTINGS ============

    async getSettings() {
        const result = await this.get(STORAGE_KEYS.SETTINGS);
        return {
            ...DEFAULT_SETTINGS,
            ...(result[STORAGE_KEYS.SETTINGS] || {})
        };
    },

    async setSettings(settings) {
        const current = await this.getSettings();
        return this.set({
            [STORAGE_KEYS.SETTINGS]: { ...current, ...settings }
        });
    },

    // ============ CACHE ============

    async getCache(phone) {
        const result = await this.get(STORAGE_KEYS.CACHE);
        const cache = result[STORAGE_KEYS.CACHE] || {};
        const entry = cache[phone];

        if (!entry) return null;

        if (Date.now() > entry.expires) {
            delete cache[phone];
            await this.set({ [STORAGE_KEYS.CACHE]: cache });
            return null;
        }

        return entry.data;
    },

    async setCache(phone, data, ttl = API.CACHE_TTL) {
        const result = await this.get(STORAGE_KEYS.CACHE);
        const cache = result[STORAGE_KEYS.CACHE] || {};

        cache[phone] = {
            data,
            expires: Date.now() + ttl,
            cachedAt: Date.now()
        };

        return this.set({ [STORAGE_KEYS.CACHE]: cache });
    },

    async clearCache() {
        return this.set({ [STORAGE_KEYS.CACHE]: {} });
    },

    // ============ INITIALIZATION & MIGRATION ============

    /**
     * Initialize storage and perform migrations
     */
    async initialize() {
        const result = await this.get(STORAGE_KEYS.META);
        const meta = result[STORAGE_KEYS.META] || {};
        const currentVersion = meta.schemaVersion || 0;

        console.log(`[Storage] 📦 Current Schema Version: ${currentVersion} -> Targeted: ${APP_META.SCHEMA_VERSION}`);

        if (currentVersion < APP_META.SCHEMA_VERSION) {
            await this.migrate(currentVersion);
        }

        // Ensure encryption key exists
        await this._getEncryptionKey();

        return true;
    },

    /**
     * Perform schema migrations
     * @param {number} fromVersion 
     */
    async migrate(fromVersion) {
        console.log(`[Storage] 🚀 Migrating from version ${fromVersion}...`);

        // Migration V2 -> V3: Encrypt existing tokens
        if (fromVersion < 3) {
            const result = await this.get(STORAGE_KEYS.CREDENTIALS);
            const creds = result[STORAGE_KEYS.CREDENTIALS];

            if (creds && creds.token && !creds.encrypted && !creds.token.startsWith('{')) {
                console.log('[Storage] 🔐 Migrating credentials to encrypted format...');
                await this.setCredentials(creds.store, creds.token);
            }
        }

        // Update meta
        const metaResult = await this.get(STORAGE_KEYS.META);
        const meta = metaResult[STORAGE_KEYS.META] || {};

        await this.set({
            [STORAGE_KEYS.META]: {
                ...meta,
                schemaVersion: APP_META.SCHEMA_VERSION,
                updatedAt: Date.now(),
                version: APP_META.VERSION
            }
        });

        console.log(`[Storage] ✅ Migration to version ${APP_META.SCHEMA_VERSION} complete.`);
    }
};
