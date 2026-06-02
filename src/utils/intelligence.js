/**
 * ShopifyCRMDash - Customer Intelligence Module
 * ==============================================
 * RFM Analysis, Churn Prediction, and Customer Segmentation
 */

/**
 * Calculate RFM Score for a customer based on order history
 * @param {Array} orders - Customer's order history
 * @returns {Object} RFM scores and overall score
 */
export function calculateRFMScore(orders) {
    if (!orders || orders.length === 0) {
        return {
            recency: 1,
            frequency: 1,
            monetary: 1,
            rfmScore: 1.0,
            details: {
                daysSinceLastOrder: Infinity,
                totalOrders: 0,
                totalSpent: 0
            }
        };
    }

    // Sort orders by date (most recent first)
    const sortedOrders = [...orders].sort((a, b) =>
        new Date(b.created_at) - new Date(a.created_at)
    );

    const now = new Date();
    const lastOrderDate = new Date(sortedOrders[0].created_at);
    const daysSinceLastOrder = Math.floor((now - lastOrderDate) / (1000 * 60 * 60 * 24));

    // RECENCY SCORE (1-5, higher = more recent)
    let recencyScore;
    if (daysSinceLastOrder <= 30) {
        recencyScore = 5;
    } else if (daysSinceLastOrder <= 60) {
        recencyScore = 4;
    } else if (daysSinceLastOrder <= 90) {
        recencyScore = 3;
    } else if (daysSinceLastOrder <= 180) {
        recencyScore = 2;
    } else {
        recencyScore = 1;
    }

    // FREQUENCY SCORE (1-5, higher = more orders)
    const totalOrders = orders.length;
    let frequencyScore;
    if (totalOrders >= 10) {
        frequencyScore = 5;
    } else if (totalOrders >= 7) {
        frequencyScore = 4;
    } else if (totalOrders >= 4) {
        frequencyScore = 3;
    } else if (totalOrders >= 2) {
        frequencyScore = 2;
    } else {
        frequencyScore = 1;
    }

    // MONETARY SCORE (1-5, higher = more spending)
    const totalSpent = orders.reduce((sum, order) => {
        return sum + parseFloat(order.total_price || 0);
    }, 0);

    let monetaryScore;
    if (totalSpent >= 1000) {
        monetaryScore = 5;
    } else if (totalSpent >= 500) {
        monetaryScore = 4;
    } else if (totalSpent >= 200) {
        monetaryScore = 3;
    } else if (totalSpent >= 50) {
        monetaryScore = 2;
    } else {
        monetaryScore = 1;
    }

    // Calculate weighted RFM score (average of R, F, M)
    // You can adjust weights here if needed (e.g., give more weight to Monetary)
    const rfmScore = (recencyScore + frequencyScore + monetaryScore) / 3;
    const roundedRFMScore = Math.round(rfmScore * 10) / 10; // Round to 1 decimal

    return {
        recency: recencyScore,
        frequency: frequencyScore,
        monetary: monetaryScore,
        rfmScore: roundedRFMScore,
        details: {
            daysSinceLastOrder,
            totalOrders,
            totalSpent: Math.round(totalSpent * 100) / 100
        }
    };
}

/**
 * Predict churn risk for a customer
 * @param {Array} orders - Customer's order history
 * @param {Date} lastOrderDate - Date of last order
 * @returns {Object} Churn risk percentage and category
 */
export function predictChurnRisk(orders, lastOrderDate = null) {
    if (!orders || orders.length === 0) {
        return {
            risk: 100,
            category: 'Extremely High',
            reason: 'No order history'
        };
    }

    if (orders.length === 1) {
        const now = new Date();
        const orderDate = new Date(orders[0].created_at);
        const daysSince = Math.floor((now - orderDate) / (1000 * 60 * 60 * 24));

        // Single order customer
        if (daysSince <= 30) {
            return { risk: 20, category: 'Low', reason: 'Recent first purchase' };
        } else if (daysSince <= 90) {
            return { risk: 50, category: 'Medium', reason: 'Waiting for second purchase' };
        } else {
            return { risk: 80, category: 'High', reason: 'No repeat purchase' };
        }
    }

    // Sort orders by date (oldest first for interval calculation)
    const sortedOrders = [...orders].sort((a, b) =>
        new Date(a.created_at) - new Date(b.created_at)
    );

    // Calculate average purchase interval
    const intervals = [];
    for (let i = 1; i < sortedOrders.length; i++) {
        const prevDate = new Date(sortedOrders[i - 1].created_at);
        const currDate = new Date(sortedOrders[i].created_at);
        const daysBetween = Math.floor((currDate - prevDate) / (1000 * 60 * 60 * 24));
        intervals.push(daysBetween);
    }

    const avgInterval = intervals.reduce((sum, val) => sum + val, 0) / intervals.length;

    // Calculate days since last order
    const now = new Date();
    const lastOrder = lastOrderDate ? new Date(lastOrderDate) : new Date(sortedOrders[sortedOrders.length - 1].created_at);
    const currentGap = Math.floor((now - lastOrder) / (1000 * 60 * 60 * 24));

    // Risk calculation: current gap vs expected interval
    // If current gap exceeds 1.5x avg interval, risk increases
    const expectedNextOrder = avgInterval * 1.5;
    let riskPercentage;

    if (currentGap < avgInterval) {
        // Still within normal interval
        riskPercentage = 10;
    } else if (currentGap < expectedNextOrder) {
        // Approaching risk threshold
        const ratio = currentGap / avgInterval;
        riskPercentage = Math.min(50, ratio * 30);
    } else {
        // Exceeded expected interval
        const ratio = currentGap / expectedNextOrder;
        riskPercentage = Math.min(100, 50 + (ratio * 30));
    }

    riskPercentage = Math.round(riskPercentage);

    // Categorize risk
    let category;
    if (riskPercentage < 20) {
        category = 'Very Low';
    } else if (riskPercentage < 40) {
        category = 'Low';
    } else if (riskPercentage < 60) {
        category = 'Medium';
    } else if (riskPercentage < 80) {
        category = 'High';
    } else {
        category = 'Extremely High';
    }

    return {
        risk: riskPercentage,
        category,
        avgInterval: Math.round(avgInterval),
        currentGap,
        reason: `Average order interval: ${Math.round(avgInterval)} days, current gap: ${currentGap} days`
    };
}

/**
 * Segment customer based on RFM score and churn risk
 * @param {number} rfmScore - Overall RFM score (1-5)
 * @param {number} churnRisk - Churn risk percentage (0-100)
 * @returns {Object} Customer segment and characteristics
 */
export function segmentCustomer(rfmScore, churnRisk) {
    let segment, description, actions;

    if (rfmScore >= 4.5 && churnRisk < 20) {
        segment = 'Champions';
        description = 'Best customers - High value, frequent, and recent';
        actions = [
            'Reward with exclusive benefits',
            'Early access to new products',
            'VIP customer service'
        ];
    } else if (rfmScore >= 4.0 && churnRisk < 30) {
        segment = 'Loyal Customers';
        description = 'Consistent high-value customers';
        actions = [
            'Upsell premium products',
            'Loyalty program rewards',
            'Personalized recommendations'
        ];
    } else if (rfmScore >= 3.5 && churnRisk >= 50) {
        segment = 'At Risk';
        description = 'Good customers showing signs of disengagement';
        actions = [
            'Send win-back campaign',
            'Offer special discount (15-20%)',
            'Survey to understand concerns'
        ];
    } else if (rfmScore >= 3.0 && churnRisk < 40) {
        segment = 'Potential Loyalists';
        description = 'Recent customers with potential for growth';
        actions = [
            'Encourage repeat purchase',
            'Send product education content',
            'Offer bundle deals'
        ];
    } else if (rfmScore < 3.0 && churnRisk >= 70) {
        segment = 'Hibernating';
        description = 'Past customers who stopped buying';
        actions = [
            'Aggressive re-engagement campaign',
            'Deep discount offer (25-30%)',
            'Remind them of past purchases'
        ];
    } else if (rfmScore < 2.5) {
        segment = 'New Customers';
        description = 'Recent first-time buyers';
        actions = [
            'Welcome series emails',
            'First-time buyer discount',
            'Product tutorials and support'
        ];
    } else {
        segment = 'Needs Attention';
        description = 'Below-average customers requiring nurturing';
        actions = [
            'Personalized outreach',
            'Limited-time offers',
            'Feedback request'
        ];
    }

    return {
        segment,
        description,
        recommendedActions: actions
    };
}

/**
 * Calculate customer Lifetime Value (LTV)
 * @param {Array} orders - Customer's order history
 * @returns {number} Total LTV
 */
export function calculateLTV(orders) {
    if (!orders || orders.length === 0) {
        return 0;
    }

    const totalSpent = orders.reduce((sum, order) => {
        return sum + parseFloat(order.total_price || 0);
    }, 0);

    return Math.round(totalSpent * 100) / 100;
}

/**
 * Generate strategic recommendation based on segment and churn risk
 * @param {string} segment - Customer segment
 * @param {number} churnRisk - Churn risk percentage
 * @param {Object} rfmDetails - RFM calculation details
 * @returns {string} Personalized recommendation
 */
export function generateRecommendation(segment, churnRisk, rfmDetails) {
    const { daysSinceLastOrder, totalOrders } = rfmDetails;

    // Champions
    if (segment === 'Champions') {
        return `Cliente VIP eccellente! Mantieni l'engagement con contenuti esclusivi e accesso anticipato ai nuovi prodotti.`;
    }

    // Loyal Customers
    if (segment === 'Loyal Customers') {
        return `Cliente fedele di alto valore. Proponi upsell e cross-sell con prodotti premium personalizzati.`;
    }

    // At Risk
    if (segment === 'At Risk') {
        if (daysSinceLastOrder > 90) {
            return `⚠️ URGENTE: Cliente di valore in fase dormiente (${daysSinceLastOrder} giorni). Invia subito uno sconto personalizzato del 20% per riattivarlo.`;
        } else {
            return `Cliente a rischio. Invia una campagna di re-engagement con offerta speciale del 15% entro 7 giorni.`;
        }
    }

    // Potential Loyalists
    if (segment === 'Potential Loyalists') {
        return `Cliente promettente! Incoraggia il secondo/terzo acquisto con bundle deals o contenuti educativi sui prodotti.`;
    }

    // Hibernating
    if (segment === 'Hibernating') {
        return `Cliente inattivo da molto tempo. Ultima chance: sconto aggressivo del 30% + spedizione gratuita per recuperarlo.`;
    }

    // New Customers
    if (segment === 'New Customers') {
        if (totalOrders === 1) {
            return `Nuovo cliente! Concentrati sulla retention: invia email di benvenuto e sconto del 10% sul secondo ordine.`;
        } else {
            return `Cliente recente in fase di onboarding. Fornisci supporto proattivo e tutorial sui prodotti acquistati.`;
        }
    }

    // Needs Attention (fallback)
    return `Cliente richiede attenzione personalizzata. Contatto diretto consigliato per capire le esigenze e offrire soluzioni su misura.`;
}

/**
 * Get complete customer intelligence analysis
 * Combines all intelligence functions for a comprehensive profile
 * @param {Array} orders - Customer's order history
 * @returns {Object} Complete intelligence profile
 */
export function getCustomerIntelligence(orders) {
    if (!orders || orders.length === 0) {
        return {
            rfmScore: 1.0,
            ltv: 0,
            churnRisk: 100,
            segment: 'No Data',
            recommendation: 'No order history available',
            details: {
                recency: 1,
                frequency: 1,
                monetary: 1,
                totalOrders: 0,
                totalSpent: 0,
                daysSinceLastOrder: Infinity
            }
        };
    }

    // Calculate all metrics
    const rfm = calculateRFMScore(orders);
    const ltv = calculateLTV(orders);
    const churn = predictChurnRisk(orders);
    const segmentation = segmentCustomer(rfm.rfmScore, churn.risk);
    const recommendation = generateRecommendation(
        segmentation.segment,
        churn.risk,
        rfm.details
    );

    return {
        rfmScore: rfm.rfmScore,
        ltv,
        churnRisk: churn.risk,
        churnCategory: churn.category,
        segment: segmentation.segment,
        segmentDescription: segmentation.description,
        recommendedActions: segmentation.recommendedActions,
        recommendation,
        details: {
            recency: rfm.recency,
            frequency: rfm.frequency,
            monetary: rfm.monetary,
            totalOrders: rfm.details.totalOrders,
            totalSpent: rfm.details.totalSpent,
            daysSinceLastOrder: rfm.details.daysSinceLastOrder,
            avgInterval: churn.avgInterval,
            currentGap: churn.currentGap
        }
    };
}
