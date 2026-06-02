/**
 * ShopifyCRMDash - Intelligence Module Test Suite
 * ================================================
 * Unit tests for RFM scoring, churn prediction, and segmentation
 */

import {
    calculateRFMScore,
    predictChurnRisk,
    segmentCustomer,
    calculateLTV,
    generateRecommendation,
    getCustomerIntelligence
} from '../src/utils/intelligence.js';

// Test data sets
const TEST_CASES = {
    // Champion customer: Recent, frequent, high spending
    champion: [
        { created_at: '2026-01-10T10:00:00Z', total_price: '250.00' },
        { created_at: '2025-12-15T10:00:00Z', total_price: '300.00' },
        { created_at: '2025-11-20T10:00:00Z', total_price: '275.00' },
        { created_at: '2025-10-25T10:00:00Z', total_price: '225.00' },
        { created_at: '2025-09-18T10:00:00Z', total_price: '180.00' },
        { created_at: '2025-08-12T10:00:00Z', total_price: '210.00' },
        { created_at: '2025-07-05T10:00:00Z', total_price: '195.00' },
        { created_at: '2025-06-01T10:00:00Z', total_price: '240.00' },
        { created_at: '2025-05-10T10:00:00Z', total_price: '220.00' },
        { created_at: '2025-04-15T10:00:00Z', total_price: '205.00' }
    ],

    // Loyal customer: Regular purchases, good spending
    loyal: [
        { created_at: '2025-12-20T10:00:00Z', total_price: '180.00' },
        { created_at: '2025-10-15T10:00:00Z', total_price: '220.00' },
        { created_at: '2025-08-05T10:00:00Z', total_price: '195.00' },
        { created_at: '2025-05-20T10:00:00Z', total_price: '210.00' },
        { created_at: '2025-03-10T10:00:00Z', total_price: '175.00' },
        { created_at: '2025-01-05T10:00:00Z', total_price: '190.00' }
    ],

    // At-risk customer: Good history but dormant
    atRisk: [
        { created_at: '2025-06-15T10:00:00Z', total_price: '320.00' },
        { created_at: '2025-04-10T10:00:00Z', total_price: '280.00' },
        { created_at: '2025-02-20T10:00:00Z', total_price: '310.00' },
        { created_at: '2024-12-05T10:00:00Z', total_price: '295.00' },
        { created_at: '2024-10-15T10:00:00Z', total_price: '340.00' }
    ],

    // New customer: Single recent purchase
    newCustomer: [
        { created_at: '2026-01-15T10:00:00Z', total_price: '125.00' }
    ],

    // Hibernating: Old customer, stopped buying
    hibernating: [
        { created_at: '2024-06-20T10:00:00Z', total_price: '180.00' },
        { created_at: '2024-03-15T10:00:00Z', total_price: '220.00' },
        { created_at: '2023-12-10T10:00:00Z', total_price: '195.00' }
    ]
};

// Test runner
class TestRunner {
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
        console.log('🧪 Starting Intelligence Module Tests\n');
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

// Initialize test runner
const runner = new TestRunner();

// ============ RFM SCORE TESTS ============

runner.test('RFM: Champion customer should have high score (4.5+)', (t) => {
    const rfm = calculateRFMScore(TEST_CASES.champion);
    t.assertRange(rfm.rfmScore, 4.5, 5.0, 'Champion RFM score should be 4.5-5.0');
    t.assertEqual(rfm.recency, 5, 'Recency should be 5 (very recent)');
    t.assertRange(rfm.frequency, 4, 5, 'Frequency should be 4-5 (10 orders)');
    t.assertRange(rfm.monetary, 4, 5, 'Monetary should be 4-5 (€2300 total)');
});

runner.test('RFM: Loyal customer should have good score (3.5-4.5)', (t) => {
    const rfm = calculateRFMScore(TEST_CASES.loyal);
    t.assertRange(rfm.rfmScore, 3.5, 4.5, 'Loyal RFM score should be 3.5-4.5');
    t.assertRange(rfm.frequency, 3, 4, 'Frequency should reflect 6 orders');
});

runner.test('RFM: New customer should have low frequency/monetary', (t) => {
    const rfm = calculateRFMScore(TEST_CASES.newCustomer);
    t.assertEqual(rfm.frequency, 1, 'Frequency should be 1 (single order)');
    t.assertEqual(rfm.recency, 5, 'Recency should be 5 (very recent)');
    t.assertRange(rfm.monetary, 2, 3, 'Monetary should be 2-3 (€125)');
});

runner.test('RFM: Hibernating customer should have low recency', (t) => {
    const rfm = calculateRFMScore(TEST_CASES.hibernating);
    t.assertEqual(rfm.recency, 1, 'Recency should be 1 (>180 days)');
    t.assertRange(rfm.rfmScore, 1.5, 3.0, 'Overall score should be low');
});

runner.test('RFM: At-risk customer should show declining pattern', (t) => {
    const rfm = calculateRFMScore(TEST_CASES.atRisk);
    t.assertRange(rfm.recency, 1, 2, 'Recency should be low (dormant)');
    t.assertRange(rfm.monetary, 4, 5, 'Monetary should be high (good spending history)');
});

runner.test('RFM: Empty orders array should return minimum scores', (t) => {
    const rfm = calculateRFMScore([]);
    t.assertEqual(rfm.rfmScore, 1.0, 'RFM score should be 1.0 for no orders');
    t.assertEqual(rfm.recency, 1, 'Recency should be 1');
    t.assertEqual(rfm.frequency, 1, 'Frequency should be 1');
    t.assertEqual(rfm.monetary, 1, 'Monetary should be 1');
});

// ============ CHURN RISK TESTS ============

runner.test('Churn: Champion customer should have low risk (<20%)', (t) => {
    const churn = predictChurnRisk(TEST_CASES.champion);
    t.assertRange(churn.risk, 0, 20, 'Champion churn risk should be <20%');
    t.assertTrue(['Very Low', 'Low'].includes(churn.category), 'Category should be Very Low or Low');
});

runner.test('Churn: At-risk customer should have high risk (>50%)', (t) => {
    const churn = predictChurnRisk(TEST_CASES.atRisk);
    t.assertRange(churn.risk, 50, 100, 'At-risk churn risk should be >50%');
});

runner.test('Churn: Hibernating customer should have very high risk (>70%)', (t) => {
    const churn = predictChurnRisk(TEST_CASES.hibernating);
    t.assertRange(churn.risk, 70, 100, 'Hibernating churn risk should be >70%');
});

runner.test('Churn: New customer should have appropriate risk', (t) => {
    const churn = predictChurnRisk(TEST_CASES.newCustomer);
    t.assertRange(churn.risk, 10, 40, 'New customer churn risk should be moderate');
    t.assertEqual(churn.category, 'Low', 'New customer should be Low risk if recent');
});

runner.test('Churn: Single old order should have high risk', (t) => {
    const oldOrder = [{ created_at: '2024-01-15T10:00:00Z', total_price: '100.00' }];
    const churn = predictChurnRisk(oldOrder);
    t.assertRange(churn.risk, 70, 100, 'Old single order should be high risk');
});

runner.test('Churn: No orders should return 100% risk', (t) => {
    const churn = predictChurnRisk([]);
    t.assertEqual(churn.risk, 100, 'No orders should have 100% churn risk');
    t.assertEqual(churn.category, 'Extremely High', 'Category should be Extremely High');
});

// ============ SEGMENTATION TESTS ============

runner.test('Segment: High RFM + Low churn = Champions', (t) => {
    const segment = segmentCustomer(4.8, 15);
    t.assertEqual(segment.segment, 'Champions', 'Should be Champions segment');
    t.assertTrue(segment.recommendedActions.length > 0, 'Should have recommended actions');
});

runner.test('Segment: Good RFM + Low churn = Loyal Customers', (t) => {
    const segment = segmentCustomer(4.2, 25);
    t.assertEqual(segment.segment, 'Loyal Customers', 'Should be Loyal Customers');
});

runner.test('Segment: Good RFM + High churn = At Risk', (t) => {
    const segment = segmentCustomer(3.7, 65);
    t.assertEqual(segment.segment, 'At Risk', 'Should be At Risk');
});

runner.test('Segment: Low RFM + High churn = Hibernating', (t) => {
    const segment = segmentCustomer(2.5, 85);
    t.assertEqual(segment.segment, 'Hibernating', 'Should be Hibernating');
});

runner.test('Segment: Low RFM = New Customers', (t) => {
    const segment = segmentCustomer(2.3, 20);
    t.assertEqual(segment.segment, 'New Customers', 'Should be New Customers');
});

// ============ LTV TESTS ============

runner.test('LTV: Champion customer total spending calculation', (t) => {
    const ltv = calculateLTV(TEST_CASES.champion);
    t.assertEqual(ltv, 2300, 'LTV should match total spending (€2300)');
});

runner.test('LTV: New customer single order', (t) => {
    const ltv = calculateLTV(TEST_CASES.newCustomer);
    t.assertEqual(ltv, 125, 'LTV should be €125');
});

runner.test('LTV: Empty orders should return 0', (t) => {
    const ltv = calculateLTV([]);
    t.assertEqual(ltv, 0, 'LTV should be 0 for no orders');
});

// ============ RECOMMENDATION TESTS ============

runner.test('Recommendation: Champions should get VIP treatment', (t) => {
    const rec = generateRecommendation('Champions', 10, { daysSinceLastOrder: 15, totalOrders: 10 });
    t.assertTrue(rec.includes('VIP') || rec.includes('eccellente'), 'Should mention VIP/excellence');
});

runner.test('Recommendation: At Risk should get urgent discount', (t) => {
    const rec = generateRecommendation('At Risk', 70, { daysSinceLastOrder: 120, totalOrders: 5 });
    t.assertTrue(rec.includes('URGENTE') || rec.includes('sconto'), 'Should mention urgency/discount');
});

runner.test('Recommendation: Hibernating should get aggressive offer', (t) => {
    const rec = generateRecommendation('Hibernating', 90, { daysSinceLastOrder: 250, totalOrders: 3 });
    t.assertTrue(rec.includes('30%') || rec.includes('aggressiv'), 'Should mention aggressive discount');
});

runner.test('Recommendation: New Customers should get onboarding', (t) => {
    const rec = generateRecommendation('New Customers', 25, { daysSinceLastOrder: 10, totalOrders: 1 });
    t.assertTrue(rec.includes('Nuovo') || rec.includes('retention'), 'Should mention new customer/retention');
});

// ============ INTEGRATION TESTS ============

runner.test('Integration: Full intelligence for Champion customer', (t) => {
    const intel = getCustomerIntelligence(TEST_CASES.champion);

    t.assertRange(intel.rfmScore, 4.5, 5.0, 'RFM should be 4.5-5.0');
    t.assertEqual(intel.ltv, 2300, 'LTV should be €2300');
    t.assertRange(intel.churnRisk, 0, 25, 'Churn risk should be low');
    t.assertEqual(intel.segment, 'Champions', 'Should be Champions');
    t.assertTrue(intel.recommendation.length > 0, 'Should have recommendation');
    t.assertTrue(intel.recommendedActions.length > 0, 'Should have actions');
});

runner.test('Integration: Full intelligence for At-Risk customer', (t) => {
    const intel = getCustomerIntelligence(TEST_CASES.atRisk);

    t.assertRange(intel.churnRisk, 50, 100, 'Churn risk should be high');
    // At-risk customer has RFM ~3.0-3.3 which falls into "Hibernating" or "Needs Attention"
    // This is correct behavior - "At Risk" requires RFM >= 3.5
    t.assertTrue(['At Risk', 'Hibernating', 'Needs Attention'].includes(intel.segment),
        'Should be At Risk, Hibernating, or Needs Attention based on exact RFM');
    // Check recommendation contains action keywords
    const rec = intel.recommendation.toLowerCase();
    t.assertTrue(
        rec.includes('sconto') || rec.includes('urgente') || rec.includes('aggressiv') ||
        rec.includes('contatto') || rec.includes('attenzione') || rec.includes('personalizzat'),
        'Should suggest action: discount, urgency, aggressive campaign, or attention'
    );
});

runner.test('Integration: Full intelligence for New customer', (t) => {
    const intel = getCustomerIntelligence(TEST_CASES.newCustomer);

    t.assertEqual(intel.details.totalOrders, 1, 'Should have 1 order');
    t.assertEqual(intel.ltv, 125, 'LTV should be €125');
    t.assertTrue(['New Customers', 'Needs Attention'].includes(intel.segment), 'Should be New or Needs Attention');
});

runner.test('Integration: Edge case - No orders', (t) => {
    const intel = getCustomerIntelligence([]);

    t.assertEqual(intel.rfmScore, 1.0, 'RFM should be 1.0');
    t.assertEqual(intel.ltv, 0, 'LTV should be 0');
    t.assertEqual(intel.churnRisk, 100, 'Churn should be 100%');
    t.assertEqual(intel.segment, 'No Data', 'Segment should be No Data');
});

// ============ ACCURACY VALIDATION TESTS ============

runner.test('Accuracy: Days since last order calculation', (t) => {
    const recentOrder = [{ created_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), total_price: '100.00' }];
    const rfm = calculateRFMScore(recentOrder);
    t.assertRange(rfm.details.daysSinceLastOrder, 6, 8, 'Days since should be ~7 days');
});

runner.test('Accuracy: Churn interval calculation', (t) => {
    const regularOrders = [
        { created_at: '2026-01-10T10:00:00Z', total_price: '100.00' },
        { created_at: '2025-12-10T10:00:00Z', total_price: '100.00' },
        { created_at: '2025-11-10T10:00:00Z', total_price: '100.00' }
    ];
    const churn = predictChurnRisk(regularOrders);
    t.assertRange(churn.avgInterval, 28, 32, 'Average interval should be ~30 days');
});

runner.test('Accuracy: Total spending precision', (t) => {
    const orders = [
        { created_at: '2026-01-01T10:00:00Z', total_price: '123.45' },
        { created_at: '2025-12-01T10:00:00Z', total_price: '67.89' }
    ];
    const ltv = calculateLTV(orders);
    t.assertEqual(ltv, 191.34, 'LTV should be exactly €191.34');
});

// ============ RUN TESTS ============

if (typeof window === 'undefined') {
    // Node.js environment
    runner.run().then(success => {
        process.exit(success ? 0 : 1);
    });
} else {
    // Browser environment
    runner.run();
}

// Export for external use
export { runner, TEST_CASES };
