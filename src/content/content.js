/**
 * ShopifyCRMDash - Content Script
 * =========================================
 * Main sidebar injection and page management for WhatsApp Web.
 */

(function () {
    'use strict';

    // ============ STATE ============
    let sidebar = null;
    let currentTab = 1;
    let currentPhone = null;
    let currentCustomerData = null;
    let isLoading = false;
    let observer = null;
    let isMockupMode = false;

    // ============ UTILITIES ============
    /**
     * Escape HTML to prevent XSS
     */
    function escapeHTML(str) {
        if (str === null || str === undefined) return '';
        const s = String(str);
        const chars = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return s.replace(/[&<>"']/g, m => chars[m]);
    }

    /**
     * Tagged template literal for safe HTML generation.
     */
    function html(strings, ...values) {
        return strings.reduce((acc, str, i) => {
            let value = values[i] ?? '';

            // Handle arrays (e.g. results of .map() with h`...`)
            if (Array.isArray(value)) {
                // If any element in the array is a safe object, we preserve safety
                const containsSafe = value.some(v => v && v.isSafe);
                value = value.join('');
                if (containsSafe) value = safe(value);
            }

            // In our system, 'safe' strings are String objects with .isSafe = true
            const isSafe = (typeof value === 'object' && value !== null && value.isSafe);

            // For primitive strings, we escape. For safe objects, we take as-is.
            const sanitized = isSafe
                ? value.toString()
                : escapeHTML(String(value));

            return acc + str + sanitized;
        }, '');
    }

    /**
     * Mark a string as safe HTML to prevent double escaping
     */
    function safe(str) {
        if (str === null || str === undefined) return '';
        const s = new String(str);
        s.isSafe = true;
        return s;
    }

    /**
     * Helper to wrap the html template literal as safe
     */
    function h(strings, ...values) {
        return safe(html(strings, ...values));
    }

    // ============ INITIALIZATION ============
    function init() {
        if (document.getElementById('shopify-crm-dash-sidebar')) return;

        console.log('[ShopifyCRMDash] 🚀 Initializing Sidebar...');
        injectSidebar();
        startChatObserver();
    }

    function sendMessage(type, payload = {}) {
        return new Promise((resolve) => {
            chrome.runtime.sendMessage(
                { type, payload, timestamp: Date.now() },
                (response) => {
                    if (chrome.runtime.lastError) {
                        resolve({ error: chrome.runtime.lastError.message });
                    } else {
                        resolve(response || {});
                    }
                }
            );
        });
    }

    // ============ UI INJECTION ============
    function injectSidebar() {
        const container = document.createElement('div');
        container.id = 'shopify-crm-dash-sidebar';
        container.className = 'crm-dash-sidebar';

        container.innerHTML = html`
            <div class="crm-dash-header">
                <div class="crm-dash-header-top">
                    <div class="crm-dash-logo">
                        <span>Shopify</span>CRMDash
                    </div>
                    <div class="crm-dash-mockup-badge" id="crm-mockup-badge" style="display: none;">
                        🎭 MOCKUP
                    </div>
                </div>
                <div class="crm-dash-tabs">
                    <div class="crm-dash-tab crm-dash-tab--active" data-tab="1">Interazione</div>
                    <div class="crm-dash-tab" data-tab="2">Intelligence</div>
                    <div class="crm-dash-tab" data-tab="3">Clienti</div>
                </div>
            </div>
            <div class="crm-dash-content">
                <!-- Page 1: Quick Interaction -->
                <div class="crm-dash-page crm-dash-page--active" id="crm-page-1">
                    <div id="crm-customer-profile">
                        <div class="crm-dash-card">
                            <p style="color: var(--crm-dash-text-s); text-align: center;">Seleziona una chat per iniziare</p>
                        </div>
                    </div>
                </div>

                <!-- Page 2: Marketing & Intelligence -->
                <div class="crm-dash-page" id="crm-page-2">
                    <div class="crm-dash-card">
                         <div class="crm-dash-kpi">
                            <span class="crm-dash-kpi-label">RFM Score</span>
                            <span class="crm-dash-kpi-value">--/5</span>
                        </div>
                    </div>
                    <div class="crm-dash-card">
                         <div class="crm-dash-kpi">
                            <span class="crm-dash-kpi-label">Lifetime Value (LTV)</span>
                            <span class="crm-dash-kpi-value">€0,00</span>
                        </div>
                    </div>
                    <div class="crm-dash-card">
                         <div class="crm-dash-kpi">
                            <span class="crm-dash-kpi-label">Previsione Churn</span>
                            <div style="height: 8px; background: #333; border-radius: 4px; margin-top: 8px; overflow: hidden;">
                                <div style="width: 0%; height: 100%; background: var(--crm-dash-accent);"></div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Page 3: Customers Monitoring -->
                <div class="crm-dash-page" id="crm-page-3">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                        <div class="crm-dash-card" style="padding: 12px;">
                            <span class="crm-dash-kpi-label">Clienti Totali</span>
                            <div class="crm-dash-kpi-value" style="font-size: 18px;">--</div>
                        </div>
                        <div class="crm-dash-card" style="padding: 12px;">
                            <span class="crm-dash-kpi-label">CPA Medio</span>
                            <div class="crm-dash-kpi-value" style="font-size: 18px;">--</div>
                        </div>
                    </div>
                    <div class="crm-dash-card">
                        <span class="crm-dash-kpi-label">Andamento LTV vs CPA</span>
                        <div style="height: 150px; display: flex; align-items: center; justify-content: center; color: var(--crm-dash-text-s); font-size: 12px; border: 1px dashed rgba(255,255,255,0.1); border-radius: 8px; margin-top: 10px;">
                            [Grafico Temporale]
                        </div>
                    </div>
                </div>
            </div>
            <div style="padding: 12px 20px; border-top: 1px solid var(--crm-dash-border); display: flex; justify-content: space-between; align-items: center; font-size: 10px; color: var(--crm-dash-text-s);">
                <span>v1.0.0 Beta</span>
                <span style="color: var(--crm-dash-accent);">● Live</span>
            </div>
        `;

        document.body.appendChild(container);
        sidebar = container;

        // Attach listeners
        attachTabListeners();

        // Check mockup mode and update badge
        checkMockupMode();

        // Let's open it by default for testing
        setTimeout(() => toggleSidebar(true), 1000);
    }

    /**
     * Check if mockup mode is enabled and update badge visibility
     */
    async function checkMockupMode() {
        try {
            const response = await sendMessage('GET_SETTINGS');
            const settings = response.data || {};
            isMockupMode = settings.mockupMode === true;

            const badge = document.getElementById('crm-mockup-badge');
            if (badge) {
                badge.style.display = isMockupMode ? 'block' : 'none';
            }

            if (isMockupMode) {
                console.log('[ShopifyCRMDash] 🎭 Mockup Mode is ACTIVE');
                // Auto-load demo customer in mockup mode
                await loadMockupCustomer();
            }
        } catch (e) {
            console.warn('[ShopifyCRMDash] Could not check mockup mode:', e);
        }
    }

    /**
     * Auto-load a demo customer when in mockup mode
     */
    async function loadMockupCustomer() {
        console.log('[ShopifyCRMDash] 🎭 Loading mockup customer...');

        // Use a fake phone that will be mapped to a demo customer
        const mockPhone = '+393201234567';
        currentPhone = mockPhone;

        try {
            const response = await sendMessage('FETCH_CUSTOMER', { phone: mockPhone });
            if (response.data && response.data.found) {
                currentCustomerData = response.data.customer;
                currentPhone = mockPhone; // Ensure currentPhone is set
                console.log('[ShopifyCRMDash] 🎭 Mockup customer loaded:', currentCustomerData.name);

                // Update Tab 1 with mockup customer
                updateMockupPage1(response.data);
            }
        } catch (e) {
            console.error('[ShopifyCRMDash] Failed to load mockup customer:', e);
        }
    }

    /**
     * Update Page 1 with mockup customer data
     */
    function updateMockupPage1(data) {
        const container = document.getElementById('crm-customer-profile');
        if (!container) return;

        const { customer, lastOrder, stats } = data;
        const initials = customer.name.split(' ').map(n => n[0]).join('');

        container.innerHTML = h`
            <div class="crm-dash-card" style="padding: 24px;">
                <!-- Profile Header -->
                <div style="display: flex; align-items: center; gap: 20px; margin-bottom: 24px;">
                    <div class="crm-dash-avatar-container">
                        <div class="crm-dash-avatar-ring"></div>
                        <div class="crm-dash-avatar">
                            ${customer.avatar || '👤'}
                        </div>
                    </div>
                    <div>
                        <div style="color: white; font-size: 18px; font-weight: 700; margin-bottom: 4px;">${customer.name}</div>
                        <div style="display: flex; gap: 6px;">
                            <span class="crm-dash-badge crm-dash-badge--success">Live</span>
                            <span class="crm-dash-badge" style="background: rgba(255,107,107,0.2); color: #ff6b6b; border: 1px solid rgba(255,107,107,0.2);">Mockup</span>
                        </div>
                    </div>
                </div>
                
                <!-- Main KPI Grid -->
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-bottom: 24px;">
                    <div style="background: rgba(255,255,255,0.03); padding: 12px 8px; border-radius: 12px; text-align: center; border: 1px solid var(--crm-dash-border);">
                        <div style="font-size: 9px; color: var(--crm-dash-text-s); text-transform: uppercase; margin-bottom: 4px;">Ordini</div>
                        <div style="font-size: 16px; font-weight: 700; color: #fff;">${stats.totalOrders}</div>
                    </div>
                    <div style="background: rgba(255,255,255,0.03); padding: 12px 8px; border-radius: 12px; text-align: center; border: 1px solid var(--crm-dash-border);">
                        <div style="font-size: 9px; color: var(--crm-dash-text-s); text-transform: uppercase; margin-bottom: 4px;">Totale</div>
                        <div style="font-size: 16px; font-weight: 700; color: var(--crm-dash-accent);">€${stats.totalSpent.toFixed(0)}</div>
                    </div>
                    <div style="background: rgba(255,255,255,0.03); padding: 12px 8px; border-radius: 12px; text-align: center; border: 1px solid var(--crm-dash-border);">
                        <div style="font-size: 9px; color: var(--crm-dash-text-s); text-transform: uppercase; margin-bottom: 4px;">AOV</div>
                        <div style="font-size: 16px; font-weight: 700; color: #fff;">€${(stats.totalSpent / stats.totalOrders).toFixed(0)}</div>
                    </div>
                </div>

                <!-- Last Order Snippet -->
                ${lastOrder ? h`
                    <div style="margin-bottom: 20px;">
                        <div style="font-size: 11px; font-weight: 600; color: var(--crm-dash-text-p); margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
                            <span style="font-size: 14px;">📦</span> ULTIMO ORDINE
                        </div>
                        <div style="background: var(--crm-dash-bg-solid); padding: 16px; border-radius: 12px; border: 1px solid var(--crm-dash-border); position: relative; overflow: hidden;">
                            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
                                <div>
                                    <div style="color: white; font-weight: 600; font-size: 14px;">${lastOrder.orderNumber}</div>
                                    <div style="color: var(--crm-dash-text-s); font-size: 11px;">${new Date(lastOrder.date).toLocaleDateString('it-IT')}</div>
                                </div>
                                <div class="crm-dash-badge ${lastOrder.status === 'fulfilled' ? 'crm-dash-badge--success' : 'crm-dash-badge--warning'}">
                                    ${lastOrder.status}
                                </div>
                            </div>
                            <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--crm-dash-border); pt: 8px; margin-top: 8px;">
                                <span style="font-size: 12px; color: var(--crm-dash-text-p);">Totale Ordine</span>
                                <span style="color: var(--crm-dash-accent); font-weight: 700; font-size: 14px;">${lastOrder.total}</span>
                            </div>
                        </div>
                    </div>
                ` : ''}

                <!-- Tags Section -->
                <div style="margin-bottom: 20px;">
                    <div style="font-size: 11px; font-weight: 600; color: var(--crm-dash-text-p); margin-bottom: 8px;">TAGS</div>
                    <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                        ${customer.tags ? customer.tags.split(',').map(tag => h`<span class="crm-dash-chip crm-dash-chip--accent">${tag.trim()}</span>`) : h`<span style="font-size: 11px; color: var(--crm-dash-text-s);">Nessun tag</span>`}
                    </div>
                </div>

                <!-- Footer Info -->
                <div style="font-size: 10px; color: var(--crm-dash-text-s); text-align: center; padding-top: 12px; border-top: 1px dashed var(--crm-dash-border);">
                    🎭 Modalità Mockup • <span style="color: var(--crm-dash-accent);">Dati Sincronizzati</span>
                </div>
            </div>
        `;
    }

    function attachTabListeners() {
        sidebar.querySelectorAll('.crm-dash-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const tabId = parseInt(tab.dataset.tab);
                switchTab(tabId);
            });
        });
    }

    function switchTab(id) {
        currentTab = id;
        sidebar.querySelectorAll('.crm-dash-tab').forEach(t => t.classList.remove('crm-dash-tab--active'));
        sidebar.querySelector(`.crm-dash-tab[data-tab="${id}"]`).classList.add('crm-dash-tab--active');

        sidebar.querySelectorAll('.crm-dash-page').forEach(p => p.classList.remove('crm-dash-page--active'));
        sidebar.querySelector(`#crm-page-${id}`).classList.add('crm-dash-page--active');

        // Clean up chart if leaving Page 3
        if (id !== 3 && globalChart) {
            try {
                globalChart.destroy();
                globalChart = null;
                console.log('[Dash] Chart cleaned up on tab switch');
            } catch (e) {
                console.warn('[Dash] Chart cleanup warning:', e);
            }
        }

        if (id === 3) {
            updateGlobalStats();
        } else if (id === 2) {
            // In mockup mode, always update intelligence if we have customer data
            // In normal mode, only update if currentCustomerData exists
            if (currentCustomerData) {
                updateIntelligence();
            } else if (isMockupMode) {
                // Force load mockup customer first, then update intelligence
                loadMockupCustomer().then(() => {
                    if (currentCustomerData) {
                        updateIntelligence();
                    }
                });
            }
        }
    }

    async function updateGlobalStats() {
        const p3 = document.getElementById('crm-page-3');

        // Show loading state
        p3.innerHTML = h`
            <div class="crm-dash-card" style="text-align: center; padding: 40px 20px;">
                <div style="font-size: 24px; margin-bottom: 12px; animation: crm-pulse 1.5s infinite;">📊</div>
                <div style="color: var(--crm-dash-accent); font-size: 14px; font-weight: 600;">
                    Caricamento Dashboard Globale...
                </div>
            </div>
        `;

        try {
            const response = await sendMessage('FETCH_GLOBAL_STATS');
            if (response.data) {
                const stats = response.data;

                // Determine trend direction classes
                const getTrendClass = (trend) => {
                    if (!trend || trend === 'N/A') return '';
                    return trend.startsWith('+') ? 'crm-dash-trend-up' : 'crm-dash-trend-down';
                };

                p3.innerHTML = h`
                    <!-- Hero KPI Section -->
                    <div class="crm-dash-card" style="padding: 24px; background: linear-gradient(135deg, rgba(0,168,132,0.1) 0%, rgba(0,0,0,0) 100%);">
                        <span class="crm-dash-kpi-label">Ricavi Totali</span>
                        <div style="font-size: 32px; font-weight: 800; color: #fff; margin: 8px 0;">
                            €${(stats.totalRevenue || 0).toLocaleString('it-IT')}
                        </div>
                        <div class="crm-dash-kpi-trend ${getTrendClass(stats.trends.revenue)}">
                            ${stats.trends.revenue} vs mese scorso
                        </div>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px;">
                        <div class="crm-dash-card" style="padding: 16px; margin-bottom: 0;">
                            <span class="crm-dash-kpi-label" style="font-size: 10px;">Clienti Attivi</span>
                            <div style="font-size: 20px; font-weight: 700; color: #fff; margin: 4px 0;">${stats.activeCustomers}</div>
                            <div class="crm-dash-kpi-trend ${getTrendClass(stats.trends.active)}" style="font-size: 10px;">${stats.trends.active}</div>
                        </div>
                        <div class="crm-dash-card" style="padding: 16px; margin-bottom: 0;">
                            <span class="crm-dash-kpi-label" style="font-size: 10px;">LTV Medio</span>
                            <div style="font-size: 20px; font-weight: 700; color: #fff; margin: 4px 0;">€${stats.avgLTV}</div>
                            <div class="crm-dash-kpi-trend ${getTrendClass(stats.trends.ltv)}" style="font-size: 10px;">${stats.trends.ltv}</div>
                        </div>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px;">
                        <div class="crm-dash-card" style="padding: 16px; margin-bottom: 0;">
                            <span class="crm-dash-kpi-label" style="font-size: 10px;">CPA Medio</span>
                            <div style="font-size: 20px; font-weight: 700; color: #fff; margin: 4px 0;">€${stats.avgCPA}</div>
                            <div class="crm-dash-kpi-trend ${getTrendClass(stats.trends.cpa)}" style="font-size: 10px;">${stats.trends.cpa}</div>
                        </div>
                        <div class="crm-dash-card" style="padding: 16px; margin-bottom: 0;">
                            <span class="crm-dash-kpi-label" style="font-size: 10px;">Ordini Totali</span>
                            <div style="font-size: 20px; font-weight: 700; color: #fff; margin: 4px 0;">${stats.totalOrders}</div>
                            <div class="crm-dash-kpi-trend ${getTrendClass(stats.trends.customers)}" style="font-size: 10px;">${stats.trends.customers}</div>
                        </div>
                    </div>

                    <div class="crm-dash-card" style="padding: 20px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                            <span class="crm-dash-kpi-label">Andamento LTV vs CPA</span>
                            <span style="font-size: 10px; color: var(--crm-dash-text-s);">Ultimi 12 Mesi</span>
                        </div>
                        <div id="crm-chart-container" style="position: relative; height: 200px; margin-top: 12px;">
                            <canvas id="crm-ltv-cpa-chart"></canvas>
                        </div>
                    </div>
                `;

                // Load Chart.js and render chart
                await loadAndRenderChart(stats);
            }
        } catch (e) {
            console.error('[Dash] Failed to fetch stats:', e);
            p3.innerHTML = h`
                <div class="crm-dash-card" style="text-align: center; padding: 20px;">
                    <p style="color: var(--crm-dash-danger); font-size: 12px;">
                        ⚠️ Errore durante il caricamento delle statistiche
                    </p>
                </div>
            `;
        }
    }

    // Global chart instance
    let globalChart = null;

    async function loadAndRenderChart(stats) {
        try {
            console.log('[Dash] 📈 Starting chart rendering sequence...');

            // In Isolated World, Chart should now be available via manifest.json
            if (typeof Chart === 'undefined') {
                console.warn('[Dash] Chart.js not found in isolated world. Attempting main-world fallback check...');
                // If it's still missing, we might be in a race condition or injection issue.
            }

            // Dynamic import of our charts wrapper logic
            const chartsModule = await import(chrome.runtime.getURL('src/utils/charts.js'));
            const { createLTVvsCPAChart, prepareTimeSeriesFromAnalytics, generateMockTimeSeriesData, destroyChart } = chartsModule;

            // Destroy previous chart if exists
            if (globalChart) {
                destroyChart(globalChart);
                globalChart = null;
            }

            // Get canvas element
            const canvas = document.getElementById('crm-ltv-cpa-chart');
            if (!canvas) {
                console.error('[Dash] Chart canvas not found');
                return;
            }

            let chartData;

            // In mockup mode, check if stats has historicalData from mockup
            if (isMockupMode && stats.historicalData) {
                console.log('[Dash] 🎭 Using mockup historical data for chart');
                chartData = {
                    dates: stats.historicalData.map(d => d.month),
                    ltv: stats.historicalData.map(d => d.ltv),
                    cpa: stats.historicalData.map(d => d.cpa),
                    hasRealData: false
                };
            } else if (isMockupMode) {
                // Fallback to generated mock data
                console.log('[Dash] 🎭 Generating mock chart data');
                chartData = generateMockTimeSeriesData();
            } else {
                // Normal mode - use real historical data
                chartData = await prepareTimeSeriesFromAnalytics(stats);
            }

            // Create chart
            globalChart = createLTVvsCPAChart(canvas, chartData);
            console.log('[Dash] Chart rendered successfully with', chartData.hasRealData ? 'real' : 'mock', 'data');

        } catch (error) {
            console.error('[Dash] Failed to render chart:', error);
            const container = document.getElementById('crm-chart-container');
            if (container) {
                container.innerHTML = html`
                    <div style="height: 180px; display: flex; align-items: center; justify-content: center; color: var(--crm-dash-text-s); font-size: 11px; border: 1px dashed rgba(255,255,255,0.1); border-radius: 8px;">
                        Grafico non disponibile
                    </div>
                `;
            }
        }
    }

    async function updateIntelligence() {
        const p2 = document.getElementById('crm-page-2');
        if (!currentCustomerData) return;

        // Show loading state
        p2.innerHTML = h`
            <div class="crm-dash-card" style="text-align: center; padding: 40px 20px;">
                <div style="font-size: 24px; margin-bottom: 12px; animation: crm-pulse 1.5s infinite;">🧠</div>
                <div style="color: var(--crm-dash-accent); font-size: 14px; font-weight: 600;">
                    Analitica Smart per ${currentCustomerData.name}...
                </div>
            </div>
        `;

        try {
            const response = await sendMessage('FETCH_CUSTOMER_INTELLIGENCE', { customerId: currentCustomerData.id });
            if (response.data) {
                const intel = response.data;
                const churnColor = intel.churnRisk > 70 ? 'var(--crm-dash-danger)' :
                    intel.churnRisk > 40 ? 'var(--crm-dash-warning)' :
                        'var(--crm-dash-accent)';

                p2.innerHTML = h`
                    <div class="crm-dash-card" style="padding: 24px;">
                        <span class="crm-dash-kpi-label">SCORE RFM COMPLESSIVO</span>
                        <div style="display: flex; align-items: baseline; gap: 8px; margin: 8px 0;">
                            <span style="font-size: 36px; font-weight: 800; color: #fff;">${intel.rfmScore}</span>
                            <span style="color: var(--crm-dash-text-s); font-size: 16px;">/ 5.0</span>
                        </div>
                        <div class="crm-dash-chip crm-dash-chip--accent" style="margin-bottom: 20px;">
                            ${intel.segment}
                        </div>

                        <!-- Individual RFM Bars -->
                        <div style="display: flex; flex-direction: column; gap: 12px; margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--crm-dash-border);">
                            <div class="crm-dash-progress-wrapper">
                                <div class="crm-dash-progress-label">
                                    <span>Recency (Recenza)</span>
                                    <span>${intel.details?.recency || 0}/5</span>
                                </div>
                                <div class="crm-dash-progress-bg">
                                    <div class="crm-dash-progress-fill" style="width: ${(intel.details?.recency || 0) * 20}%; background: var(--crm-dash-accent);"></div>
                                </div>
                            </div>
                            <div class="crm-dash-progress-wrapper">
                                <div class="crm-dash-progress-label">
                                    <span>Frequency (Frequenza)</span>
                                    <span>${intel.details?.frequency || 0}/5</span>
                                </div>
                                <div class="crm-dash-progress-bg">
                                    <div class="crm-dash-progress-fill" style="width: ${(intel.details?.frequency || 0) * 20}%; background: var(--crm-dash-info);"></div>
                                </div>
                            </div>
                            <div class="crm-dash-progress-wrapper">
                                <div class="crm-dash-progress-label">
                                    <span>Monetary (Valore)</span>
                                    <span>${intel.details?.monetary || 0}/5</span>
                                </div>
                                <div class="crm-dash-progress-bg">
                                    <div class="crm-dash-progress-fill" style="width: ${(intel.details?.monetary || 0) * 20}%; background: #ffd740;"></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="crm-dash-card" style="padding: 24px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                            <span class="crm-dash-kpi-label">RISCHIO ABBANDONO</span>
                            <span style="color: ${churnColor}; font-weight: 700; font-size: 14px;">${intel.churnCategory}</span>
                        </div>
                        <div style="font-size: 32px; font-weight: 800; color: ${churnColor}; margin-bottom: 12px;">${intel.churnRisk}%</div>
                        <div class="crm-dash-progress-bg" style="height: 10px;">
                            <div class="crm-dash-progress-fill" style="width: ${intel.churnRisk}%; background: ${churnColor};"></div>
                        </div>
                    </div>

                    <div class="crm-dash-card" style="padding: 24px;">
                        <div style="font-size: 11px; font-weight: 600; color: var(--crm-dash-text-p); margin-bottom: 16px; display: flex; align-items: center; gap: 8px;">
                            <span style="font-size: 14px;">🎯</span> CONSIGLIO STRATEGICO
                        </div>
                        <div class="crm-dash-action-card">
                            <p style="font-size: 13px; color: #fff; line-height: 1.5; margin: 0;">
                                ${intel.recommendation}
                            </p>
                        </div>
                        
                        ${intel.recommendedActions ? h`
                            <div style="margin-top: 16px;">
                                <div style="font-size: 10px; color: var(--crm-dash-text-s); text-transform: uppercase; margin-bottom: 8px;">AZIONI SUGGERITE</div>
                                <div style="display: flex; flex-direction: column; gap: 8px;">
                                    ${intel.recommendedActions.map(action => h`
                                        <div style="display: flex; align-items: center; gap: 10px; font-size: 11px; color: var(--crm-dash-text-p); background: rgba(255,255,255,0.02); padding: 8px 12px; border-radius: 8px;">
                                            <span style="color: var(--crm-dash-accent);">●</span> ${action}
                                        </div>
                                    `)}
                                </div>
                            </div>
                        ` : ''}
                    </div>
                `;
            }
        } catch (e) {
            console.error('[Dash] Failed to fetch intelligence:', e);
            p2.innerHTML = h`
                <div class="crm-dash-card" style="text-align: center; padding: 20px;">
                    <p style="color: var(--crm-dash-danger); font-size: 12px;">
                        ⚠️ Errore caricamento intelligence
                    </p>
                </div>
            `;
        }
    }

    function toggleSidebar(force) {
        const isOpen = force !== undefined ? force : !sidebar.classList.contains('crm-dash-sidebar--open');
        if (isOpen) {
            sidebar.classList.add('crm-dash-sidebar--open');
            document.body.classList.add('crm-dash-open');
        } else {
            sidebar.classList.remove('crm-dash-sidebar--open');
            document.body.classList.remove('crm-dash-open');
        }
    }

    // ============ CHAT MONITORING ============
    function startChatObserver() {
        if (observer) return;

        const checkChat = debounce(() => {
            const phone = extractPhoneNumber();
            if (phone && phone !== currentPhone) {
                currentPhone = phone;
                updatePage1();
            }
        }, 500);

        observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                if (mutation.type === 'childList') {
                    if (document.querySelector('[data-testid="conversation-panel-body"]')) {
                        checkChat();
                        break;
                    }
                }
            }
        });

        observer.observe(document.body, { childList: true, subtree: true });
    }

    function extractPhoneNumber() {
        const strategies = [
            // Strategy 1: data-id attribute (most reliable)
            () => {
                const el = document.querySelector('[data-id*="@c.us"]');
                if (el) {
                    const match = el.getAttribute('data-id')?.match(/(\d+)@c\.us/);
                    return match ? '+' + match[1] : null;
                }
                return null;
            },
            // Strategy 2: Header title
            () => {
                const header = document.querySelector('header span[title]');
                const title = header?.getAttribute('title');
                if (title && /^\+?\d[\d\s-]{8,}$/.test(title)) {
                    return normalizePhone(title);
                }
                return null;
            }
        ];

        for (const strategy of strategies) {
            const phone = strategy();
            if (phone && phone.length >= 10) return phone;
        }
        return null;
    }

    function normalizePhone(phone) {
        if (!phone) return '';
        let cleaned = phone.replace(/[^\d+]/g, '');
        if (!cleaned.startsWith('+')) cleaned = '+' + cleaned;
        return cleaned;
    }

    async function updatePage1() {
        const container = document.getElementById('crm-customer-profile');
        if (!container) return;

        container.innerHTML = html`
            <div class="crm-dash-card">
                <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
                    <div style="width: 50px; height: 50px; border-radius: 50%; background: var(--crm-dash-accent); display: flex; align-items: center; justify-content: center; font-weight: 700; color: white;">
                        ${currentPhone.slice(-2)}
                    </div>
                    <div>
                        <div style="color: white; font-weight: 600;">Chat Attiva</div>
                        <div style="color: var(--crm-dash-accent); font-size: 12px;">${currentPhone}</div>
                    </div>
                </div>
                <button id="crm-load-data" style="width: 100%; padding: 10px; background: rgba(0,168,132,0.1); border: 1px solid var(--crm-dash-accent); border-radius: 8px; color: var(--crm-dash-accent); font-weight: 600; cursor: pointer; transition: all 0.3s;">
                    Analizza su Shopify
                </button>
                <div id="crm-quick-status" style="margin-top: 12px; font-size: 11px; color: var(--crm-dash-text-s);"></div>
            </div>
        `;

        document.getElementById('crm-load-data').addEventListener('click', async (e) => {
            const btn = e.target;
            const status = document.getElementById('crm-quick-status');
            btn.disabled = true;
            btn.textContent = 'Caricamento...';

            try {
                const response = await sendMessage('FETCH_CUSTOMER', { phone: currentPhone });
                if (response.data && response.data.found) {
                    currentCustomerData = response.data.customer;
                    status.innerHTML = html`✅ Cliente trovato: <b>${currentCustomerData.name}</b><br>Ultimo ordine: ${response.data.lastOrder?.orderNumber || 'Nessuno'}`;
                    btn.textContent = 'Aggiornato';
                    // If we are on tab 2, update it
                    if (currentTab === 2) updateIntelligence();
                } else {
                    status.textContent = '❌ Cliente non trovato su Shopify';
                    btn.textContent = 'Riprova';
                    btn.disabled = false;
                }
            } catch (err) {
                status.textContent = '⚠️ Errore di connessione';
                btn.disabled = false;
            }
        });
    }

    function debounce(fn, delay) {
        let timeout;
        return (...args) => {
            clearTimeout(timeout);
            timeout = setTimeout(() => fn.apply(this, args), delay);
        };
    }

    // Start everything
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        init();
    } else {
        window.addEventListener('DOMContentLoaded', init);
    }

    // Listener for background messages
    chrome.runtime.onMessage.addListener((message) => {
        if (message.type === 'TOGGLE_SIDEBAR') {
            toggleSidebar();
        }
    });

})();
