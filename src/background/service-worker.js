/**
 * ShopifyCRM - Service Worker (Piano 115%)
 * =========================================
 * Background orchestration for Shopify API calls and message handling
 */

import { MSG, APP_META } from '../utils/constants.js';
import { Storage } from '../utils/storage.js';
import { ShopifyAPI } from '../utils/shopify-api.js';
import { generateDiscountCode } from '../utils/helpers.js';
import { getCustomerIntelligence } from '../utils/intelligence.js';
import { Logger } from '../utils/logger.js';
import {
    getCachedIntelligence,
    getCachedGlobalStats,
    getCachedCustomerData,
    invalidateCustomerCaches,
    clearExpiredCache
} from '../utils/cache-manager.js';
import {
    saveDailySnapshot,
    getHistoricalStats
} from '../utils/historical-data.js';
import {
    getMockupCustomerByPhone,
    getMockupIntelligence,
    getMockupGlobalStats
} from '../utils/mockup-data.js';

Logger.info('SW', `🚀 Service Worker ${APP_META.VERSION} (Schema V${APP_META.SCHEMA_VERSION}) initializing...`);

// ============ INITIALIZATION ============

async function initExtension() {
    const timer = Logger.time('SW', 'Extension Initialization');
    try {
        await Storage.initialize();
        Logger.info('SW', '🛡️ Data & Security Layer ready');

        // Setup daily snapshot alarm
        await setupDailySnapshotAlarm();

        // Try to save initial snapshot if we have credentials
        await tryInitialSnapshot();

        timer.end();
    } catch (error) {
        Logger.critical('SW', 'Critical Initialization Failure', error);
    }
}

/**
 * Setup chrome.alarms for daily data collection
 */
async function setupDailySnapshotAlarm() {
    try {
        // Clear existing alarm
        await chrome.alarms.clear('daily_snapshot');

        // Create alarm for daily snapshot at midnight
        chrome.alarms.create('daily_snapshot', {
            periodInMinutes: 60 * 24, // Every 24 hours
            delayInMinutes: 60 // First run in 1 hour
        });

        Logger.info('SW', '⏰ Daily snapshot alarm configured');
    } catch (error) {
        Logger.error('SW', 'Failed to setup alarm', error);
    }
}

/**
 * Try to take initial snapshot on startup
 */
async function tryInitialSnapshot() {
    try {
        const hasCredentials = await Storage.hasCredentials();
        if (!hasCredentials) {
            Logger.debug('SW', 'Skipping initial snapshot - no credentials');
            return;
        }

        const stats = await getHistoricalStats();
        const today = new Date().toISOString().split('T')[0];

        // Only take snapshot if we don't have today's data
        if (!stats.hasData || stats.newestEntry !== today) {
            Logger.info('SW', 'Taking initial daily snapshot...');
            await takeDailySnapshot();
        } else {
            Logger.debug('SW', 'Today\'s snapshot already exists');
        }
    } catch (error) {
        Logger.warn('SW', 'Initial snapshot skipped', { reason: error.message });
    }
}

/**
 * Take daily snapshot of analytics data
 */
async function takeDailySnapshot() {
    const timer = Logger.time('SW', 'Daily Snapshot');
    try {
        const api = await getAPI();
        const analytics = await api.getAnalyticsDashboard();

        await saveDailySnapshot(analytics);
        Logger.info('SW', '📊 Daily snapshot saved', {
            ltv: analytics.avgLTV,
            cpa: analytics.avgCPA,
            customers: analytics.totalCustomers
        });

        timer.end();
    } catch (error) {
        Logger.error('SW', 'Daily snapshot failed', error);
        timer.end();
    }
}

// Listen for alarms
chrome.alarms.onAlarm.addListener(async (alarm) => {
    Logger.info('SW', `⏰ Alarm triggered: ${alarm.name}`);

    if (alarm.name === 'daily_snapshot') {
        await takeDailySnapshot();
    }
});

// Start initialization immediately
initExtension();


// ============ API INSTANCE ============

let shopifyAPI = null;

/**
 * Initialize or get Shopify API instance
 * @returns {Promise<ShopifyAPI>}
 */
async function getAPI() {
    if (shopifyAPI) {
        return shopifyAPI;
    }

    const credentials = await Storage.getCredentials();
    if (!credentials?.store) {
        shopifyAPI = null;
        throw new Error('Lo store Shopify non è configurato. Vai nelle impostazioni.');
    }

    const { store, token, clientId, clientSecret } = credentials;

    // Initialize based on what we have (prioritize token if available)
    if (token) {
        shopifyAPI = new ShopifyAPI(store, token);
    } else if (clientId && clientSecret) {
        shopifyAPI = new ShopifyAPI(store, null, clientId, clientSecret);
    } else {
        shopifyAPI = null;
        throw new Error('Credenziali Shopify mancanti. Controlla il Client ID e il Client Secret.');
    }

    console.log('[SW] ✅ ShopifyAPI initialized for:', credentials.store);
    return shopifyAPI;
}

/**
 * Reset API instance (when credentials change)
 */
function resetAPI() {
    shopifyAPI = null;
    console.log('[SW] 🔄 API instance reset');
}

// ============ MESSAGE HANDLERS ============

/**
 * Check if mockup mode is enabled
 * @returns {Promise<boolean>}
 */
async function isMockupMode() {
    try {
        const settings = await Storage.getSettings();
        return settings?.mockupMode === true;
    } catch {
        return false;
    }
}

const handlers = {
    /**
     * Fetch complete customer data by phone
     */
    async [MSG.FETCH_CUSTOMER]({ phone }) {
        console.log('[SW] 📞 FETCH_CUSTOMER:', phone);

        // Check if mockup mode is enabled
        if (await isMockupMode()) {
            console.log('[SW] 🎭 MOCKUP MODE - Returning demo customer data');
            return getMockupCustomerByPhone(phone);
        }

        // Use cached version if available
        return await getCachedCustomerData(phone, async () => {
            const api = await getAPI();
            return await api.getCustomerData(phone);
        });
    },

    /**
     * Search customer by phone (alias)
     */
    async [MSG.SEARCH_CUSTOMER]({ phone }) {
        return handlers[MSG.FETCH_CUSTOMER]({ phone });
    },

    /**
     * Create draft order
     */
    async [MSG.CREATE_DRAFT_ORDER](orderData) {
        console.log('[SW] 🛒 CREATE_DRAFT_ORDER:', orderData);
        const api = await getAPI();
        return api.createDraftOrder(orderData);
    },

    /**
     * Generate discount code
     */
    async [MSG.GENERATE_DISCOUNT](discountData) {
        console.log('[SW] 🏷️ GENERATE_DISCOUNT:', discountData);

        // Auto-generate code if not provided
        if (!discountData.code) {
            discountData.code = generateDiscountCode(discountData.customerName);
        }

        const api = await getAPI();
        return api.createDiscount(discountData);
    },

    /**
     * Check inventory levels
     */
    async [MSG.CHECK_INVENTORY]({ productId, inventoryItemIds }) {
        console.log('[SW] 📦 CHECK_INVENTORY:', productId);
        const api = await getAPI();

        // If only product ID provided, get inventory item IDs first
        if (productId && !inventoryItemIds) {
            const product = await api.getProduct(productId);
            inventoryItemIds = product.variants?.map(v => v.inventory_item_id) || [];
        }

        if (!inventoryItemIds || inventoryItemIds.length === 0) {
            return { inventoryLevels: [], totalAvailable: 0 };
        }

        return api.getInventoryLevels(inventoryItemIds);
    },

    /**
     * Search products
     */
    async [MSG.SEARCH_PRODUCTS]({ query, limit }) {
        console.log('[SW] 🔍 SEARCH_PRODUCTS:', query);
        const api = await getAPI();
        return api.searchProducts(query, limit);
    },

    /**
     * Get products list
     */
    async [MSG.GET_PRODUCTS]({ limit }) {
        const api = await getAPI();
        return api.getProducts(limit);
    },

    /**
     * Get collections list
     */
    async [MSG.GET_COLLECTIONS]() {
        const api = await getAPI();
        return api.getCollections();
    },

    /**
     * Add note to customer
     * Invalidates customer caches after mutation
     */
    async [MSG.ADD_CUSTOMER_NOTE]({ customerId, note }) {
        console.log('[SW] 📝 ADD_CUSTOMER_NOTE:', customerId);
        const api = await getAPI();
        const result = await api.addCustomerNote(customerId, note);

        // Invalidate related caches
        await invalidateCustomerCaches(customerId);

        return result;
    },

    /**
     * Update customer tags
     * Invalidates customer caches after mutation
     */
    async [MSG.UPDATE_CUSTOMER_TAGS]({ customerId, tags }) {
        console.log('[SW] 🏷️ UPDATE_CUSTOMER_TAGS:', customerId);
        const api = await getAPI();
        const result = await api.updateCustomerTags(customerId, tags);

        // Invalidate related caches
        await invalidateCustomerCaches(customerId);

        return result;
    },

    /**
     * Fetch customer gift cards
     */
    async [MSG.FETCH_GIFT_CARDS]({ customerId }) {
        console.log('[SW] 🎁 FETCH_GIFT_CARDS:', customerId);
        const api = await getAPI();
        return api.getGiftCards(customerId);
    },

    /**
     * Fetch customer store credit
     */
    async [MSG.FETCH_STORE_CREDIT]({ customerId }) {
        console.log('[SW] 💳 FETCH_STORE_CREDIT:', customerId);
        const api = await getAPI();
        return api.getStoreCredit(customerId);
    },

    /**
     * Get customer order history
     */
    async [MSG.GET_CUSTOMER_ORDERS]({ customerId }) {
        console.log('[SW] 📦 GET_CUSTOMER_ORDERS:', customerId);
        const api = await getAPI();
        return api.getCustomerOrders(customerId);
    },

    /**
     * Get global shop stats (Page 3)
     * Cached for 1 hour to reduce API load
     */
    async ['FETCH_GLOBAL_STATS']() {
        console.log('[SW-Dash] 📊 FETCH_GLOBAL_STATS');

        // Check if mockup mode is enabled
        if (await isMockupMode()) {
            console.log('[SW-Dash] 🎭 MOCKUP MODE - Returning demo global stats');
            return getMockupGlobalStats();
        }

        // Use cached version if available
        return await getCachedGlobalStats(async () => {
            const api = await getAPI();
            const analytics = await api.getAnalyticsDashboard();

            return {
                totalCustomers: analytics.totalCustomers,
                activeCustomers: analytics.activeCustomers,
                avgLTV: analytics.avgLTV,
                avgCPA: analytics.avgCPA,
                totalRevenue: analytics.totalRevenue,
                totalOrders: analytics.totalOrders,
                avgOrderValue: analytics.avgOrderValue,
                trends: analytics.trends,
                marketingSpend: analytics.marketingSpend
            };
        });
    },

    /**
     * Get intelligence data for specific customer (Page 2)
     * Cached for 1 hour to reduce computation and API load
     */
    async ['FETCH_CUSTOMER_INTELLIGENCE']({ customerId }) {
        console.log('[SW-Dash] 🧠 FETCH_CUSTOMER_INTELLIGENCE:', customerId);

        // Check if mockup mode is enabled
        if (await isMockupMode()) {
            console.log('[SW-Dash] 🎭 MOCKUP MODE - Returning demo intelligence');
            return getMockupIntelligence(customerId);
        }

        // Use cached version if available
        return await getCachedIntelligence(customerId, async () => {
            const api = await getAPI();
            const orders = await api.getCustomerOrders(customerId, 100);
            const intelligence = getCustomerIntelligence(orders);

            return {
                rfmScore: intelligence.rfmScore,
                ltv: intelligence.ltv,
                churnRisk: intelligence.churnRisk,
                churnCategory: intelligence.churnCategory,
                segment: intelligence.segment,
                segmentDescription: intelligence.segmentDescription,
                recommendedActions: intelligence.recommendedActions,
                recommendation: intelligence.recommendation,
                lastInteraction: intelligence.details.daysSinceLastOrder === Infinity
                    ? 'Mai'
                    : `${intelligence.details.daysSinceLastOrder} giorni fa`,
                details: intelligence.details
            };
        });
    },

    /**
     * Validate credentials
     */
    async [MSG.VALIDATE_CREDENTIALS]({ store, token, clientId, clientSecret }) {
        console.log('[SW] 🔍 VALIDATE_CREDENTIALS');

        if (!store || (!token && (!clientId || !clientSecret))) {
            return false;
        }

        const testAPI = new ShopifyAPI(store, token, clientId, clientSecret);
        const isValid = await testAPI.validateCredentials();

        // If it was an OAuth exchange, we might want to return the token to be saved
        if (isValid && !token && testAPI.token) {
            return { valid: true, token: testAPI.token };
        }

        return isValid === true;
    },

    /**
     * Save settings
     */
    async [MSG.SAVE_SETTINGS](settings) {
        console.log('[SW] 💾 SAVE_SETTINGS');

        // Handle credentials
        if (settings.store && (settings.token || (settings.clientId && settings.clientSecret))) {
            await Storage.setCredentials(
                settings.store,
                settings.token,
                settings.clientId,
                settings.clientSecret
            );
            resetAPI(); // Force new API instance
        } else if (settings.store) {
            // Only store URL provided, keep existing credentials
            const current = await Storage.getCredentials();
            await Storage.setCredentials(
                settings.store,
                current?.token,
                current?.clientId,
                current?.clientSecret
            );
            resetAPI();
        }

        // Save other settings
        const otherSettings = { ...settings };
        delete otherSettings.store;
        delete otherSettings.token;
        delete otherSettings.clientId;
        delete otherSettings.clientSecret;

        if (Object.keys(otherSettings).length > 0) {
            await Storage.setSettings(otherSettings);
        }

        return { success: true };
    },

    /**
     * Get current settings
     */
    async [MSG.GET_SETTINGS]() {
        console.log('[SW] 📖 GET_SETTINGS');
        const credentials = await Storage.getCredentials();
        const settings = await Storage.getSettings();

        const hasSecret = !!credentials?.clientSecret;
        const hasCredentials = !!(credentials?.store && (credentials?.token || (credentials?.clientId && hasSecret)));

        return {
            store: credentials?.store || '',
            hasCredentials,
            hasToken: !!credentials?.token,
            clientId: credentials?.clientId || '',
            hasSecret,
            tokenSavedAt: credentials?.savedAt,
            ...settings
        };
    },

    /**
     * Fetch image as blob (for COEP workaround)
     */
    async [MSG.FETCH_IMAGE_BLOB]({ url }) {
        try {
            const response = await fetch(url);
            const blob = await response.blob();

            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            });
        } catch (error) {
            console.error('[SW] Failed to fetch image:', error);
            return { error: error.message };
        }
    }
};

// ============ ERROR MESSAGE MAPPING ============

/**
 * Map technical errors to user-friendly Italian messages
 * @param {Error} error - Original error object
 * @returns {string} User-friendly error message
 */
function getErrorMessage(error) {
    const message = error.message || '';
    const status = error.status || 0;

    // Credentials not configured
    if (message.includes('credentials not configured')) {
        return 'Configura le credenziali Shopify nelle impostazioni';
    }

    // HTTP status-based errors
    if (status === 401 || message.includes('401')) {
        return 'Token API non valido. Verifica le credenziali';
    }
    if (status === 403 || message.includes('403')) {
        return 'Permessi insufficienti. Verifica gli scope API';
    }
    if (status === 404 || message.includes('404')) {
        return 'Risorsa non trovata';
    }
    if (status === 429 || message.includes('429')) {
        return 'Troppe richieste. Riprova tra qualche secondo';
    }
    if (status >= 500 || message.includes('500')) {
        return 'Errore del server Shopify. Riprova più tardi';
    }

    // Network errors
    if (message.includes('network') || message.includes('NetworkError') || message.includes('Failed to fetch')) {
        return 'Errore di rete. Verifica la connessione';
    }

    // Timeout
    if (message.includes('timeout') || message.includes('Timeout')) {
        return 'Richiesta scaduta. Riprova';
    }

    // Customer not found (specific case)
    if (message.includes('customer') && message.includes('not found')) {
        return 'Cliente non trovato in Shopify';
    }

    // Default: return cleaned message or generic error
    if (message.length < 100) {
        return message || 'Errore sconosciuto';
    }
    return 'Errore di comunicazione con Shopify';
}

// ============ MESSAGE LISTENER ============

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    try {
        const { type, payload = {} } = message;
        const timer = Logger.time('SW', `Handler: ${type}`);

        Logger.enter('HANDLER', type, payload);

        const handler = handlers[type];
        if (!handler) {
            Logger.warn('HANDLER', `Unknown message type: ${type}`);
            sendResponse({ error: `Unknown message type: ${type}` });
            return false;
        }

        // Handle async response
        handler(payload)
            .then(data => {
                const duration = timer.end();
                Logger.handler(type, payload, true);
                Logger.exit('HANDLER', type, { success: true, duration, dataKeys: data ? Object.keys(data) : null });
                // Always wrap in { data } for consistency with content script
                sendResponse({ data });
            })
            .catch(error => {
                const duration = timer.end();
                Logger.error('HANDLER', `${type} failed: ${error.message}`, error);
                Logger.exit('HANDLER', type, { success: false, duration, error: error.message });
                const userMessage = getErrorMessage(error);
                sendResponse({ error: userMessage });
            });

        return true; // Keep channel open for async response
    } catch (globalError) {
        console.error('[SW] Global error in onMessage:', globalError);
        sendResponse({ error: 'Errore interno del sistema' });
        return false;
    }
});

// ============ EXTENSION ICON CLICK ============

chrome.action.onClicked.addListener(async (tab) => {
    // On WhatsApp Web, toggle the topbar
    if (tab.url?.includes('web.whatsapp.com')) {
        try {
            await chrome.tabs.sendMessage(tab.id, {
                type: MSG.TOGGLE_SIDEBAR,
                payload: {},
                timestamp: Date.now()
            });
        } catch {
            // Content script might not be loaded, inject it
            try {
                await chrome.scripting.executeScript({
                    target: { tabId: tab.id },
                    files: ['src/content/content.js']
                });
                await chrome.scripting.insertCSS({
                    target: { tabId: tab.id },
                    files: ['src/content/content.css']
                });

                // Try toggle again
                await chrome.tabs.sendMessage(tab.id, {
                    type: MSG.TOGGLE_SIDEBAR,
                    payload: {},
                    timestamp: Date.now()
                });
            } catch (injectError) {
                console.error('[SW] Failed to inject content script:', injectError);
            }
        }
    } else {
        // Open options page on other pages
        chrome.runtime.openOptionsPage();
    }
});

// ============ INSTALL/UPDATE ============

chrome.runtime.onInstalled.addListener(async (details) => {
    console.log('[SW] 📥 Extension event:', details.reason);

    // Always run initialization on install/update to trigger migrations
    await Storage.initialize();

    if (details.reason === 'install') {
        chrome.runtime.openOptionsPage();
    } else if (details.reason === 'update') {
        console.log('[SW] 🔄 Updated from:', details.previousVersion);
    }
});

// ============ STARTUP ============

chrome.runtime.onStartup.addListener(async () => {
    console.log('[SW] 🔄 Extension startup');

    // Clear expired cache entries on startup
    const cleared = await clearExpiredCache();
    if (cleared > 0) {
        console.log(`[SW] 🧹 Cleaned up ${cleared} expired cache entries`);
    }
});
