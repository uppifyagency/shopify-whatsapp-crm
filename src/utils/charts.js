/**
 * ShopifyCRMDash - Chart Rendering Utilities
 * ===========================================
 * Chart.js wrapper for Customer Intelligence visualizations
 */

/**
 * Create LTV vs CPA dual-axis time series chart
 * @param {HTMLCanvasElement} canvas - Canvas element to render chart
 * @param {Object} data - Chart data with dates, ltv, and cpa arrays
 * @returns {Chart} Chart.js instance
 */
export function createLTVvsCPAChart(canvas, data) {
    const ctx = canvas.getContext('2d');

    // Extract and format data
    const dates = data.dates || [];
    const ltvData = data.ltv || [];
    const cpaData = data.cpa || [];

    // Glassmorphism theme colors
    const colors = {
        ltv: 'rgba(0, 168, 132, 1)', // Green accent
        ltvBackground: 'rgba(0, 168, 132, 0.1)',
        cpa: 'rgba(255, 167, 38, 1)', // Orange
        cpaBackground: 'rgba(255, 167, 38, 0.1)',
        grid: 'rgba(255, 255, 255, 0.1)',
        text: 'rgba(255, 255, 255, 0.7)'
    };

    const chartConfig = {
        type: 'line',
        data: {
            labels: dates,
            datasets: [
                {
                    label: 'LTV Medio (€)',
                    data: ltvData,
                    borderColor: colors.ltv,
                    backgroundColor: colors.ltvBackground,
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    yAxisID: 'y-ltv',
                    pointRadius: 3,
                    pointHoverRadius: 5,
                    pointBackgroundColor: colors.ltv,
                    pointBorderColor: '#fff',
                    pointBorderWidth: 1
                },
                {
                    label: 'CPA Medio (€)',
                    data: cpaData,
                    borderColor: colors.cpa,
                    backgroundColor: colors.cpaBackground,
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    yAxisID: 'y-cpa',
                    pointRadius: 3,
                    pointHoverRadius: 5,
                    pointBackgroundColor: colors.cpa,
                    pointBorderColor: '#fff',
                    pointBorderWidth: 1
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        color: colors.text,
                        font: {
                            family: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
                            size: 11
                        },
                        boxWidth: 12,
                        boxHeight: 12,
                        padding: 10,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    enabled: true,
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    backdropFilter: 'blur(12px)',
                    titleColor: '#fff',
                    bodyColor: colors.text,
                    borderColor: 'rgba(255, 255, 255, 0.2)',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: true,
                    callbacks: {
                        label: function (context) {
                            let label = context.dataset.label || '';
                            if (label) {
                                label += ': ';
                            }
                            label += '€' + context.parsed.y.toFixed(2);
                            return label;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        color: colors.grid,
                        drawBorder: false
                    },
                    ticks: {
                        color: colors.text,
                        font: {
                            family: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
                            size: 9
                        },
                        maxRotation: 45,
                        minRotation: 0
                    }
                },
                'y-ltv': {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    grid: {
                        color: colors.grid,
                        drawBorder: false
                    },
                    ticks: {
                        color: colors.ltv,
                        font: {
                            family: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
                            size: 9
                        },
                        callback: function (value) {
                            return '€' + value;
                        }
                    },
                    title: {
                        display: true,
                        text: 'LTV',
                        color: colors.ltv,
                        font: {
                            size: 10,
                            weight: 'bold'
                        }
                    }
                },
                'y-cpa': {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    grid: {
                        drawOnChartArea: false,
                        drawBorder: false
                    },
                    ticks: {
                        color: colors.cpa,
                        font: {
                            family: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
                            size: 9
                        },
                        callback: function (value) {
                            return '€' + value;
                        }
                    },
                    title: {
                        display: true,
                        text: 'CPA',
                        color: colors.cpa,
                        font: {
                            size: 10,
                            weight: 'bold'
                        }
                    }
                }
            },
            animation: {
                duration: 750,
                easing: 'easeInOutQuart'
            }
        }
    };

    // Create and return chart instance
    const chart = new Chart(ctx, chartConfig);
    return chart;
}

/**
 * Update existing chart with new data
 * @param {Chart} chart - Existing Chart.js instance
 * @param {Object} newData - New chart data
 */
export function updateChartData(chart, newData) {
    if (!chart || !newData) return;

    chart.data.labels = newData.dates || [];
    chart.data.datasets[0].data = newData.ltv || [];
    chart.data.datasets[1].data = newData.cpa || [];

    chart.update('active');
}

/**
 * Destroy chart instance and clean up
 * @param {Chart} chart - Chart.js instance to destroy
 */
export function destroyChart(chart) {
    if (chart) {
        chart.destroy();
    }
}

/**
 * Generate mock time series data for last 12 months
 * This is a fallback for when real data is not available yet
 * @returns {Object} Chart data with dates, ltv, and cpa
 */
export function generateMockTimeSeriesData() {
    const months = [];
    const ltvData = [];
    const cpaData = [];

    const now = new Date();
    for (let i = 11; i >= 0; i--) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthName = date.toLocaleDateString('it-IT', { month: 'short', year: '2-digit' });
        months.push(monthName);

        // Generate realistic trending data
        const baseLTV = 180 + (11 - i) * 5; // Gradual increase
        const baseCPA = 25 - (11 - i) * 0.5; // Gradual decrease

        ltvData.push(Math.round((baseLTV + Math.random() * 30) * 100) / 100);
        cpaData.push(Math.round((baseCPA + Math.random() * 5) * 100) / 100);
    }

    return {
        dates: months,
        ltv: ltvData,
        cpa: cpaData
    };
}

/**
 * Prepare time series data from analytics dashboard
 * Uses real historical data if available, falls back to mock with seed
 * @param {Object} analytics - Analytics dashboard response
 * @returns {Promise<Object>} Chart-ready data
 */
export async function prepareTimeSeriesFromAnalytics(analytics) {
    try {
        // Dynamic import to avoid circular dependencies in service worker
        const { getMonthlyAggregates, seedInitialData, getHistoricalStats } =
            await import(chrome.runtime.getURL('src/utils/historical-data.js'));

        // Check if we have historical data
        const stats = await getHistoricalStats();

        if (!stats.hasData || stats.monthsCovered < 2) {
            // Seed initial data based on current analytics
            console.log('[Charts] Seeding initial historical data...');
            await seedInitialData(analytics);
        }

        // Get aggregated monthly data
        const monthlyData = await getMonthlyAggregates();

        if (monthlyData.hasRealData && monthlyData.dates.length >= 2) {
            console.log(`[Charts] Using real historical data: ${monthlyData.dates.length} months`);
            return monthlyData;
        }

        // Fallback to mock if not enough data
        console.log('[Charts] Insufficient historical data, using mock');
        return generateMockTimeSeriesData();

    } catch (error) {
        console.warn('[Charts] Failed to load historical data, using mock:', error);
        return generateMockTimeSeriesData();
    }
}

/**
 * Synchronous version for content script (uses mock)
 * @param {Object} analytics - Analytics dashboard response
 * @returns {Object} Chart-ready data
 */
export function prepareTimeSeriesFromAnalyticsSync(analytics) {
    // Synchronous fallback for contexts where async isn't available
    return generateMockTimeSeriesData();
}
