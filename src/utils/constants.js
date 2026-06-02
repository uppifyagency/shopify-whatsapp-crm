/**
 * ShopifyCRM - Constants Module (Piano 115%)
 * ===========================================
 * Centralized configuration, message types, and constants
 */

// Message Types - Internal communication
export const MSG = {
    // Content Script → Service Worker
    SEARCH_CUSTOMER: 'SEARCH_CUSTOMER',
    FETCH_CUSTOMER: 'FETCH_CUSTOMER',
    CREATE_DRAFT_ORDER: 'CREATE_DRAFT_ORDER',
    GENERATE_DISCOUNT: 'GENERATE_DISCOUNT',
    CHECK_INVENTORY: 'CHECK_INVENTORY',
    SEARCH_PRODUCTS: 'SEARCH_PRODUCTS',
    GET_PRODUCTS: 'GET_PRODUCTS',
    GET_COLLECTIONS: 'GET_COLLECTIONS',
    TOGGLE_SIDEBAR: 'TOGGLE_SIDEBAR',
    ADD_CUSTOMER_NOTE: 'ADD_CUSTOMER_NOTE',
    UPDATE_CUSTOMER_TAGS: 'UPDATE_CUSTOMER_TAGS',
    FETCH_GIFT_CARDS: 'FETCH_GIFT_CARDS',
    FETCH_STORE_CREDIT: 'FETCH_STORE_CREDIT',
    GET_CUSTOMER_ORDERS: 'GET_CUSTOMER_ORDERS',
    FETCH_GLOBAL_STATS: 'FETCH_GLOBAL_STATS',
    FETCH_CUSTOMER_INTELLIGENCE: 'FETCH_CUSTOMER_INTELLIGENCE',

    // Service Worker → Content Script
    CUSTOMER_DATA: 'CUSTOMER_DATA',
    PRODUCTS_DATA: 'PRODUCTS_DATA',
    COLLECTIONS_DATA: 'COLLECTIONS_DATA',
    SETTINGS_CHANGED: 'SETTINGS_CHANGED',
    ERROR: 'ERROR',

    // Options/Popup → Service Worker
    VALIDATE_CREDENTIALS: 'VALIDATE_CREDENTIALS',
    SAVE_SETTINGS: 'SAVE_SETTINGS',
    GET_SETTINGS: 'GET_SETTINGS',
    FETCH_IMAGE_BLOB: 'FETCH_IMAGE_BLOB'
};

// Storage Keys
export const STORAGE_KEYS = {
    CREDENTIALS: 'shopify_credentials',
    SETTINGS: 'user_settings',
    CACHE: 'customer_cache',
    META: 'extension_meta'
};

// Default Settings
export const DEFAULT_SETTINGS = {
    topBarEnabled: true,
    autoShowTopBar: true,
    cacheTimeout: 300000, // 5 minutes
    theme: 'light',
    locale: 'it',
    mockupMode: false
};

// API Configuration
export const API = {
    VERSION: '2024-01',
    TIMEOUT: 10000,
    CACHE_TTL: 300000, // 5 minutes
    RATE_LIMIT_MS: 500, // 2 requests per second = 500ms between requests
    MAX_RETRIES: 3,
    RETRY_DELAY_BASE: 100 // Exponential backoff base
};

// Security Configuration (NSA TAO Standard)
export const SECURITY = {
    ENCRYPTION_ALGO: 'AES-GCM',
    KEY_LENGTH: 256,
    SALT_LENGTH: 16,
    IV_LENGTH: 12, // Standard for GCM
    ITERATIONS: 100000, // PBKDF2 iterations
    SENSITIVE_KEYS: ['shopify_credentials', 'user_settings'], // Keys requiring extra care
    PII_REDACTION_LEVEL: 'strict' // Redact emails, phones from logs
};

// UI Configuration
export const UI = {
    TOPBAR_HEIGHT: 80,
    SIDEBAR_WIDTH: 380,
    ANIMATION_DURATION: 200,
    TOAST_DURATION: 4000,
    LOADING_TIMEOUT: 10000
};

// Order Fulfillment Statuses
export const ORDER_STATUS = {
    FULFILLED: 'fulfilled',
    PARTIAL: 'partial',
    UNFULFILLED: null
};

// Financial Statuses
export const FINANCIAL_STATUS = {
    PAID: 'paid',
    PENDING: 'pending',
    REFUNDED: 'refunded',
    VOIDED: 'voided',
    PARTIALLY_REFUNDED: 'partially_refunded'
};

// Phone number validation regex (E.164 format)
export const PHONE_REGEX = /^\+\d{10,15}$/;

// Discount Types
export const DISCOUNT_TYPES = {
    PERCENTAGE: 'percentage',
    FIXED_AMOUNT: 'fixed_amount',
    FREE_SHIPPING: 'free_shipping'
};

// Inventory Status Thresholds
export const INVENTORY_THRESHOLDS = {
    HIGH: 50,   // Green: > 50
    MEDIUM: 10, // Yellow: 10-50
    LOW: 0      // Red: < 10, Gray: 0
};

// Shopify Endpoints Template
export const ENDPOINTS = {
    SHOP: '/admin/api/{version}/shop.json',
    CUSTOMERS_SEARCH: '/admin/api/{version}/customers/search.json',
    CUSTOMER: '/admin/api/{version}/customers/{id}.json',
    CUSTOMER_ORDERS: '/admin/api/{version}/customers/{id}/orders.json',
    PRODUCTS: '/admin/api/{version}/products.json',
    PRODUCTS_SEARCH: '/admin/api/{version}/products.json?title=*{query}*',
    PRODUCT: '/admin/api/{version}/products/{id}.json',
    COLLECTIONS: '/admin/api/{version}/custom_collections.json',
    DRAFT_ORDERS: '/admin/api/{version}/draft_orders.json',
    PRICE_RULES: '/admin/api/{version}/price_rules.json',
    DISCOUNT_CODES: '/admin/api/{version}/price_rules/{price_rule_id}/discount_codes.json',
    INVENTORY_LEVELS: '/admin/api/{version}/inventory_levels.json',
    OAUTH_TOKEN: '/admin/oauth/access_token'
};

// Status Badge Colors (Italian labels)
export const STATUS_LABELS = {
    fulfilled: { label: 'Consegnato', color: '#34a853', icon: '✓' },
    partial: { label: 'Parziale', color: '#fbbc04', icon: '📦' },
    unfulfilled: { label: 'In Attesa', color: '#ea4335', icon: '⏱' },
    null: { label: 'In Attesa', color: '#ea4335', icon: '⏱' },
    shipped: { label: 'In Spedizione', color: '#fbbc04', icon: '🚚' },
    cancelled: { label: 'Annullato', color: '#9aa0a6', icon: '✕' }
};

// Extension Version
export const APP_META = {
    VERSION: '2.1.0',
    NAME: 'ShopifyCRM Piano 115%',
    SCHEMA_VERSION: 3 // Upgraded for Phase 3 Data & Security Layer
};
