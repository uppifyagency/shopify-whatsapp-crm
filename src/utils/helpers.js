/**
 * ShopifyCRM - Helpers Module (Piano 115%)
 * =========================================
 * Utility functions for data formatting, phone normalization, and general helpers
 */

/**
 * Normalize phone number to E.164 format
 * @param {string} phone - Raw phone number string
 * @returns {string} Normalized phone (e.g., +391234567890)
 */
export function normalizePhoneNumber(phone) {
    if (!phone) return '';

    // Remove all non-digit characters except leading +
    let cleaned = phone.replace(/[^\d+]/g, '');

    // Ensure leading +
    if (!cleaned.startsWith('+')) {
        // Assume Italian number if no country code
        if (cleaned.startsWith('39')) {
            cleaned = '+' + cleaned;
        } else if (cleaned.length === 10) {
            // Italian mobile without country code
            cleaned = '+39' + cleaned;
        } else {
            cleaned = '+' + cleaned;
        }
    }

    return cleaned;
}

/**
 * Format currency value with locale
 * @param {number} amount - Amount to format
 * @param {string} currency - Currency code (default: EUR)
 * @param {string} locale - Locale code (default: it-IT)
 * @returns {string} Formatted currency string (e.g., €2.450,00)
 */
export function formatCurrency(amount, currency = 'EUR', locale = 'it-IT') {
    try {
        return new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: currency
        }).format(amount);
    } catch {
        return `€${amount.toFixed(2)}`;
    }
}

/**
 * Format date to localized short format
 * @param {string} isoString - ISO date string
 * @param {string} locale - Locale code (default: it-IT)
 * @returns {string} Formatted date (e.g., 5 gen 2026)
 */
export function formatDate(isoString, locale = 'it-IT') {
    if (!isoString) return '—';

    try {
        const date = new Date(isoString);
        return date.toLocaleDateString(locale, {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });
    } catch {
        return isoString.split('T')[0];
    }
}

/**
 * Format date to relative time (e.g., "2 giorni fa")
 * @param {string} isoString - ISO date string
 * @returns {string} Relative time string
 */
export function formatRelativeTime(isoString) {
    if (!isoString) return '—';

    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now - date;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Oggi';
    if (diffDays === 1) return 'Ieri';
    if (diffDays < 7) return `${diffDays} giorni fa`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} settimane fa`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} mesi fa`;
    return `${Math.floor(diffDays / 365)} anni fa`;
}

/**
 * Generate unique discount code
 * @param {string} customerName - Customer name
 * @returns {string} Unique discount code (e.g., MARIO_20260114)
 */
export function generateDiscountCode(customerName = 'CLIENTE') {
    const name = customerName
        .toUpperCase()
        .replace(/[^A-Z]/g, '')
        .substring(0, 10) || 'CLIENTE';

    const date = new Date();
    const dateStr = date.toISOString().split('T')[0].replace(/-/g, '');

    return `${name}_${dateStr}`;
}

/**
 * Debounce function
 * @param {Function} fn - Function to debounce
 * @param {number} delay - Delay in milliseconds
 * @returns {Function} Debounced function
 */
export function debounce(fn, delay = 300) {
    let timeoutId;
    return function (...args) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => fn.apply(this, args), delay);
    };
}

/**
 * Throttle function
 * @param {Function} fn - Function to throttle
 * @param {number} delay - Minimum delay between calls
 * @returns {Function} Throttled function
 */
export function throttle(fn, delay = 300) {
    let lastCall = 0;
    return function (...args) {
        const now = Date.now();
        if (now - lastCall >= delay) {
            lastCall = now;
            return fn.apply(this, args);
        }
    };
}

/**
 * Escape HTML to prevent XSS
 * @param {string} str - String to escape
 * @returns {string} Escaped string
 */
export function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    const s = String(str);

    // Support Service Worker context where 'document' is undefined
    if (typeof document === 'undefined') {
        const chars = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return s.replace(/[&<>"']/g, m => chars[m]);
    }

    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
}

/**
 * Tagged template literal for safe HTML generation.
 * Automatically escapes placeholders unless they are already marked as safe.
 * @param {TemplateStringsArray} strings 
 * @param  {...any} values 
 * @returns {string} Sanitized HTML string
 */
export function html(strings, ...values) {
    return strings.reduce((acc, str, i) => {
        let value = values[i] || '';

        // If value is an array, join it (supporting nested templates)
        if (Array.isArray(value)) {
            value = value.join('');
        }

        // If it's a string, escape it to prevent XSS
        const sanitized = typeof value === 'string' ? escapeHTML(value) : value;
        return acc + str + sanitized;
    }, '');
}

/**
 * Generate color from string (for avatars)
 * @param {string} str - Input string
 * @returns {string} HSL color string
 */
export function stringToColor(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const hue = hash % 360;
    return `hsl(${hue}, 70%, 50%)`;
}

/**
 * Get initials from name
 * @param {string} name - Full name
 * @returns {string} Initials (1-2 characters)
 */
export function getInitials(name) {
    if (!name) return '?';

    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
}

/**
 * Copy text to clipboard
 * @param {string} text - Text to copy
 * @returns {Promise<boolean>} Success status
 */
export async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        // Fallback for older browsers (only if document is available)
        if (typeof document === 'undefined') return false;

        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const result = document.execCommand('copy');
        document.body.removeChild(textarea);
        return result;
    }
}

/**
 * Format large numbers with abbreviations
 * @param {number} num - Number to format
 * @returns {string} Formatted number (e.g., 2.5K, 1.2M)
 */
export function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
}

/**
 * Wait for specified milliseconds
 * @param {number} ms - Milliseconds to wait
 * @returns {Promise<void>}
 */
export function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Check if element is visible in viewport
 * @param {Element} element - DOM element
 * @returns {boolean}
 */
export function isElementVisible(element) {
    if (!element || typeof window === 'undefined') return false;
    const rect = element.getBoundingClientRect();
    return (
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
        rect.right <= (window.innerWidth || document.documentElement.clientWidth)
    );
}
