/**
 * ShopifyCRMDash - Mockup Data Module
 * ====================================
 * Comprehensive fake data for demo/testing mode.
 * Provides realistic customer profiles, intelligence data, and global statistics.
 */

// ============ MOCKUP CUSTOMERS ============

/**
 * 6 Diverse customer profiles representing all segments
 */
export const MOCKUP_CUSTOMERS = [
    {
        id: 'mock_champion_001',
        name: 'Maria Rossi',
        email: 'maria.rossi@example.com',
        phone: '+393201234567',
        segment: 'Champions',
        rfmScore: 4.7,
        ltv: 2847.50,
        churnRisk: 12,
        churnCategory: 'Very Low',
        totalOrders: 23,
        lastOrderDays: 5,
        avgOrderValue: 123.80,
        tags: ['VIP', 'newsletter', 'repeat-buyer'],
        note: 'Cliente fedele dal 2023. Preferisce spedizione express.',
        created_at: '2023-03-15T10:30:00Z'
    },
    {
        id: 'mock_loyal_002',
        name: 'Giuseppe Bianchi',
        email: 'giuseppe.bianchi@example.com',
        phone: '+393331234567',
        segment: 'Loyal Customers',
        rfmScore: 4.2,
        ltv: 1456.00,
        churnRisk: 18,
        churnCategory: 'Low',
        totalOrders: 12,
        lastOrderDays: 14,
        avgOrderValue: 121.33,
        tags: ['loyalty-program', 'wholesale'],
        note: 'Acquista regolarmente prodotti premium.',
        created_at: '2023-08-22T14:15:00Z'
    },
    {
        id: 'mock_atrisk_003',
        name: 'Francesca Verde',
        email: 'francesca.verde@example.com',
        phone: '+393471234567',
        segment: 'At Risk',
        rfmScore: 3.6,
        ltv: 892.00,
        churnRisk: 67,
        churnCategory: 'High',
        totalOrders: 8,
        lastOrderDays: 78,
        avgOrderValue: 111.50,
        tags: ['needs-attention'],
        note: 'Ultimo contatto 2 mesi fa. Inviare offerta recupero.',
        created_at: '2024-01-10T09:45:00Z'
    },
    {
        id: 'mock_potential_004',
        name: 'Luca Esposito',
        email: 'luca.esposito@example.com',
        phone: '+393391234567',
        segment: 'Potential Loyalists',
        rfmScore: 3.2,
        ltv: 245.00,
        churnRisk: 35,
        churnCategory: 'Medium',
        totalOrders: 3,
        lastOrderDays: 21,
        avgOrderValue: 81.67,
        tags: ['new-2024', 'mobile-buyer'],
        note: 'Cliente promettente. Secondo acquisto dopo 2 settimane.',
        created_at: '2024-11-05T16:20:00Z'
    },
    {
        id: 'mock_hibernating_005',
        name: 'Anna Ferrari',
        email: 'anna.ferrari@example.com',
        phone: '+393281234567',
        segment: 'Hibernating',
        rfmScore: 2.1,
        ltv: 567.00,
        churnRisk: 85,
        churnCategory: 'Extremely High',
        totalOrders: 5,
        lastOrderDays: 180,
        avgOrderValue: 113.40,
        tags: ['win-back-target', 'email-inactive'],
        note: 'Non risponde alle email da 3 mesi. Provare WhatsApp.',
        created_at: '2023-06-18T11:00:00Z'
    },
    {
        id: 'mock_new_006',
        name: 'Marco Conti',
        email: 'marco.conti@example.com',
        phone: '+393661234567',
        segment: 'New Customers',
        rfmScore: 2.3,
        ltv: 78.50,
        churnRisk: 28,
        churnCategory: 'Low',
        totalOrders: 1,
        lastOrderDays: 3,
        avgOrderValue: 78.50,
        tags: ['first-purchase', 'instagram-referral'],
        note: 'Primo acquisto tramite campagna Instagram.',
        created_at: '2025-01-15T13:45:00Z'
    }
];

// ============ MOCKUP ORDERS ============

/**
 * Generate realistic order history for a customer
 */
function generateMockupOrders(customer) {
    const orders = [];
    const baseDate = new Date();
    baseDate.setDate(baseDate.getDate() - customer.lastOrderDays);

    // Calculate average interval between orders
    const avgIntervalDays = customer.totalOrders > 1
        ? Math.floor((365 - customer.lastOrderDays) / (customer.totalOrders - 1))
        : 0;

    for (let i = 0; i < customer.totalOrders; i++) {
        const orderDate = new Date(baseDate);
        orderDate.setDate(orderDate.getDate() - (i * avgIntervalDays));

        // Vary the order value slightly
        const variance = (Math.random() - 0.5) * 0.3; // ±15%
        const orderValue = customer.avgOrderValue * (1 + variance);

        orders.push({
            id: `mock_order_${customer.id}_${i + 1}`,
            order_number: 1000 + Math.floor(Math.random() * 9000),
            created_at: orderDate.toISOString(),
            total_price: orderValue.toFixed(2),
            financial_status: 'paid',
            fulfillment_status: i === 0 ? 'fulfilled' : (Math.random() > 0.1 ? 'fulfilled' : 'partial'),
            line_items: [
                {
                    title: getRandomProduct(),
                    quantity: Math.ceil(Math.random() * 3),
                    price: (orderValue / 2).toFixed(2)
                },
                {
                    title: getRandomProduct(),
                    quantity: 1,
                    price: (orderValue / 2).toFixed(2)
                }
            ],
            shipping_address: {
                city: getRandomCity(),
                province: 'IT',
                country: 'Italy'
            }
        });
    }

    return orders;
}

function getRandomProduct() {
    const products = [
        'T-Shirt Premium Cotton',
        'Felpa Hoodie Classic',
        'Jeans Slim Fit',
        'Sneakers Urban Style',
        'Giacca Invernale',
        'Cappello Baseball',
        'Cintura in Pelle',
        'Zaino Travel',
        'Occhiali da Sole',
        'Orologio Sport'
    ];
    return products[Math.floor(Math.random() * products.length)];
}

function getRandomCity() {
    const cities = ['Milano', 'Roma', 'Napoli', 'Torino', 'Firenze', 'Bologna', 'Palermo', 'Genova'];
    return cities[Math.floor(Math.random() * cities.length)];
}

// ============ MOCKUP GLOBAL STATISTICS ============

/**
 * Store-wide statistics with realistic values
 */
export const MOCKUP_GLOBAL_STATS = {
    totalCustomers: 1847,
    activeCustomers: 423,
    avgLTV: 342.50,
    avgCPA: 28.75,
    totalRevenue: 632847.50,
    totalOrders: 4523,
    avgOrderValue: 139.90,
    marketingSpend: 12150.00,
    trends: {
        customers: '+8.3%',
        active: '+12.1%',
        ltv: '+5.7%',
        cpa: '-3.2%',
        revenue: '+15.4%'
    }
};

// ============ MOCKUP HISTORICAL DATA ============

/**
 * Generate 12 months of historical LTV vs CPA data for charts
 */
export function generateMockupHistoricalData() {
    const months = [];
    const now = new Date();

    // Base values with seasonal variations
    const baseLTV = 320;
    const baseCPA = 32;

    for (let i = 11; i >= 0; i--) {
        const date = new Date(now);
        date.setMonth(date.getMonth() - i);

        // Seasonal multipliers (Q4 peak, Q1 low)
        const month = date.getMonth();
        let seasonalMultiplier = 1.0;
        if (month >= 9 && month <= 11) { // Oct-Dec: Holiday peak
            seasonalMultiplier = 1.15 + (month - 9) * 0.08;
        } else if (month >= 0 && month <= 2) { // Jan-Mar: Post-holiday dip
            seasonalMultiplier = 0.85 + month * 0.05;
        } else if (month >= 6 && month <= 8) { // Summer: Slight dip
            seasonalMultiplier = 0.95;
        }

        // Add some random variation (±8%)
        const randomVariance = 1 + (Math.random() - 0.5) * 0.16;

        // Growth trend over time (+3% per quarter)
        const growthFactor = 1 + (11 - i) * 0.008;

        const ltv = baseLTV * seasonalMultiplier * randomVariance * growthFactor;
        const cpa = baseCPA * (1 / seasonalMultiplier) * randomVariance * (1 / growthFactor);

        months.push({
            date: date.toISOString().split('T')[0],
            month: date.toLocaleDateString('it-IT', { month: 'short', year: '2-digit' }),
            ltv: Math.round(ltv * 100) / 100,
            cpa: Math.round(cpa * 100) / 100,
            customers: Math.round(MOCKUP_GLOBAL_STATS.totalCustomers * (0.7 + i * 0.025)),
            revenue: Math.round(ltv * (100 + Math.random() * 50))
        });
    }

    return months;
}

// ============ SEGMENT DESCRIPTIONS ============

const SEGMENT_DESCRIPTIONS = {
    'Champions': 'Best customers - High value, frequent, and recent',
    'Loyal Customers': 'Consistent high-value customers',
    'At Risk': 'Good customers showing signs of disengagement',
    'Potential Loyalists': 'Recent customers with potential for growth',
    'Hibernating': 'Past customers who stopped buying',
    'New Customers': 'Recent first-time buyers',
    'Needs Attention': 'Below-average customers requiring nurturing'
};

const SEGMENT_RECOMMENDATIONS = {
    'Champions': 'Cliente VIP eccellente! Mantieni l\'engagement con contenuti esclusivi e accesso anticipato ai nuovi prodotti.',
    'Loyal Customers': 'Cliente fedele di alto valore. Proponi upsell e cross-sell con prodotti premium personalizzati.',
    'At Risk': '⚠️ Cliente di valore in fase dormiente. Invia subito uno sconto personalizzato del 20% per riattivarlo.',
    'Potential Loyalists': 'Cliente promettente! Incoraggia il secondo/terzo acquisto con bundle deals o contenuti educativi.',
    'Hibernating': 'Cliente inattivo da molto tempo. Ultima chance: sconto aggressivo del 30% + spedizione gratuita.',
    'New Customers': 'Nuovo cliente! Concentrati sulla retention: invia email di benvenuto e sconto del 10% sul secondo ordine.',
    'Needs Attention': 'Cliente richiede attenzione personalizzata. Contatto diretto consigliato.'
};

const SEGMENT_ACTIONS = {
    'Champions': ['Reward with exclusive benefits', 'Early access to new products', 'VIP customer service'],
    'Loyal Customers': ['Upsell premium products', 'Loyalty program rewards', 'Personalized recommendations'],
    'At Risk': ['Send win-back campaign', 'Offer special discount (15-20%)', 'Survey to understand concerns'],
    'Potential Loyalists': ['Encourage repeat purchase', 'Send product education content', 'Offer bundle deals'],
    'Hibernating': ['Aggressive re-engagement campaign', 'Deep discount offer (25-30%)', 'Remind of past purchases'],
    'New Customers': ['Welcome series emails', 'First-time buyer discount', 'Product tutorials and support'],
    'Needs Attention': ['Personalized outreach', 'Limited-time offers', 'Feedback request']
};

// ============ LOOKUP FUNCTIONS ============

/**
 * Get a mockup customer by phone number.
 * Uses hash-based selection to ensure consistency.
 * @param {string} phone - Phone number to look up
 * @returns {Object} Customer data in API response format
 */
export function getMockupCustomerByPhone(phone) {
    // Simple hash to select customer consistently
    const hash = phone.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const customer = MOCKUP_CUSTOMERS[hash % MOCKUP_CUSTOMERS.length];

    // Generate orders for this customer
    const orders = generateMockupOrders(customer);
    const lastOrder = orders[0];

    return {
        found: true,
        customer: {
            id: customer.id,
            name: customer.name,
            email: customer.email,
            phone: phone, // Use the searched phone
            tags: customer.tags.join(', '),
            note: customer.note,
            orders_count: customer.totalOrders,
            total_spent: customer.ltv.toFixed(2),
            created_at: customer.created_at
        },
        orders: orders,
        lastOrder: lastOrder ? {
            orderId: lastOrder.id,
            orderNumber: `#${lastOrder.order_number}`,
            total: `€${lastOrder.total_price}`,
            status: lastOrder.fulfillment_status,
            date: lastOrder.created_at
        } : null,
        stats: {
            totalOrders: customer.totalOrders,
            totalSpent: customer.ltv,
            avgOrderValue: customer.avgOrderValue,
            daysSinceLastOrder: customer.lastOrderDays
        }
    };
}

/**
 * Get mockup intelligence data for a customer
 * @param {string} customerId - Customer ID
 * @returns {Object} Intelligence data
 */
export function getMockupIntelligence(customerId) {
    // Find customer by ID or use first as fallback
    const customer = MOCKUP_CUSTOMERS.find(c => c.id === customerId) || MOCKUP_CUSTOMERS[0];

    return {
        rfmScore: customer.rfmScore,
        ltv: customer.ltv,
        churnRisk: customer.churnRisk,
        churnCategory: customer.churnCategory,
        segment: customer.segment,
        segmentDescription: SEGMENT_DESCRIPTIONS[customer.segment],
        recommendedActions: SEGMENT_ACTIONS[customer.segment],
        recommendation: SEGMENT_RECOMMENDATIONS[customer.segment],
        lastInteraction: customer.lastOrderDays === 0
            ? 'Oggi'
            : `${customer.lastOrderDays} giorni fa`,
        details: {
            recency: customer.rfmScore >= 4 ? 5 : customer.rfmScore >= 3 ? 4 : 3,
            frequency: Math.min(5, Math.ceil(customer.totalOrders / 5)),
            monetary: customer.ltv >= 1000 ? 5 : customer.ltv >= 500 ? 4 : 3,
            totalOrders: customer.totalOrders,
            totalSpent: customer.ltv,
            daysSinceLastOrder: customer.lastOrderDays,
            avgInterval: Math.round(365 / Math.max(customer.totalOrders, 1)),
            currentGap: customer.lastOrderDays
        }
    };
}

/**
 * Get mockup global statistics with slight randomization
 * @returns {Object} Global stats
 */
export function getMockupGlobalStats() {
    // Add slight variation to make it feel "live"
    const variance = () => 1 + (Math.random() - 0.5) * 0.02; // ±1%

    return {
        totalCustomers: Math.round(MOCKUP_GLOBAL_STATS.totalCustomers * variance()),
        activeCustomers: Math.round(MOCKUP_GLOBAL_STATS.activeCustomers * variance()),
        avgLTV: Math.round(MOCKUP_GLOBAL_STATS.avgLTV * variance() * 100) / 100,
        avgCPA: Math.round(MOCKUP_GLOBAL_STATS.avgCPA * variance() * 100) / 100,
        totalRevenue: Math.round(MOCKUP_GLOBAL_STATS.totalRevenue * variance() * 100) / 100,
        totalOrders: Math.round(MOCKUP_GLOBAL_STATS.totalOrders * variance()),
        avgOrderValue: Math.round(MOCKUP_GLOBAL_STATS.avgOrderValue * variance() * 100) / 100,
        marketingSpend: MOCKUP_GLOBAL_STATS.marketingSpend,
        trends: { ...MOCKUP_GLOBAL_STATS.trends },
        historicalData: generateMockupHistoricalData()
    };
}

/**
 * Check if a phone matches mockup patterns
 * Currently returns true for all phones (maps to random customer)
 * @param {string} phone - Phone number
 * @returns {boolean} Always true in current implementation
 */
export function isMockupPhone(phone) {
    return true; // All phones map to mockup customers
}

/**
 * Get list of all mockup customers (for debugging/admin)
 * @returns {Array} All mockup customer profiles
 */
export function getAllMockupCustomers() {
    return MOCKUP_CUSTOMERS.map(c => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        segment: c.segment,
        rfmScore: c.rfmScore
    }));
}
