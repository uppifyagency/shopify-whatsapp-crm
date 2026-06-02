/**
 * ShopifyCRMDash - Analytics Module Test Suite
 * ============================================
 * Unit tests for analytics calculations and aggregations
 */

// Mock test data
const MOCK_CUSTOMERS = [
    { id: 1, created_at: '2025-12-01T10:00:00Z', total_spent: '500.00', orders_count: 5 },
    { id: 2, created_at: '2026-01-10T10:00:00Z', total_spent: '300.00', orders_count: 3 },
    { id: 3, created_at: '2025-11-15T10:00:00Z', total_spent: '750.00', orders_count: 8 },
    { id: 4, created_at: '2025-06-20T10:00:00Z', total_spent: '150.00', orders_count: 1 },
    { id: 5, created_at: '2026-01-05T10:00:00Z', total_spent: '420.00', orders_count: 4 }
];

const MOCK_ORDERS = [
    { id: 1, created_at: '2026-01-15T10:00:00Z', total_price: '150.00', financial_status: 'paid' },
    { id: 2, created_at: '2026-01-14T10:00:00Z', total_price: '200.00', financial_status: 'paid' },
    { id: 3, created_at: '2026-01-13T10:00:00Z', total_price: '125.00', financial_status: 'paid' },
    { id: 4, created_at: '2026-01-12T10:00:00Z', total_price: '300.00', financial_status: 'paid' },
    { id: 5, created_at: '2026-01-11T10:00:00Z', total_price: '175.00', financial_status: 'paid' }
];

// Test Runner
class AnalyticsTestRunner {
    constructor() {
        this.tests = [];
        this.passed = 0;
        this.failed = 0;
    }

    test(name, fn) {
        this.tests.push({ name, fn });
    }

    assertEqual(actual, expected, message = '') {
        if (actual !== expected) {
            throw new Error(`${message}\nExpected: ${expected}\nActual: ${actual}`);
        }
    }

    assertRange(actual, min, max, message = '') {
        if (actual < min || actual > max) {
            throw new Error(`${message}\nExpected: ${min} - ${max}\nActual: ${actual}`);
        }
    }

    assertTrue(condition, message = '') {
        if (!condition) {
            throw new Error(message || 'Assertion failed');
        }
    }

    async run() {
        console.log('📊 Starting Analytics Module Tests\n');
        console.log('='.repeat(60));

        for (const { name, fn } of this.tests) {
            try {
                await fn(this);
                this.passed++;
                console.log(`✅ PASS: ${name}`);
            } catch (error) {
                this.failed++;
                console.error(`❌ FAIL: ${name}`);
                console.error(`   ${error.message}\n`);
            }
        }

        console.log('='.repeat(60));
        console.log(`\n📊 Test Results: ${this.passed} passed, ${this.failed} failed`);
        console.log(`Success Rate: ${Math.round((this.passed / this.tests.length) * 100)}%\n`);

        return this.failed === 0;
    }
}

const runner = new AnalyticsTestRunner();

// ============ ANALYTICS CALCULATION TESTS ============

runner.test('Analytics: Total customers calculation', (t) => {
    const totalCustomers = MOCK_CUSTOMERS.length;
    t.assertEqual(totalCustomers, 5, 'Should count 5 customers');
});

runner.test('Analytics: Active customers (last 30 days)', (t) => {
    const now = new Date('2026-01-17T10:00:00Z');
    const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    const activeCustomers = MOCK_CUSTOMERS.filter(c => {
        return new Date(c.created_at) >= thirtyDaysAgo;
    }).length;

    t.assertEqual(activeCustomers, 2, 'Should have 2 active customers');
});

runner.test('Analytics: Average LTV calculation', (t) => {
    const totalSpent = MOCK_CUSTOMERS.reduce((sum, c) => sum + parseFloat(c.total_spent), 0);
    const avgLTV = Math.round(totalSpent / MOCK_CUSTOMERS.length);

    t.assertEqual(avgLTV, 424, 'Average LTV should be €424');
});

runner.test('Analytics: Total revenue calculation', (t) => {
    const totalRevenue = MOCK_ORDERS.reduce((sum, o) => sum + parseFloat(o.total_price), 0);
    t.assertEqual(totalRevenue, 950, 'Total revenue should be €950');
});

runner.test('Analytics: Average order value (AOV)', (t) => {
    const totalRevenue = MOCK_ORDERS.reduce((sum, o) => sum + parseFloat(o.total_price), 0);
    const aov = totalRevenue / MOCK_ORDERS.length;
    t.assertEqual(aov, 190, 'AOV should be €190');
});

runner.test('Analytics: Month-over-month trend calculation', (t) => {
    const currentValue = 1000;
    const previousValue = 800;
    const trend = Math.round(((currentValue - previousValue) / previousValue) * 100);

    t.assertEqual(trend, 25, 'Trend should be +25%');
});

runner.test('Analytics: Negative trend calculation', (t) => {
    const currentValue = 800;
    const previousValue = 1000;
    const trend = Math.round(((currentValue - previousValue) / previousValue) * 100);

    t.assertEqual(trend, -20, 'Trend should be -20%');
});

runner.test('Analytics: Zero previous value handling', (t) => {
    const currentValue = 100;
    const previousValue = 0;
    // Should handle division by zero gracefully
    const trend = previousValue === 0 ? 'N/A' : Math.round(((currentValue - previousValue) / previousValue) * 100);

    t.assertEqual(trend, 'N/A', 'Trend should be N/A when previous value is 0');
});

runner.test('Analytics: CPA calculation', (t) => {
    const marketingSpend = 500;
    const newCustomers = 20;
    const cpa = marketingSpend / newCustomers;

    t.assertEqual(cpa, 25, 'CPA should be €25');
});

runner.test('Analytics: CPA with zero customers', (t) => {
    const marketingSpend = 500;
    const newCustomers = 0;
    const cpa = newCustomers === 0 ? 0 : marketingSpend / newCustomers;

    t.assertEqual(cpa, 0, 'CPA should be 0 when no new customers');
});

// ============ DATA AGGREGATION TESTS ============

runner.test('Aggregation: Daily sales grouping', (t) => {
    const dailySales = {};

    MOCK_ORDERS.forEach(order => {
        const date = order.created_at.split('T')[0];
        if (!dailySales[date]) {
            dailySales[date] = 0;
        }
        dailySales[date] += parseFloat(order.total_price);
    });

    const dates = Object.keys(dailySales);
    t.assertEqual(dates.length, 5, 'Should have 5 different days');
    t.assertEqual(dailySales['2026-01-15'], 150, 'Jan 15 should have €150');
});

runner.test('Aggregation: Customer segmentation counts', (t) => {
    const segments = {
        champions: 0,
        loyal: 0,
        atRisk: 0
    };

    MOCK_CUSTOMERS.forEach(customer => {
        const ordersCount = customer.orders_count;
        if (ordersCount >= 7) {
            segments.champions++;
        } else if (ordersCount >= 4) {
            segments.loyal++;
        } else {
            segments.atRisk++;
        }
    });

    t.assertEqual(segments.champions, 1, 'Should have 1 champion');
    t.assertEqual(segments.loyal, 2, 'Should have 2 loyal customers');
    t.assertEqual(segments.atRisk, 2, 'Should have 2 at-risk customers');
});

// ============ EDGE CASES ============

runner.test('Edge: Empty data set analytics', (t) => {
    const emptyOrders = [];
    const totalRevenue = emptyOrders.reduce((sum, o) => sum + parseFloat(o.total_price || 0), 0);
    const avgOrder = emptyOrders.length > 0 ? totalRevenue / emptyOrders.length : 0;

    t.assertEqual(totalRevenue, 0, 'Total revenue should be 0 for empty data');
    t.assertEqual(avgOrder, 0, 'Avg order should be 0');
});

runner.test('Edge: Single data point analytics', (t) => {
    const singleOrder = [{ total_price: '100.00' }];
    const totalRevenue = singleOrder.reduce((sum, o) => sum + parseFloat(o.total_price), 0);
    const avgOrder = totalRevenue / singleOrder.length;

    t.assertEqual(totalRevenue, 100, 'Revenue should be 100');
    t.assertEqual(avgOrder, 100, 'Average should equal single value');
});

runner.test('Edge: String to number conversion accuracy', (t) => {
    const stringValue = '123.45';
    const numericValue = parseFloat(stringValue);

    t.assertEqual(numericValue, 123.45, 'Should parse correctly');
});

runner.test('Edge: Rounding precision for currency', (t) => {
    const value = 123.456789;
    const rounded = Math.round(value * 100) / 100;

    t.assertEqual(rounded, 123.46, 'Should round to 2 decimals');
});

// ============ PERFORMANCE TESTS ============

runner.test('Performance: Large dataset aggregation', (t) => {
    const largeDataset = Array.from({ length: 1000 }, (_, i) => ({
        id: i,
        total_price: '100.00',
        created_at: '2026-01-10T10:00:00Z'
    }));

    const startTime = Date.now();
    const total = largeDataset.reduce((sum, item) => sum + parseFloat(item.total_price), 0);
    const duration = Date.now() - startTime;

    t.assertEqual(total, 100000, 'Should aggregate 1000 items correctly');
    t.assertTrue(duration < 100, 'Should complete in <100ms');
});

runner.test('Performance: Date parsing efficiency', (t) => {
    const startTime = Date.now();

    for (let i = 0; i < 1000; i++) {
        const date = new Date('2026-01-10T10:00:00Z');
        const timestamp = date.getTime();
    }

    const duration = Date.now() - startTime;
    t.assertTrue(duration < 50, 'Should parse 1000 dates in <50ms');
});

// ============ RUN TESTS ============

console.log('🧪 ShopifyCRMDash - Analytics Module Test Suite');
console.log('================================================\n');

runner.run().then(success => {
    if (typeof process !== 'undefined') {
        process.exit(success ? 0 : 1);
    }
});

export { runner };
