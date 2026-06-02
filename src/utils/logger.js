/**
 * ShopifyCRMDash - Deep Logging System
 * =====================================
 * Structured logging with sidepanel visualization support.
 * Logs are stored in chrome.storage.local and can be viewed in the sidepanel.
 */

const LOG_STORAGE_KEY = 'crm_logs';
const MAX_LOGS = 1000; // Maximum logs to keep in storage
const LOG_LEVELS = {
    DEBUG: 0,
    INFO: 1,
    WARN: 2,
    ERROR: 3,
    CRITICAL: 4
};

const LOG_COLORS = {
    DEBUG: '#9E9E9E',
    INFO: '#2196F3',
    WARN: '#FF9800',
    ERROR: '#F44336',
    CRITICAL: '#9C27B0'
};

const LOG_ICONS = {
    DEBUG: '🔍',
    INFO: 'ℹ️',
    WARN: '⚠️',
    ERROR: '❌',
    CRITICAL: '🚨'
};

/**
 * @typedef {Object} LogEntry
 * @property {number} id - Unique log ID
 * @property {string} timestamp - ISO timestamp
 * @property {string} level - Log level (DEBUG, INFO, WARN, ERROR, CRITICAL)
 * @property {string} module - Module name
 * @property {string} message - Log message
 * @property {any} data - Additional data
 * @property {string} stack - Error stack trace (if error)
 */

let logIdCounter = Date.now();
let pendingLogs = [];
let flushTimeout = null;
let currentLogLevel = LOG_LEVELS.DEBUG; // Default to DEBUG for development

/**
 * Set minimum log level to display/store
 * @param {'DEBUG'|'INFO'|'WARN'|'ERROR'|'CRITICAL'} level 
 */
export function setLogLevel(level) {
    currentLogLevel = LOG_LEVELS[level] ?? LOG_LEVELS.DEBUG;
    console.log(`[Logger] Level set to: ${level}`);
}

/**
 * Core logging function
 * @param {string} level - Log level
 * @param {string} module - Module name
 * @param {string} message - Log message
 * @param {any} data - Additional data
 * @param {Error} error - Error object (optional)
 */
async function log(level, module, message, data = null, error = null) {
    const levelValue = LOG_LEVELS[level] ?? LOG_LEVELS.INFO;

    // Skip logs below current level
    if (levelValue < currentLogLevel) return;

    const entry = {
        id: logIdCounter++,
        timestamp: new Date().toISOString(),
        level,
        module,
        message,
        data: data !== null ? safeStringify(data) : null,
        stack: error?.stack || null
    };

    // Console output with styling
    const icon = LOG_ICONS[level] || '';
    const color = LOG_COLORS[level] || '#000';
    const time = entry.timestamp.split('T')[1].split('.')[0];

    const consoleArgs = [
        `%c${icon} [${time}] [${module}] ${message}`,
        `color: ${color}; font-weight: ${levelValue >= LOG_LEVELS.WARN ? 'bold' : 'normal'};`
    ];

    if (data !== null) {
        consoleArgs.push(data);
    }

    if (error) {
        consoleArgs.push('\n', error);
    }

    // Use appropriate console method
    switch (level) {
        case 'DEBUG':
            console.debug(...consoleArgs);
            break;
        case 'WARN':
            console.warn(...consoleArgs);
            break;
        case 'ERROR':
        case 'CRITICAL':
            console.error(...consoleArgs);
            break;
        default:
            console.log(...consoleArgs);
    }

    // Queue for storage
    pendingLogs.push(entry);

    // Debounced flush to storage
    if (!flushTimeout) {
        flushTimeout = setTimeout(flushLogs, 500);
    }
}

/**
 * Safely stringify data for storage
 */
function safeStringify(data) {
    try {
        if (typeof data === 'string') return data;
        if (data instanceof Error) {
            return { message: data.message, stack: data.stack };
        }
        return JSON.stringify(data, null, 2);
    } catch {
        return String(data);
    }
}

/**
 * Flush pending logs to storage
 */
async function flushLogs() {
    flushTimeout = null;

    if (pendingLogs.length === 0) return;

    try {
        const result = await chrome.storage.local.get(LOG_STORAGE_KEY);
        let logs = result[LOG_STORAGE_KEY] || [];

        // Add pending logs
        logs = [...logs, ...pendingLogs];

        // Trim to max size
        if (logs.length > MAX_LOGS) {
            logs = logs.slice(-MAX_LOGS);
        }

        await chrome.storage.local.set({ [LOG_STORAGE_KEY]: logs });
        pendingLogs = [];
    } catch (error) {
        console.error('[Logger] Failed to flush logs:', error);
    }
}

/**
 * Get all stored logs
 * @param {Object} options - Filter options
 * @returns {Promise<LogEntry[]>}
 */
export async function getLogs(options = {}) {
    try {
        const result = await chrome.storage.local.get(LOG_STORAGE_KEY);
        let logs = result[LOG_STORAGE_KEY] || [];

        // Apply filters
        if (options.level) {
            const minLevel = LOG_LEVELS[options.level] ?? 0;
            logs = logs.filter(l => (LOG_LEVELS[l.level] ?? 0) >= minLevel);
        }

        if (options.module) {
            logs = logs.filter(l => l.module === options.module);
        }

        if (options.since) {
            logs = logs.filter(l => new Date(l.timestamp) >= new Date(options.since));
        }

        if (options.search) {
            const term = options.search.toLowerCase();
            logs = logs.filter(l =>
                l.message.toLowerCase().includes(term) ||
                l.module.toLowerCase().includes(term) ||
                (l.data && l.data.toLowerCase().includes(term))
            );
        }

        // Sort by timestamp descending (newest first)
        if (options.newestFirst !== false) {
            logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        }

        // Limit results
        if (options.limit) {
            logs = logs.slice(0, options.limit);
        }

        return logs;
    } catch (error) {
        console.error('[Logger] Failed to get logs:', error);
        return [];
    }
}

/**
 * Clear all stored logs
 */
export async function clearLogs() {
    try {
        await chrome.storage.local.remove(LOG_STORAGE_KEY);
        pendingLogs = [];
        console.log('[Logger] All logs cleared');
        return true;
    } catch (error) {
        console.error('[Logger] Failed to clear logs:', error);
        return false;
    }
}

/**
 * Export logs as JSON string
 */
export async function exportLogs() {
    const logs = await getLogs({ newestFirst: false });
    return JSON.stringify(logs, null, 2);
}

/**
 * Get log statistics
 */
export async function getLogStats() {
    const logs = await getLogs({ newestFirst: false });

    const stats = {
        total: logs.length,
        byLevel: {},
        byModule: {},
        oldest: logs[0]?.timestamp || null,
        newest: logs[logs.length - 1]?.timestamp || null
    };

    logs.forEach(log => {
        stats.byLevel[log.level] = (stats.byLevel[log.level] || 0) + 1;
        stats.byModule[log.module] = (stats.byModule[log.module] || 0) + 1;
    });

    return stats;
}

// ============ PUBLIC LOGGER API ============

export const Logger = {
    debug: (module, message, data) => log('DEBUG', module, message, data),
    info: (module, message, data) => log('INFO', module, message, data),
    warn: (module, message, data) => log('WARN', module, message, data),
    error: (module, message, error) => log('ERROR', module, message, null, error instanceof Error ? error : new Error(String(error))),
    critical: (module, message, error) => log('CRITICAL', module, message, null, error instanceof Error ? error : new Error(String(error))),

    // Function entry/exit tracking
    enter: (module, functionName, args) => {
        log('DEBUG', module, `→ ${functionName}()`, args ? { args } : null);
    },
    exit: (module, functionName, result) => {
        log('DEBUG', module, `← ${functionName}()`, result !== undefined ? { result: safeStringify(result) } : null);
    },

    // Performance timing
    time: (module, label) => {
        const start = performance.now();
        return {
            end: (data) => {
                const duration = Math.round((performance.now() - start) * 100) / 100;
                log('DEBUG', module, `⏱️ ${label}: ${duration}ms`, data);
                return duration;
            }
        };
    },

    // API call logging
    api: (endpoint, method, status, duration) => {
        const level = status >= 400 ? 'ERROR' : status >= 300 ? 'WARN' : 'INFO';
        log(level, 'API', `${method} ${endpoint} → ${status} (${duration}ms)`);
    },

    // Message handler logging
    handler: (type, payload, result) => {
        log('INFO', 'HANDLER', `📨 ${type}`, { payload, result: result ? 'success' : 'error' });
    },

    // Cache operations
    cache: (operation, key, hit) => {
        const level = hit ? 'DEBUG' : 'INFO';
        const icon = hit ? '✓' : '✗';
        log(level, 'CACHE', `${icon} ${operation}: ${key}`);
    },

    // UI events
    ui: (component, event, data) => {
        log('DEBUG', 'UI', `🎨 ${component}: ${event}`, data);
    },

    // Utilities
    getLogs,
    clearLogs,
    exportLogs,
    getLogStats,
    setLogLevel,

    // Log levels constants for external use
    LEVELS: LOG_LEVELS
};

// Auto-flush on extension unload
if (typeof self !== 'undefined' && self.addEventListener) {
    self.addEventListener('unload', () => {
        if (pendingLogs.length > 0) {
            flushLogs();
        }
    });
}

export default Logger;
