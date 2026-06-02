/**
 * ShopifyCRM - Shopify API Module (Piano 115%)
 * =============================================
 * Shopify Admin API wrapper with rate limiting, retries, and full API coverage
 */

import { API, STATUS_LABELS, DISCOUNT_TYPES } from './constants.js';

/**
 * Custom error class for Shopify API errors
 */
export class ShopifyAPIError extends Error {
    constructor(status, message, endpoint = '') {
        super(message);
        this.name = 'ShopifyAPIError';
        this.status = status;
        this.endpoint = endpoint;
    }
}

/**
 * Shopify Admin API client with rate limiting and retry logic
 */
export class ShopifyAPI {
    /**
     * Create API instance
     * @param {string} store - Shopify store domain (e.g., example.myshopify.com)
     * @param {string} token - Admin API access token
     */
    constructor(store, token = null, clientId = null, clientSecret = null) {
        this.store = store.replace(/^https?:\/\//, '').replace(/\/$/, '');
        this.token = token;
        this.clientId = clientId;
        this.clientSecret = clientSecret;
        this.baseUrl = `https://${this.store}/admin/api/${API.VERSION}`;
        this.lastRequestTime = 0;
        this.minRequestInterval = API.RATE_LIMIT_MS; // 500ms = 2 req/sec
    }

    /**
     * Ensure rate limit compliance (500ms between requests)
     * @private
     */
    async _ensureRateLimit() {
        const now = Date.now();
        const timeSinceLastRequest = now - this.lastRequestTime;
        if (timeSinceLastRequest < this.minRequestInterval) {
            await new Promise(resolve =>
                setTimeout(resolve, this.minRequestInterval - timeSinceLastRequest)
            );
        }
        this.lastRequestTime = Date.now();
    }

    /**
     * Make authenticated request to Shopify API with retry logic
     * @param {string} endpoint - API endpoint
     * @param {Object} options - Fetch options
     * @returns {Promise<Object>}
     */
    async request(endpoint, options = {}) {
        await this._ensureRateLimit();

        const isOAuth = endpoint.includes('/oauth/access_token');
        const url = isOAuth ? `https://${this.store}${endpoint}` : `${this.baseUrl}${endpoint}`;
        const method = options.method || 'GET';

        // Build headers
        const headers = new Headers();
        if (this.token && !isOAuth) {
            headers.set('X-Shopify-Access-Token', this.token);
        }

        if (method !== 'GET' && method !== 'DELETE' && options.body) {
            headers.set('Content-Type', 'application/json');
        }

        let lastError;
        for (let attempt = 0; attempt < API.MAX_RETRIES; attempt++) {
            try {
                const fetchOptions = {
                    method,
                    headers,
                    body: options.body,
                    mode: 'cors',
                    credentials: 'omit'
                };

                const response = await fetch(url, fetchOptions);

                if (!response.ok) {
                    const errorText = await response.text();
                    console.error(`[ShopifyAPI] ❌ Request failed: ${method} ${endpoint}`, {
                        status: response.status,
                        statusText: response.statusText,
                        error: errorText
                    });
                    throw new ShopifyAPIError(response.status, errorText, endpoint);
                }

                return await response.json();
            } catch (error) {
                lastError = error;
                if (error.status && error.status >= 400 && error.status < 500 && error.status !== 429) {
                    throw error;
                }
                const delay = API.RETRY_DELAY_BASE * Math.pow(2, attempt);
                console.warn(`[ShopifyAPI] ⚠️ Retry ${attempt + 1}/${API.MAX_RETRIES} after error:`, error.message);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
        console.error(`[ShopifyAPI] 🛑 All retry attempts failed for: ${endpoint}`, lastError);
        throw lastError;
    }

    /**
     * Perform Client Credentials Grant to get access token (2026 flow)
     */
    async exchangeClientCredentials() {
        if (!this.clientId || !this.clientSecret) {
            throw new Error('Client ID and Client Secret are required for exchange');
        }

        console.log('[ShopifyAPI] 🔄 Exchanging client credentials for access token...');

        const payload = {
            client_id: this.clientId,
            client_secret: this.clientSecret,
            grant_type: 'client_credentials'
        };

        const data = await this.request('/admin/oauth/access_token', {
            method: 'POST',
            body: JSON.stringify(payload)
        });

        if (data.access_token) {
            this.token = data.access_token;
            console.log('[ShopifyAPI] ✅ Token exchange successful');
            return data.access_token;
        }

        throw new Error('Failed to retrieve access token from Shopify');
    }

    async validateCredentials() {
        try {
            // If we have clientId/clientSecret but no token, try exchange first
            if (!this.token && this.clientId && this.clientSecret) {
                await this.exchangeClientCredentials();
            }

            await this.request('/shop.json');
            return true;
        } catch (error) {
            console.error('[ShopifyAPI] Credentials validation failed:', error.message);
            return false;
        }
    }

    async searchCustomerByPhone(phone) {
        const cleanPhone = phone.replace(/[^\d+]/g, '');
        const data = await this.request(
            `/customers/search.json?query=phone:${encodeURIComponent(cleanPhone)}`
        );
        return data.customers?.[0] || null;
    }

    async getCustomerOrders(customerId, limit = 50) {
        const data = await this.request(
            `/customers/${customerId}/orders.json?status=any&limit=${limit}`
        );
        return data.orders || [];
    }

    async getOrderRisks(orderId) {
        try {
            const data = await this.request(`/orders/${orderId}/risks.json`);
            const risks = data.risks || [];
            if (risks.length === 0) return null;
            return risks.reduce((highest, current) => {
                const levels = { 'low': 0, 'medium': 1, 'high': 2 };
                return (levels[current.recommendation] > levels[highest.recommendation]) ? current : highest;
            }, risks[0]);
        } catch (error) {
            return null;
        }
    }

    async searchProducts(query = '', limit = 20) {
        let endpoint = `/products.json?limit=${limit}&status=active`;
        if (query) endpoint += `&title=${encodeURIComponent(query)}`;
        const data = await this.request(endpoint);
        return data.products || [];
    }

    async getProduct(productId) {
        const data = await this.request(`/products/${productId}.json`);
        return data.product || null;
    }

    async getCollections() {
        const data = await this.request('/custom_collections.json');
        return data.custom_collections || [];
    }

    async createDraftOrder(orderData) {
        const { customerId, lineItems, discount, note } = orderData;
        const draftOrder = {
            draft_order: {
                customer: { id: customerId },
                line_items: lineItems.map(item => ({
                    variant_id: item.variant_id,
                    quantity: item.quantity
                })),
                note: note || 'Creato via ShopifyCRM WhatsApp'
            }
        };
        if (discount && discount.value) {
            draftOrder.draft_order.applied_discount = {
                value: discount.value.toString(),
                value_type: discount.type === DISCOUNT_TYPES.PERCENTAGE ? 'percentage' : 'fixed_amount',
                title: 'Sconto WhatsApp'
            };
        }
        const data = await this.request('/draft_orders.json', { method: 'POST', body: JSON.stringify(draftOrder) });
        return { draftOrder: data.draft_order, checkoutUrl: data.draft_order?.invoice_url || null };
    }

    async createDiscount(discountData) {
        const { code, valueType, value, expiresAt, usageLimit = 1 } = discountData;
        const now = new Date();
        const priceRule = {
            price_rule: {
                title: code,
                target_type: valueType === DISCOUNT_TYPES.FREE_SHIPPING ? 'shipping_line' : 'line_item',
                target_selection: 'all',
                allocation_method: 'across',
                value: valueType === DISCOUNT_TYPES.FREE_SHIPPING ? '0' : `-${value}`,
                value_type: valueType === DISCOUNT_TYPES.PERCENTAGE ? 'percentage' : 'fixed_amount',
                customer_selection: 'all',
                starts_at: now.toISOString(),
                ends_at: expiresAt,
                usage_limit: usageLimit
            }
        };
        const priceRuleData = await this.request('/price_rules.json', { method: 'POST', body: JSON.stringify(priceRule) });
        const priceRuleId = priceRuleData.price_rule.id;
        const codeData = await this.request(`/price_rules/${priceRuleId}/discount_codes.json`, { method: 'POST', body: JSON.stringify({ discount_code: { code } }) });
        return { discountCode: { code: codeData.discount_code.code, value, valueType, priceRuleId } };
    }

    async getInventoryLevels(inventoryItemIds) {
        const ids = Array.isArray(inventoryItemIds) ? inventoryItemIds.join(',') : inventoryItemIds;
        const [levelsData, locationsData] = await Promise.all([
            this.request(`/inventory_levels.json?inventory_item_ids=${ids}`),
            this.request('/locations.json')
        ]);
        const locationsMap = {};
        (locationsData.locations || []).forEach(loc => locationsMap[loc.id] = loc.name);
        const levels = (levelsData.inventory_levels || []).map(level => ({
            locationId: level.location_id,
            locationName: locationsMap[level.location_id] || `Location ${level.location_id}`,
            available: level.available || 0,
            inventoryItemId: level.inventory_item_id
        }));
        return { inventoryLevels: levels, totalAvailable: levels.reduce((sum, l) => sum + l.available, 0) };
    }

    async addCustomerNote(customerId, note) {
        const data = await this.request(`/customers/${customerId}.json`, { method: 'PUT', body: JSON.stringify({ customer: { id: customerId, note } }) });
        return data.customer;
    }

    async updateCustomerTags(customerId, tags) {
        const data = await this.request(`/customers/${customerId}.json`, { method: 'PUT', body: JSON.stringify({ customer: { id: customerId, tags: tags.join(',') } }) });
        return data.customer;
    }

    async getGiftCards(customerId) {
        try {
            const data = await this.request(`/gift_cards/search.json?query=customer_id:${customerId}&status=enabled`);
            const giftCards = data.gift_cards || [];
            return {
                cards: giftCards.map(card => ({ id: card.id, code: card.last_characters, balance: parseFloat(card.balance), currency: card.currency, expiresAt: card.expires_on, disabled: card.disabled_at !== null })),
                totalBalance: Math.round(giftCards.reduce((sum, card) => sum + parseFloat(card.balance || 0), 0) * 100) / 100,
                count: giftCards.length
            };
        } catch (error) {
            return { cards: [], totalBalance: 0, count: 0 };
        }
    }

    async getStoreCredit(customerId) {
        try {
            const data = await this.request(`/customers/${customerId}.json?fields=id,email,store_credit_balance`);
            if (data.customer?.store_credit_balance !== undefined) {
                return { balance: parseFloat(data.customer.store_credit_balance || 0), available: true };
            }
            return { balance: 0, available: false };
        } catch (error) {
            return { balance: 0, available: false };
        }
    }

    validateShippingAddress(address) {
        if (!address) return { valid: false, message: 'Indirizzo mancante' };
        const issues = [];
        if (!address.address1) issues.push('Indirizzo mancante');
        if (!address.city) issues.push('Città mancante');
        if (!address.zip) issues.push('CAP mancante');
        return { valid: issues.length === 0, issues, message: issues.length > 0 ? `Problemi rilevati: ${issues.join(', ')}` : 'Indirizzo valido' };
    }

    // ============ ANALYTICS & REPORTING METHODS ============

    /**
     * Get customers report with aggregated metrics
     * @param {Date} startDate - Start date for reporting period
     * @param {Date} endDate - End date for reporting period
     * @returns {Promise<Object>} Customer metrics and aggregations
     */
    async getCustomersReport(startDate = null, endDate = null) {
        try {
            // Build query parameters
            const params = new URLSearchParams();
            params.set('limit', '250'); // Max per page

            if (startDate) {
                params.set('created_at_min', startDate.toISOString());
            }
            if (endDate) {
                params.set('created_at_max', endDate.toISOString());
            }

            let allCustomers = [];
            let hasMore = true;
            let pageInfo = null;

            // Paginate through all customers
            while (hasMore) {
                let endpoint = `/customers.json?${params.toString()}`;
                if (pageInfo) {
                    endpoint += `&page_info=${pageInfo}`;
                }

                const data = await this.request(endpoint);
                const customers = data.customers || [];
                allCustomers = allCustomers.concat(customers);

                // Check for pagination (Link header parsing would be more robust)
                hasMore = customers.length === 250;
                if (hasMore && data.customers.length > 0) {
                    // Simple increment-based pagination (Shopify uses cursor-based now)
                    // For production, parse Link header for next page cursor
                    pageInfo = null;
                    hasMore = false; // For now, limit to first page for performance
                }
            }

            // Calculate aggregations
            const totalCustomers = allCustomers.length;
            const now = new Date();
            const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

            // Active customers = customers with orders in last 30 days
            // Note: This is simplified - in production, we'd query orders endpoint
            const activeCustomers = allCustomers.filter(c => {
                const lastOrderDate = c.last_order_date ? new Date(c.last_order_date) : null;
                return lastOrderDate && lastOrderDate > thirtyDaysAgo;
            }).length;

            // Calculate average lifetime value
            const totalLTV = allCustomers.reduce((sum, c) => {
                return sum + parseFloat(c.total_spent || 0);
            }, 0);
            const avgLTV = totalCustomers > 0 ? Math.round((totalLTV / totalCustomers) * 100) / 100 : 0;

            return {
                totalCustomers,
                activeCustomers,
                avgLTV,
                customers: allCustomers,
                period: {
                    start: startDate?.toISOString() || null,
                    end: endDate?.toISOString() || null
                }
            };
        } catch (error) {
            console.error('[ShopifyAPI] Failed to fetch customers report:', error);
            throw error;
        }
    }

    /**
     * Get marketing events for CPA calculation
     * Shopify Marketing Events API tracks marketing campaigns and spend
     * @param {Date} startDate - Start date for events
     * @param {Date} endDate - End date for events
     * @returns {Promise<Object>} Marketing events with budget/spend data
     */
    async getMarketingEvents(startDate = null, endDate = null) {
        try {
            const params = new URLSearchParams();
            params.set('limit', '250');

            if (startDate) {
                params.set('started_at_min', startDate.toISOString());
            }
            if (endDate) {
                params.set('started_at_max', endDate.toISOString());
            }

            const data = await this.request(`/marketing_events.json?${params.toString()}`);
            const events = data.marketing_events || [];

            // Calculate total spend
            const totalSpend = events.reduce((sum, event) => {
                return sum + parseFloat(event.budget || 0);
            }, 0);

            return {
                events,
                totalSpend: Math.round(totalSpend * 100) / 100,
                eventCount: events.length,
                period: {
                    start: startDate?.toISOString() || null,
                    end: endDate?.toISOString() || null
                }
            };
        } catch (error) {
            // Marketing Events API might not be available on all plans
            console.warn('[ShopifyAPI] Marketing events not available:', error.message);
            return {
                events: [],
                totalSpend: 0,
                eventCount: 0,
                available: false
            };
        }
    }

    /**
     * Get sales report with revenue analytics
     * @param {Date} startDate - Start date for reporting period
     * @param {Date} endDate - End date for reporting period
     * @returns {Promise<Object>} Sales metrics and trends
     */
    async getSalesReport(startDate = null, endDate = null) {
        try {
            const params = new URLSearchParams();
            params.set('status', 'any');
            params.set('limit', '250');

            if (startDate) {
                params.set('created_at_min', startDate.toISOString());
            }
            if (endDate) {
                params.set('created_at_max', endDate.toISOString());
            }

            // Fetch orders for the period
            const data = await this.request(`/orders.json?${params.toString()}`);
            const orders = data.orders || [];

            // Calculate sales metrics
            const totalRevenue = orders.reduce((sum, order) => {
                return sum + parseFloat(order.total_price || 0);
            }, 0);

            const totalOrders = orders.length;
            const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

            // Group by day for time series
            const dailySales = {};
            orders.forEach(order => {
                const date = new Date(order.created_at).toISOString().split('T')[0];
                if (!dailySales[date]) {
                    dailySales[date] = { revenue: 0, orders: 0 };
                }
                dailySales[date].revenue += parseFloat(order.total_price || 0);
                dailySales[date].orders += 1;
            });

            return {
                totalRevenue: Math.round(totalRevenue * 100) / 100,
                totalOrders,
                avgOrderValue: Math.round(avgOrderValue * 100) / 100,
                dailySales,
                period: {
                    start: startDate?.toISOString() || null,
                    end: endDate?.toISOString() || null
                }
            };
        } catch (error) {
            console.error('[ShopifyAPI] Failed to fetch sales report:', error);
            throw error;
        }
    }

    /**
     * Get orders report with detailed statistics
     * @param {Date} startDate - Start date for reporting period
     * @param {Date} endDate - End date for reporting period
     * @returns {Promise<Object>} Order statistics and trends
     */
    async getOrdersReport(startDate = null, endDate = null) {
        try {
            const params = new URLSearchParams();
            params.set('status', 'any');
            params.set('limit', '250');

            if (startDate) {
                params.set('created_at_min', startDate.toISOString());
            }
            if (endDate) {
                params.set('created_at_max', endDate.toISOString());
            }

            const data = await this.request(`/orders.json?${params.toString()}`);
            const orders = data.orders || [];

            // Calculate order statistics
            const totalOrders = orders.length;
            const fulfilledOrders = orders.filter(o => o.fulfillment_status === 'fulfilled').length;
            const pendingOrders = orders.filter(o => !o.fulfillment_status).length;

            // Calculate fulfillment rate
            const fulfillmentRate = totalOrders > 0 ? (fulfilledOrders / totalOrders) * 100 : 0;

            // Get unique customers
            const uniqueCustomers = new Set(orders.map(o => o.customer?.id).filter(Boolean)).size;

            return {
                totalOrders,
                fulfilledOrders,
                pendingOrders,
                fulfillmentRate: Math.round(fulfillmentRate * 100) / 100,
                uniqueCustomers,
                orders, // Include full order data for further analysis
                period: {
                    start: startDate?.toISOString() || null,
                    end: endDate?.toISOString() || null
                }
            };
        } catch (error) {
            console.error('[ShopifyAPI] Failed to fetch orders report:', error);
            throw error;
        }
    }

    /**
     * Calculate month-over-month trends
     * @param {string} metric - Metric name (e.g., 'customers', 'revenue', 'ltv')
     * @param {number} currentValue - Current period value
     * @param {number} previousValue - Previous period value
     * @returns {string} Formatted trend (e.g., '+12.5%' or '-3.2%')
     */
    calculateTrend(metric, currentValue, previousValue) {
        if (!previousValue || previousValue === 0) return 'N/A';

        const change = ((currentValue - previousValue) / previousValue) * 100;
        const sign = change >= 0 ? '+' : '';
        return `${sign}${Math.round(change * 10) / 10}%`;
    }

    /**
     * Get comprehensive analytics dashboard data
     * Combines all analytics methods for a complete picture
     * @returns {Promise<Object>} Complete analytics dashboard data
     */
    async getAnalyticsDashboard() {
        try {
            const now = new Date();
            const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

            // Fetch current and previous period data in parallel
            const [
                currentCustomers,
                previousCustomers,
                currentSales,
                previousSales,
                marketingEvents
            ] = await Promise.all([
                this.getCustomersReport(thirtyDaysAgo, now),
                this.getCustomersReport(sixtyDaysAgo, thirtyDaysAgo),
                this.getSalesReport(thirtyDaysAgo, now),
                this.getSalesReport(sixtyDaysAgo, thirtyDaysAgo),
                this.getMarketingEvents(thirtyDaysAgo, now)
            ]);

            // Calculate CPA (Cost Per Acquisition)
            const newCustomersCount = currentCustomers.customers.filter(c => {
                const createdAt = new Date(c.created_at);
                return createdAt >= thirtyDaysAgo;
            }).length;

            const avgCPA = newCustomersCount > 0
                ? Math.round((marketingEvents.totalSpend / newCustomersCount) * 100) / 100
                : 0;

            // Calculate trends
            const trends = {
                customers: this.calculateTrend('customers', currentCustomers.totalCustomers, previousCustomers.totalCustomers),
                active: this.calculateTrend('active', currentCustomers.activeCustomers, previousCustomers.activeCustomers),
                ltv: this.calculateTrend('ltv', currentCustomers.avgLTV, previousCustomers.avgLTV),
                revenue: this.calculateTrend('revenue', currentSales.totalRevenue, previousSales.totalRevenue)
            };

            return {
                totalCustomers: currentCustomers.totalCustomers,
                activeCustomers: currentCustomers.activeCustomers,
                avgLTV: currentCustomers.avgLTV,
                avgCPA,
                totalRevenue: currentSales.totalRevenue,
                totalOrders: currentSales.totalOrders,
                avgOrderValue: currentSales.avgOrderValue,
                trends,
                marketingSpend: marketingEvents.totalSpend,
                period: {
                    current: { start: thirtyDaysAgo, end: now },
                    previous: { start: sixtyDaysAgo, end: thirtyDaysAgo }
                }
            };
        } catch (error) {
            console.error('[ShopifyAPI] Failed to fetch analytics dashboard:', error);
            throw error;
        }
    }

    async getCustomerData(phone) {
        const customer = await this.searchCustomerByPhone(phone);
        if (!customer) return { found: false, phone };

        const orders = await this.getCustomerOrders(customer.id);
        const totalRevenue = orders.reduce((sum, order) => sum + parseFloat(order.total_price || 0), 0);
        const ordersCount = orders.length;
        const lastOrder = orders[0];

        const isVIP = totalRevenue > 1000 || ordersCount >= 10;
        const customerSegment = isVIP ? 'VIP' : (ordersCount > 3 ? 'Loyal' : 'New');

        const [giftCardData, storeCreditData, orderRisks] = await Promise.all([
            this.getGiftCards(customer.id).catch(() => ({ totalBalance: 0, cards: [] })),
            this.getStoreCredit(customer.id).catch(() => ({ balance: 0, available: false })),
            lastOrder ? this.getOrderRisks(lastOrder.id).catch(() => null) : Promise.resolve(null)
        ]);

        const statusInfo = lastOrder ? (STATUS_LABELS[lastOrder.fulfillment_status] || STATUS_LABELS['null']) : null;
        const validation = lastOrder ? this.validateShippingAddress(lastOrder.shipping_address) : null;

        return {
            found: true,
            shopDomain: this.store,
            customer: {
                id: customer.id,
                name: `${customer.first_name || ''} ${customer.last_name || ''}`.trim() || customer.email || 'Cliente',
                firstName: customer.first_name,
                lastName: customer.last_name,
                email: customer.email,
                phone: customer.phone,
                note: customer.note || '',
                tags: customer.tags ? customer.tags.split(',').map(t => t.trim()) : [],
                isVIP,
                segment: customerSegment
            },
            stats: { revenue: Math.round(totalRevenue * 100) / 100, ordersCount },
            lastOrder: lastOrder ? {
                id: lastOrder.id,
                orderNumber: lastOrder.order_number,
                date: lastOrder.created_at,
                status: lastOrder.fulfillment_status,
                statusLabel: statusInfo?.label,
                statusColor: statusInfo?.color,
                total: parseFloat(lastOrder.total_price),
                currency: lastOrder.currency,
                trackingUrl: lastOrder.fulfillments?.[0]?.tracking_url,
                trackingNumber: lastOrder.fulfillments?.[0]?.tracking_number,
                risk: orderRisks,
                addressValidation: validation
            } : null,
            giftCardBalance: giftCardData.totalBalance,
            storeCreditBalance: storeCreditData.balance
        };
    }
}
