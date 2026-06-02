/**
 * ShopifyCRMDash - Sidepanel Log Viewer
 * ======================================
 * Interactive log viewer for deep debugging and monitoring.
 */

const LOG_STORAGE_KEY = 'crm_logs';
const REFRESH_INTERVAL = 3000; // 3 seconds

let currentFilters = {
    level: '',
    module: '',
    search: ''
};

let autoRefresh = true;
let refreshTimer = null;

// ============ DOM ELEMENTS ============

const elements = {
    container: document.getElementById('log-container'),
    stats: document.getElementById('stats'),
    levelFilter: document.getElementById('level-filter'),
    moduleFilter: document.getElementById('module-filter'),
    searchInput: document.getElementById('search'),
    refreshBtn: document.getElementById('refresh-btn'),
    exportBtn: document.getElementById('export-btn'),
    clearBtn: document.getElementById('clear-btn'),
    lastUpdate: document.getElementById('last-update')
};

// ============ LOG ICONS ============

const LOG_ICONS = {
    DEBUG: '🔍',
    INFO: 'ℹ️',
    WARN: '⚠️',
    ERROR: '❌',
    CRITICAL: '🚨'
};

// ============ INITIALIZATION ============

async function init() {
    console.log('[Sidepanel] Initializing...');

    // Load logs immediately
    await loadLogs();

    // Setup event listeners
    elements.levelFilter.addEventListener('change', onFilterChange);
    elements.moduleFilter.addEventListener('change', onFilterChange);
    elements.searchInput.addEventListener('input', debounce(onFilterChange, 300));
    elements.refreshBtn.addEventListener('click', loadLogs);
    elements.exportBtn.addEventListener('click', exportLogs);
    elements.clearBtn.addEventListener('click', clearLogs);

    // Start auto-refresh
    startAutoRefresh();

    console.log('[Sidepanel] Initialized');
}

// ============ LOG LOADING ============

async function loadLogs() {
    try {
        const result = await chrome.storage.local.get(LOG_STORAGE_KEY);
        let logs = result[LOG_STORAGE_KEY] || [];

        // Apply filters
        logs = applyFilters(logs);

        // Sort newest first
        logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        // Limit to 500 for performance
        logs = logs.slice(0, 500);

        // Update module filter options
        updateModuleOptions(result[LOG_STORAGE_KEY] || []);

        // Render logs
        renderLogs(logs);

        // Update stats
        updateStats(result[LOG_STORAGE_KEY] || []);

        // Update last refresh time
        elements.lastUpdate.textContent = `Ultimo aggiornamento: ${new Date().toLocaleTimeString('it-IT')}`;

    } catch (error) {
        console.error('[Sidepanel] Failed to load logs:', error);
        showError('Errore caricamento logs');
    }
}

function applyFilters(logs) {
    let filtered = [...logs];

    if (currentFilters.level) {
        const levels = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3, CRITICAL: 4 };
        const minLevel = levels[currentFilters.level] ?? 0;
        filtered = filtered.filter(l => (levels[l.level] ?? 0) >= minLevel);
    }

    if (currentFilters.module) {
        filtered = filtered.filter(l => l.module === currentFilters.module);
    }

    if (currentFilters.search) {
        const term = currentFilters.search.toLowerCase();
        filtered = filtered.filter(l =>
            l.message.toLowerCase().includes(term) ||
            l.module.toLowerCase().includes(term) ||
            (l.data && l.data.toLowerCase().includes(term))
        );
    }

    return filtered;
}

function updateModuleOptions(logs) {
    const modules = [...new Set(logs.map(l => l.module))].sort();
    const currentValue = elements.moduleFilter.value;

    // Clear except first option
    while (elements.moduleFilter.options.length > 1) {
        elements.moduleFilter.remove(1);
    }

    // Add module options
    modules.forEach(module => {
        const option = document.createElement('option');
        option.value = module;
        option.textContent = module;
        elements.moduleFilter.appendChild(option);
    });

    // Restore selection
    elements.moduleFilter.value = currentValue;
}

function updateStats(logs) {
    const stats = {
        total: logs.length,
        errors: logs.filter(l => l.level === 'ERROR' || l.level === 'CRITICAL').length
    };

    elements.stats.textContent = `${stats.total} logs • ${stats.errors} errori`;
}

// ============ RENDERING ============

import { html, escapeHTML } from '../utils/helpers.js';

function renderLogs(logs) {
    if (logs.length === 0) {
        elements.container.innerHTML = html`
            <div class="empty-state">
                <div class="icon">📋</div>
                <div>Nessun log trovato</div>
            </div>
        `;
        return;
    }

    const content = logs.map(log => renderLogEntry(log)).join('');
    elements.container.innerHTML = content;

    // Add click handlers for expansion
    elements.container.querySelectorAll('.log-header').forEach(header => {
        header.addEventListener('click', () => {
            header.parentElement.classList.toggle('expanded');
        });
    });
}

function renderLogEntry(log) {
    const icon = LOG_ICONS[log.level] || 'ℹ️';
    const time = log.timestamp ? log.timestamp.split('T')[1].split('.')[0] : '--:--:--';

    const hasDetails = log.data || log.stack;

    return html`
        <div class="log-entry level-${log.level}">
            <div class="log-header">
                <span class="log-icon">${icon}</span>
                <span class="log-time">${time}</span>
                <span class="log-module">${log.module}</span>
                <span class="log-message">${log.message}</span>
                <span class="log-level ${log.level}">${log.level}</span>
            </div>
            ${hasDetails ? html`
                <div class="log-details">
                    ${log.data ? html`<div class="log-data">${log.data}</div>` : ''}
                    ${log.stack ? html`<div class="log-data log-stack">${log.stack}</div>` : ''}
                </div>
            ` : ''}
        </div>
    `;
}

function showError(message) {
    elements.container.innerHTML = html`
        <div class="empty-state">
            <div class="icon">❌</div>
            <div>${message}</div>
        </div>
    `;
}

// ============ ACTIONS ============

async function exportLogs() {
    try {
        const result = await chrome.storage.local.get(LOG_STORAGE_KEY);
        const logs = result[LOG_STORAGE_KEY] || [];

        const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `shopifycrm-logs-${new Date().toISOString().split('T')[0]}.json`;
        a.click();

        URL.revokeObjectURL(url);
    } catch (error) {
        console.error('[Sidepanel] Export failed:', error);
        alert('Errore durante l\'esportazione');
    }
}

async function clearLogs() {
    if (!confirm('Sei sicuro di voler cancellare tutti i log?')) return;

    try {
        await chrome.storage.local.remove(LOG_STORAGE_KEY);
        await loadLogs();
    } catch (error) {
        console.error('[Sidepanel] Clear failed:', error);
        alert('Errore durante la cancellazione');
    }
}

function onFilterChange() {
    currentFilters.level = elements.levelFilter.value;
    currentFilters.module = elements.moduleFilter.value;
    currentFilters.search = elements.searchInput.value;
    loadLogs();
}

// ============ AUTO REFRESH ============

function startAutoRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);

    refreshTimer = setInterval(() => {
        if (autoRefresh) {
            loadLogs();
        }
    }, REFRESH_INTERVAL);
}

// ============ UTILITIES ============

function debounce(fn, delay) {
    let timeout;
    return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => fn(...args), delay);
    };
}

// ============ START ============

document.addEventListener('DOMContentLoaded', init);

// Listen for storage changes (live updates)
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && changes[LOG_STORAGE_KEY]) {
        loadLogs();
    }
});
