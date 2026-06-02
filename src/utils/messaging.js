/**
 * ShopifyCRM - Messaging Module
 * ==============================
 * Chrome message passing wrapper
 */

/**
 * Create a standardized message object
 * @param {string} type - Message type from MSG constants
 * @param {Object} payload - Message data
 * @returns {Object}
 */
export function createMessage(type, payload = {}) {
    return {
        type,
        payload,
        timestamp: Date.now()
    };
}

/**
 * Messaging utility for Chrome extension
 */
export const Messaging = {
    /**
     * Send message to service worker (background)
     * @param {string} type - Message type
     * @param {Object} payload - Message payload
     * @returns {Promise<Object>} Response from background
     */
    async send(type, payload = {}) {
        try {
            const message = createMessage(type, payload);
            const response = await chrome.runtime.sendMessage(message);

            if (response?.error) {
                throw new Error(response.error);
            }

            return response;
        } catch (error) {
            console.error('[Messaging] Send error:', error);
            throw error;
        }
    },

    /**
     * Listen for messages
     * @param {Function} handler - Message handler function(message, sender, sendResponse)
     */
    listen(handler) {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            try {
                // Handle async responses
                const result = handler(message, sender, sendResponse);

                // If handler returns a promise, handle it
                if (result instanceof Promise) {
                    result.then(sendResponse).catch(err => {
                        sendResponse({ error: err.message });
                    });
                    return true; // Keep channel open for async response
                }

                return result;
            } catch (error) {
                console.error('[Messaging] Handler error:', error);
                sendResponse({ error: 'Errore interno nel processamento del messaggio' });
                return false;
            }
        });
    },

    /**
     * Send message to content script in specific tab
     * @param {number} tabId - Target tab ID
     * @param {string} type - Message type
     * @param {Object} payload - Message payload
     * @returns {Promise<Object>} Response from content script
     */
    async sendToTab(tabId, type, payload = {}) {
        try {
            const message = createMessage(type, payload);
            const response = await chrome.tabs.sendMessage(tabId, message);
            return response;
        } catch (error) {
            console.error('[Messaging] SendToTab error:', error);
            throw error;
        }
    },

    /**
     * Send message to all WhatsApp tabs
     * @param {string} type - Message type
     * @param {Object} payload - Message payload
     */
    async broadcastToWhatsApp(type, payload = {}) {
        try {
            const tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
            const message = createMessage(type, payload);

            for (const tab of tabs) {
                try {
                    await chrome.tabs.sendMessage(tab.id, message);
                } catch (e) {
                    // Tab might not have content script loaded
                    console.warn('[Messaging] Could not send to tab:', tab.id);
                }
            }
        } catch (error) {
            console.error('[Messaging] Broadcast error:', error);
        }
    }
};
