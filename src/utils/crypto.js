/**
 * ShopifyCRM - Crypto Module (NSA TAO Standard)
 * ============================================
 * Secure data encryption/decryption using Web Crypto API (AES-GCM)
 */

import { SECURITY } from './constants.js';

/**
 * Handles cryptographic operations for the extension
 */
export const Crypto = {
    /**
     * Generate a new random master key for the extension
     * @returns {Promise<CryptoKey>}
     */
    async generateMasterKey() {
        return await self.crypto.subtle.generateKey(
            {
                name: SECURITY.ENCRYPTION_ALGO,
                length: SECURITY.KEY_LENGTH,
            },
            true,
            ['encrypt', 'decrypt']
        );
    },

    /**
     * Export a key to a storable format (Raw)
     * @param {CryptoKey} key 
     * @returns {Promise<string>} Base64 encoded key
     */
    async exportKey(key) {
        const exported = await self.crypto.subtle.exportKey('raw', key);
        return btoa(String.fromCharCode(...new Uint8Array(exported)));
    },

    /**
     * Import a key from a storable format (Raw)
     * @param {string} base64Key 
     * @returns {Promise<CryptoKey>}
     */
    async importKey(base64Key) {
        const rawKey = new Uint8Array(atob(base64Key).split('').map(c => c.charCodeAt(0)));
        return await self.crypto.subtle.importKey(
            'raw',
            rawKey,
            SECURITY.ENCRYPTION_ALGO,
            true,
            ['encrypt', 'decrypt']
        );
    },

    /**
     * Encrypt data using AES-GCM
     * @param {string} plaintext 
     * @param {CryptoKey} key 
     * @returns {Promise<string>} Encrypted data as JSON {iv, ciphertext}
     */
    async encrypt(plaintext, key) {
        const iv = self.crypto.getRandomValues(new Uint8Array(SECURITY.IV_LENGTH));
        const encoded = new TextEncoder().encode(plaintext);

        const ciphertext = await self.crypto.subtle.encrypt(
            {
                name: SECURITY.ENCRYPTION_ALGO,
                iv: iv
            },
            key,
            encoded
        );

        return JSON.stringify({
            iv: Array.from(iv),
            ciphertext: Array.from(new Uint8Array(ciphertext))
        });
    },

    /**
     * Decrypt data using AES-GCM
     * @param {string} encryptedJson 
     * @param {CryptoKey} key 
     * @returns {Promise<string>} Plaintext
     */
    async decrypt(encryptedJson, key) {
        const { iv, ciphertext } = JSON.parse(encryptedJson);
        const decoded = await self.crypto.subtle.decrypt(
            {
                name: SECURITY.ENCRYPTION_ALGO,
                iv: new Uint8Array(iv)
            },
            key,
            new Uint8Array(ciphertext)
        );

        return new TextDecoder().decode(decoded);
    }
};
