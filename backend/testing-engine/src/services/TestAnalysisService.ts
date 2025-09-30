import {
    LoadTestResults,
    LoadTestRun,
    TestSummary,
    TestMetrics,
    EndpointResult,
    ThroughputPoint,
    PercentileData
} from '../types/loadTest';
import { logger } from '../utils/logger';

export interface TestComparison {
    baseline: LoadTestRun;
    current: LoadTestRun;
    comparison: ComparisonResult;
}

export interface ComparisonResult {
    summary: SummaryComparison;
    endpoints: EndpointComparison[];
    recommendations: string[];
    regressions: RegressionAlert[];
    improvements: ImprovementAlert[];
}

export interface SummaryComparison {
    totalRequests: MetricComparison;
    avgLatency: MetricComparison;
    p95Latency: MetricComparison;
    p99Latency: MetricComparison;
    throughput: MetricComparison;
    errorRate: MetricComparison;
}

export interface EndpointComparison {
    path: string;
    method: string;
    avgLatency: MetricComparison;
    p95Latency: MetricComparison;
    throughput: MetricComparison;
    errorRate: MetricComparison;
}

export interface MetricComparison {
    baseline: number;
    current: number;
    change: number;
    changePercent: number;
    trend: 'improved' | 'degraded' | 'stable';
    significance: 'high' | 'medium' | 'low';
}

export interface RegressionAlert {
    metric: string;
    endpoint?: string;
    severity: 'critical' | 'warning' | 'info';
    message: string;
    baseline: number;
    current: number;
    changePercent: number;
}

export interface ImprovementAlert {
    metric: string;
    endpoint?: string;
    message: string;
    baseline: number;
    current: number;
    changePercent: number;
}

export interface TestReport {
    testRun: LoadTestRun;
    analysis: TestAnalysis;
    visualizations: TestVisualizations;
    exportFormats: ExportFormat[];
    comparison?: TestComparison;
}

export interface TestAnalysis {
    performanceScore: number;
    bottlenecks: Bottleneck[];
    recommendations: Recommendation[];
    thresholdAnalysis: ThresholdAnalysis;
    trendAnalysis?: TrendAnalysis;
}

export interface Bottleneck {
    type: 'latency' | 'throughput' | 'errors' | 'resource';
    severity: 'critical' | 'high' | 'medium' | 'low';
    description: string;
    affectedEndpoints: string[];
    suggestedActions: string[];
    impact: string;
}

export interface Recommendation {
    category: 'performance' | 'reliability' | 'scalability' | 'configuration';
    priority: 'high' | 'medium' | 'low';
    title: string;
    description: string;
    expectedImpact: string;
    implementationEffort: 'low' | 'medium' | 'high';
}

export interface ThresholdAnalysis {
    passed: number;
    failed: number;
    totalThresholds: number;
    passRate: number;
    criticalFailures: string[];
    warnings: string[];
}

export interface TrendAnalysis {
    direction: 'improving' | 'degrading' | 'stable';
    confidence: number;
    keyMetrics: {
        latency: TrendMetric;
        throughput: TrendMetric;
        errorRate: TrendMetric;
    };
}

export interface TrendMetric {
    trend: 'up' | 'down' | 'stable';
    changeRate: number;
    confidence: number;
}

export interface TestVisualizations {
    charts: ChartData[];
    tables: TableData[];
    metrics: MetricCard[];
}

export interface ChartData {
    id: string;
    type: 'line' | 'bar' | 'pie' | 'scatter' | 'heatmap';
    title: string;
    description: string;
    data: any;
    config: ChartConfig;
}

export interface TableData {
    id: string;
    title: string;
    headers: string[];
    rows: any[][];
    sortable: boolean;
    filterable: boolean;
}

export interface MetricCard {
    id: string;
    title: string;
    value: number | string;
    unit?: string;
    trend?: 'up' | 'down' | 'stable';
    trendValue?: number;
    status: 'good' | 'warning' | 'critical';
    description?: string;
}

export interface ChartConfig {
    xAxis?: string;
    yAxis?: string;
    colors?: string[];
    showLegend?: boolean;
    showGrid?: boolean;
    responsive?: boolean;
}

export interface ExportFormat {
    format: 'pdf' | 'html' | 'json' | 'csv' | 'xlsx';
    url: string;
    size: number;
    generatedAt: Date;
}

export class TestAnalysisService {

    async analyzeTestResults(testRun: LoadTestRun): Promise<TestAnalysis> {
        if (!testRun.results) {
            throw new Error('Test results are required for analysis');
        }

        logger.info(`Analyzing test results for ${testRun.id}`);

        const performanceScore = this.calculatePerformanceScore(testRun.results);
        const bottlenecks = this.identifyBottlenecks(testRun.results);
        const recommendations = this.generateRecommendations(testRun.results, bottlenecks);
        const thresholdAnalysis = this.analyzeThresholds(testRun.results);
        const trendAnalysis = await this.analyzeTrends(testRun);

        return {
            performanceScore,
            bottlenecks,
            recommendations,
            thresholdAnalysis,
            trendAnalysis
        };
    }

    async analyzeTrends(testRun: LoadTestRun): Promise<TrendAnalysis> {
        // Get historical test results for the same project and environment
        const historicalTests = await this.getHistoricalTests(testRun.projectId, testRun.environment, 10);

        if (historicalTests.length < 2) {
            return {
                direction: 'stable',
                confidence: 0,
                keyMetrics: {
                    latency: { trend: 'stable', changeRate: 0, confidence: 0 },
                    throughput: { trend: 'stable', changeRate: 0, confidence: 0 },
                    errorRate: { trend: 'stable', changeRate: 0, confidence: 0 }
                }
            };
        }

        const latencyTrend = this.calculateMetricTrend(
            historicalTests.map(t => t.results?.summary.avgLatency || 0)
        );
        const throughputTrend = this.calculateMetricTrend(
            historicalTests.map(t => t.results?.summary.throughput || 0)
        );
        const errorRateTrend = this.calculateMetricTrend(
            historicalTests.map(t => t.results?.summary.errorRate || 0)
        );

        // Determine overall direction based on key metrics
        const overallDirection = this.determineOverallTrend(latencyTrend, throughputTrend, errorRateTrend);
        const overallConfidence = (latencyTrend.confidence + throughputTrend.confidence + errorRateTrend.confidence) / 3;

        return {
            direction: overallDirection,
            confidence: overallConfidence,
            keyMetrics: {
                latency: latencyTrend,
                throughput: throughputTrend,
                errorRate: errorRateTrend
            }
        };
    }

    private calculateMetricTrend(values: number[]): TrendMetric {
        if (values.length < 2) {
            return { trend: 'stable', changeRate: 0, confidence: 0 };
        }

        // Calculate linear regression to determine trend
        const n = values.length;
        const x = Array.from({ length: n }, (_, i) => i);
        const y = values;

        const sumX = x.reduce((a, b) => a + b, 0);
        const sumY = y.reduce((a, b) => a + b, 0);
        const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
        const sumXX = x.reduce((sum, xi) => sum + xi * xi, 0);

        const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
        const intercept = (sumY - slope * sumX) / n;

        // Calculate R-squared for confidence
        const yMean = sumY / n;
        const ssTotal = y.reduce((sum, yi) => sum + Math.pow(yi - yMean, 2), 0);
        const ssRes = y.reduce((sum, yi, i) => {
            const predicted = slope * x[i] + intercept;
            return sum + Math.pow(yi - predicted, 2);
        }, 0);
        const rSquared = 1 - (ssRes / ssTotal);

        // Determine trend direction
        const changeRate = Math.abs(slope);
        const threshold = Math.abs(yMean * 0.05); // 5% threshold

        let trend: 'up' | 'down' | 'stable';
        if (Math.abs(slope) < threshold) {
            trend = 'stable';
        } else {
            trend = slope > 0 ? 'up' : 'down';
        }

        return {
            trend,
            changeRate,
            confidence: Math.max(0, Math.min(1, rSquared))
        };
    }

    private determineOverallTrend(latency: TrendMetric, throughput: TrendMetric, errorRate: TrendMetric): 'improving' | 'degrading' | 'stable' {
        // Weight the metrics: latency and error rate degrading is bad, throughput increasing is good
        let score = 0;

        // Latency trend (lower is better)
        if (latency.trend === 'down') score += latency.confidence;
        else if (latency.trend === 'up') score -= latency.confidence;

        // Throughput trend (higher is better)
        if (throughput.trend === 'up') score += throughput.confidence;
        else if (throughput.trend === 'down') score -= throughput.confidence;

        // Error rate trend (lower is better)
        if (errorRate.trend === 'down') score += errorRate.confidence;
        else if (errorRate.trend === 'up') score -= errorRate.confidence;

        if (score > 0.3) return 'improving';
        if (score < -0.3) return 'degrading';
        return 'stable';
    }

    private async getHistoricalTests(projectId: string, environment: string, limit: number): Promise<LoadTestRun[]> {
        // This would typically query a database for historical test results
        // For now, return empty array as placeholder
        logger.info(`Getting historical tests for project ${projectId}, environment ${environment}`);
        return [];
    }

    async compareTestResults(baseline: LoadTestRun, current: LoadTestRun): Promise<TestComparison> {
        if (!baseline.results || !current.results) {
            throw new Error('Both test runs must have results for comparison');
        }

        logger.info(`Comparing test results: ${baseline.id} vs ${current.id}`);

        const summaryComparison = this.compareSummaries(baseline.results.summary, current.results.summary);
        const endpointComparisons = this.compareEndpoints(baseline.results.endpointResults, current.results.endpointResults);
        const regressions = this.identifyRegressions(summaryComparison, endpointComparisons);
        const improvements = this.identifyImprovements(summaryComparison, endpointComparisons);
        const recommendations = this.generateComparisonRecommendations(regressions, improvements);

        return {
            baseline,
            current,
            comparison: {
                summary: summaryComparison,
                endpoints: endpointComparisons,
                recommendations,
                regressions,
                improvements
            }
        };
    }

    async compareWithHistoricalBaseline(testRun: LoadTestRun, baselineType: 'last' | 'best' | 'average' = 'last'): Promise<TestComparison | null> {
        const historicalTests = await this.getHistoricalTests(testRun.projectId, testRun.environment, 10);

        if (historicalTests.length === 0) {
            logger.info(`No historical tests found for comparison`);
            return null;
        }

        let baseline: LoadTestRun;

        switch (baselineType) {
            case 'best':
                baseline = this.findBestPerformingTest(historicalTests);
                break;
            case 'average':
                baseline = this.createAverageBaseline(historicalTests, testRun.projectId, testRun.environment);
                break;
            case 'last':
            default:
                baseline = historicalTests[0]; // Most recent
                break;
        }

        return this.compareTestResults(baseline, testRun);
    }

    private findBestPerformingTest(tests: LoadTestRun[]): LoadTestRun {
        return tests.reduce((best, current) => {
            if (!current.results || !best.results) return best;

            const currentScore = this.calculatePerformanceScore(current.results);
            const bestScore = this.calculatePerformanceScore(best.results);

            return currentScore > bestScore ? current : best;
        });
    }

    private createAverageBaseline(tests: LoadTestRun[], projectId: string, environment: string): LoadTestRun {
        const validTests = tests.filter(t => t.results);

        if (validTests.length === 0) {
            throw new Error('No valid tests for average baseline');
        }

        // Calculate average metrics
        const avgSummary: TestSummary = {
            totalRequests: this.average(validTests.map(t => t.results!.summary.totalRequests)),
            successfulRequests: this.average(validTests.map(t => t.results!.summary.successfulRequests)),
            failedRequests: this.average(validTests.map(t => t.results!.summary.failedRequests)),
            avgLatency: this.average(validTests.map(t => t.results!.summary.avgLatency)),
            p95Latency: this.average(validTests.map(t => t.results!.summary.p95Latency)),
            p99Latency: this.average(validTests.map(t => t.results!.summary.p99Latency)),
            minLatency: this.average(validTests.map(t => t.results!.summary.minLatency)),
            maxLatency: this.average(validTests.map(t => t.results!.summary.maxLatency)),
            throughput: this.average(validTests.map(t => t.results!.summary.throughput)),
            errorRate: this.average(validTests.map(t => t.results!.summary.errorRate)),
            duration: this.average(validTests.map(t => t.results!.summary.duration)),
            virtualUsers: this.average(validTests.map(t => t.results!.summary.virtualUsers))
        };

        // Create synthetic baseline test
        return {
            id: `baseline-average-${Date.now()}`,
            projectId,
            environment,
            configuration: validTests[0].configuration, // Use first test's config
            status: 'completed',
            startTime: new Date(),
            endTime: new Date(),
            results: {
                summary: avgSummary,
                metrics: validTests[0].results!.metrics, // Use first test's detailed metrics
                endpointResults: this.averageEndpointResults(validTests),
                thresholdResults: []
            },
            createdAt: new Date(),
            updatedAt: new Date()
        };
    }

    private average(numbers: number[]): number {
        return numbers.reduce((sum, num) => sum + num, 0) / numbers.length;
    }

    private averageEndpointResults(tests: LoadTestRun[]): EndpointResult[] {
        const endpointMap = new Map<string, EndpointResult[]>();

        // Group endpoints by path and method
        tests.forEach(test => {
            test.results!.endpointResults.forEach(endpoint => {
                const key = `${endpoint.method}:${endpoint.path}`;
                if (!endpointMap.has(key)) {
                    endpointMap.set(key, []);
                }
                endpointMap.get(key)!.push(endpoint);
            });
        });

        // Calculate averages for each endpoint
        const averagedEndpoints: EndpointResult[] = [];
        endpointMap.forEach((endpoints, key) => {
            const [method, path] = key.split(':');
            averagedEndpoints.push({
                path,
                method,
                totalRequests: this.average(endpoints.map(ep => ep.totalRequests)),
                successfulRequests: this.average(endpoints.map(ep => ep.successfulRequests)),
                failedRequests: this.average(endpoints.map(ep => ep.failedRequests)),
                avgLatency: this.average(endpoints.map(ep => ep.avgLatency)),
                p95Latency: this.average(endpoints.map(ep => ep.p95Latency)),
                p99Latency: this.average(endpoints.map(ep => ep.p99Latency)),
                throughput: this.average(endpoints.map(ep => ep.throughput)),
                errorRate: this.average(endpoints.map(ep => ep.errorRate)),
                statusCodeDistribution: endpoints[0].statusCodeDistribution // Use first endpoint's distribution
            });
        });

        return averagedEndpoints;
    }

    async generateTestReport(testRun: LoadTestRun, includeComparison?: LoadTestRun): Promise<TestReport> {
        const analysis = await this.analyzeTestResults(testRun);
        const visualizations = this.generateVisualizations(testRun);

        // Add comparison analysis if provided
        let comparisonAnalysis = null;
        if (includeComparison) {
            comparisonAnalysis = await this.compareTestResults(includeComparison, testRun);
        }

        // Generate export formats with estimated sizes
        const exportFormats: ExportFormat[] = [
            {
                format: 'pdf',
                url: `/api/v1/reports/${testRun.id}/export/pdf`,
                size: this.estimateReportSize(testRun, 'pdf'),
                generatedAt: new Date()
            },
            {
                format: 'html',
                url: `/api/v1/reports/${testRun.id}/export/html`,
                size: this.estimateReportSize(testRun, 'html'),
                generatedAt: new Date()
            },
            {
                format: 'json',
                url: `/api/v1/reports/${testRun.id}/export/json`,
                size: this.estimateReportSize(testRun, 'json'),
                generatedAt: new Date()
            },
            {
                format: 'csv',
                url: `/api/v1/reports/${testRun.id}/export/csv`,
                size: this.estimateReportSize(testRun, 'csv'),
                generatedAt: new Date()
            },
            {
                format: 'xlsx',
                url: `/api/v1/reports/${testRun.id}/export/xlsx`,
                size: this.estimateReportSize(testRun, 'xlsx'),
                generatedAt: new Date()
            }
        ];

        return {
            testRun,
            analysis,
            visualizations,
            exportFormats,
            comparison: comparisonAnalysis
        };
    }

    private estimateReportSize(testRun: LoadTestRun, format: string): number {
        if (!testRun.results) return 0;

        const baseSize = {
            pdf: 150000,    // ~150KB base
            html: 50000,    // ~50KB base
            json: 25000,    // ~25KB base
            csv: 10000,     // ~10KB base
            xlsx: 30000     // ~30KB base
        };

        const endpointMultiplier = testRun.results.endpointResults.length * 1000;
        const metricsMultiplier = testRun.results.metrics.throughputOverTime.length * 100;

        return (baseSize[format as keyof typeof baseSize] || 25000) + endpointMultiplier + metricsMultiplier;
    }

    generateAdvancedCSVReport(report: TestReport): string {
        const lines: string[] = [];
        const testRun = report.testRun;
        const analysis = report.analysis;

        // Report header with metadata
        lines.push('# Servitor Load Test Report');
        lines.push(`# Generated: ${new Date().toISOString()}`);
        lines.push(`# Test ID: ${testRun.id}`);
        lines.push(`# Project: ${testRun.projectId}`);
        lines.push(`# Environment: ${testRun.environment}`);
        lines.push('');

        // Executive summary
        lines.push('## Executive Summary');
        lines.push('Metric,Value,Unit,Status');
        lines.push(`Performance Score,${analysis.performanceScore},/100,${this.getScoreStatus(analysis.performanceScore)}`);
        lines.push(`Total Requests,${testRun.results!.summary.totalRequests.toLocaleString()},requests,info`);
        lines.push(`Success Rate,${((testRun.results!.summary.successfulRequests / testRun.results!.summary.totalRequests) * 100).toFixed(2)},%,${this.getSuccessRateStatus(testRun.results!.summary)}`);
        lines.push(`Average Latency,${testRun.results!.summary.avgLatency.toFixed(2)},ms,${this.getLatencyStatus(testRun.results!.summary.avgLatency)}`);
        lines.push(`P95 Latency,${testRun.results!.summary.p95Latency.toFixed(2)},ms,${this.getLatencyStatus(testRun.results!.summary.p95Latency)}`);
        lines.push(`Throughput,${testRun.results!.summary.throughput.toFixed(2)},req/s,${this.getThroughputStatus(testRun.results!.summary.throughput)}`);
        lines.push(`Error Rate,${testRun.results!.summary.errorRate.toFixed(2)},%,${this.getErrorRateStatus(testRun.results!.summary.errorRate)}`);
        lines.push('');

        // Detailed endpoint results
        lines.push('## Endpoint Performance');
        lines.push('Path,Method,Total Requests,Successful,Failed,Avg Latency (ms),P95 Latency (ms),P99 Latency (ms),Throughput (req/s),Error Rate (%),Status');
        testRun.results!.endpointResults.forEach(endpoint => {
            const status = this.getEndpointStatus(endpoint);
            lines.push([
                endpoint.path,
                endpoint.method,
                endpoint.totalRequests,
                endpoint.successfulRequests,
                endpoint.failedRequests,
                endpoint.avgLatency.toFixed(2),
                endpoint.p95Latency.toFixed(2),
                endpoint.p99Latency.toFixed(2),
                endpoint.throughput.toFixed(2),
                endpoint.errorRate.toFixed(2),
                status
            ].join(','));
        });
        lines.push('');

        // Latency distribution
        lines.push('## Latency Distribution');
        lines.push('Range,Request Count,Percentage');
        const totalRequests = testRun.results!.summary.totalRequests;
        Object.entries(testRun.results!.metrics.latencyDistribution).forEach(([range, count]) => {
            const percentage = ((count / totalRequests) * 100).toFixed(2);
            lines.push(`${range},${count},${percentage}%`);
        });
        lines.push('');

        // Bottlenecks
        if (analysis.bottlenecks.length > 0) {
            lines.push('## Identified Bottlenecks');
            lines.push('Type,Severity,Description,Impact,Affected Endpoints');
            analysis.bottlenecks.forEach(bottleneck => {
                lines.push([
                    bottleneck.type,
                    bottleneck.severity,
                    `"${bottleneck.description}"`,
                    `"${bottleneck.impact}"`,
                    `"${bottleneck.affectedEndpoints.join('; ')}"`
                ].join(','));
            });
            lines.push('');
        }

        // Recommendations
        if (analysis.recommendations.length > 0) {
            lines.push('## Recommendations');
            lines.push('Priority,Category,Title,Description,Expected Impact,Implementation Effort');
            analysis.recommendations.forEach(rec => {
                lines.push([
                    rec.priority,
                    rec.category,
                    `"${rec.title}"`,
                    `"${rec.description}"`,
                    `"${rec.expectedImpact}"`,
                    rec.implementationEffort
                ].join(','));
            });
            lines.push('');
        }

        // Threshold results
        if (testRun.results!.thresholdResults.length > 0) {
            lines.push('## Threshold Results');
            lines.push('Metric,Threshold,Actual,Status,Description');
            testRun.results!.thresholdResults.forEach(threshold => {
                lines.push([
                    threshold.metric,
                    threshold.threshold,
                    threshold.actual.toFixed(2),
                    threshold.passed ? 'PASS' : 'FAIL',
                    `"${threshold.description}"`
                ].join(','));
            });
            lines.push('');
        }

        // Comparison data if available
        if (report.comparison) {
            lines.push('## Performance Comparison');
            lines.push('Metric,Baseline,Current,Change,Change %,Trend,Significance');
            Object.entries(report.comparison.comparison.summary).forEach(([metric, comparison]) => {
                lines.push([
                    metric,
                    comparison.baseline.toFixed(2),
                    comparison.current.toFixed(2),
                    comparison.change.toFixed(2),
                    comparison.changePercent.toFixed(2),
                    comparison.trend,
                    comparison.significance
                ].join(','));
            });
        }

        return lines.join('\n');
    }

    private getScoreStatus(score: number): string {
        if (score >= 90) return 'excellent';
        if (score >= 80) return 'good';
        if (score >= 70) return 'fair';
        if (score >= 60) return 'poor';
        return 'critical';
    }

    private getSuccessRateStatus(summary: TestSummary): string {
        const successRate = (summary.successfulRequests / summary.totalRequests) * 100;
        if (successRate >= 99.5) return 'excellent';
        if (successRate >= 99) return 'good';
        if (successRate >= 95) return 'fair';
        if (successRate >= 90) return 'poor';
        return 'critical';
    }

    private getLatencyStatus(latency: number): string {
        if (latency <= 100) return 'excellent';
        if (latency <= 300) return 'good';
        if (latency <= 500) return 'fair';
        if (latency <= 1000) return 'poor';
        return 'critical';
    }

    private getThroughputStatus(throughput: number): string {
        if (throughput >= 1000) return 'excellent';
        if (throughput >= 500) return 'good';
        if (throughput >= 100) return 'fair';
        if (throughput >= 50) return 'poor';
        return 'critical';
    }

    private getErrorRateStatus(errorRate: number): string {
        if (errorRate === 0) return 'excellent';
        if (errorRate <= 1) return 'good';
        if (errorRate <= 5) return 'fair';
        if (errorRate <= 10) return 'poor';
        return 'critical';
    }

    private getEndpointStatus(endpoint: EndpointResult): string {
        let score = 100;

        if (endpoint.errorRate > 0) score -= endpoint.errorRate * 10;
        if (endpoint.avgLatency > 500) score -= (endpoint.avgLatency - 500) / 50;
        if (endpoint.p95Latency > 1000) score -= (endpoint.p95Latency - 1000) / 100;

        if (score >= 90) return 'excellent';
        if (score >= 80) return 'good';
        if (score >= 70) return 'fair';
        if (score >= 60) return 'poor';
        return 'critical';
    }

    private calculatePerformanceScore(results: LoadTestResults): number {
        const { summary, thresholdResults } = results;

        // Advanced scoring algorithm with weighted metrics
        const weights = {
            errorRate: 0.3,      // 30% weight - most critical
            latency: 0.25,       // 25% weight - user experience
            throughput: 0.2,     // 20% weight - capacity
            consistency: 0.15,   // 15% weight - reliability
            thresholds: 0.1      // 10% weight - compliance
        };

        let scores = {
            errorRate: this.calculateErrorRateScore(summary.errorRate),
            latency: this.calculateLatencyScore(summary),
            throughput: this.calculateThroughputScore(summary.throughput),
            consistency: this.calculateConsistencyScore(results),
            thresholds: this.calculateThresholdScore(thresholdResults)
        };

        // Calculate weighted average
        const weightedScore = Object.entries(weights).reduce((total, [metric, weight]) => {
            return total + (scores[metric as keyof typeof scores] * weight);
        }, 0);

        return Math.max(0, Math.min(100, Math.round(weightedScore)));
    }

    private calculateErrorRateScore(errorRate: number): number {
        // Exponential penalty for error rates
        if (errorRate === 0) return 100;
        if (errorRate <= 1) return 95;
        if (errorRate <= 2) return 85;
        if (errorRate <= 5) return 70;
        if (errorRate <= 10) return 40;
        if (errorRate <= 20) return 20;
        return 0;
    }

    private calculateLatencyScore(summary: TestSummary): number {
        const { avgLatency, p95Latency, p99Latency } = summary;

        // Score based on percentile performance
        let score = 100;

        // Average latency scoring
        if (avgLatency > 100) score -= Math.min(20, (avgLatency - 100) / 50);
        if (avgLatency > 500) score -= Math.min(15, (avgLatency - 500) / 100);
        if (avgLatency > 1000) score -= Math.min(15, (avgLatency - 1000) / 200);

        // P95 latency scoring (more important for user experience)
        if (p95Latency > 200) score -= Math.min(25, (p95Latency - 200) / 80);
        if (p95Latency > 1000) score -= Math.min(20, (p95Latency - 1000) / 200);
        if (p95Latency > 2000) score -= Math.min(15, (p95Latency - 2000) / 500);

        // P99 latency penalty for tail latency
        if (p99Latency > 500) score -= Math.min(10, (p99Latency - 500) / 200);
        if (p99Latency > 5000) score -= Math.min(10, (p99Latency - 5000) / 1000);

        return Math.max(0, score);
    }

    private calculateThroughputScore(throughput: number): number {
        // Logarithmic scoring for throughput
        if (throughput >= 1000) return 100;
        if (throughput >= 500) return 95;
        if (throughput >= 200) return 90;
        if (throughput >= 100) return 85;
        if (throughput >= 50) return 75;
        if (throughput >= 20) return 60;
        if (throughput >= 10) return 40;
        if (throughput >= 5) return 25;
        if (throughput >= 1) return 10;
        return 0;
    }

    private calculateConsistencyScore(results: LoadTestResults): number {
        const { summary, metrics } = results;

        // Calculate coefficient of variation for latency consistency
        const latencyCV = this.calculateLatencyVariability(metrics);

        // Calculate throughput stability
        const throughputStability = this.calculateThroughputStability(metrics.throughputOverTime);

        // Calculate error distribution consistency
        const errorConsistency = this.calculateErrorConsistency(results.endpointResults);

        // Weighted average of consistency metrics
        const consistencyScore = (latencyCV * 0.4) + (throughputStability * 0.4) + (errorConsistency * 0.2);

        return Math.max(0, Math.min(100, consistencyScore));
    }

    private calculateLatencyVariability(metrics: TestMetrics): number {
        // Use latency distribution to calculate variability
        const distribution = metrics.latencyDistribution;
        const total = Object.values(distribution).reduce((sum, count) => sum + count, 0);

        if (total === 0) return 100;

        // Calculate weighted variance based on latency ranges
        const ranges = {
            '0-10ms': 5,
            '10-50ms': 30,
            '50-100ms': 75,
            '100-500ms': 300,
            '500ms-1s': 750,
            '1s-5s': 3000,
            '5s+': 7500
        };

        let weightedSum = 0;
        let weightedSumSquares = 0;

        Object.entries(distribution).forEach(([range, count]) => {
            const weight = ranges[range as keyof typeof ranges];
            const proportion = count / total;
            weightedSum += weight * proportion;
            weightedSumSquares += weight * weight * proportion;
        });

        const variance = weightedSumSquares - (weightedSum * weightedSum);
        const cv = Math.sqrt(variance) / weightedSum;

        // Convert CV to score (lower CV = higher score)
        return Math.max(0, 100 - (cv * 20));
    }

    private calculateThroughputStability(throughputPoints: ThroughputPoint[]): number {
        if (throughputPoints.length < 2) return 100;

        const values = throughputPoints.map(p => p.requestsPerSecond);
        const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
        const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
        const cv = Math.sqrt(variance) / mean;

        // Convert CV to score (lower CV = higher score)
        return Math.max(0, 100 - (cv * 50));
    }

    private calculateErrorConsistency(endpointResults: EndpointResult[]): number {
        if (endpointResults.length === 0) return 100;

        const errorRates = endpointResults.map(ep => ep.errorRate);
        const maxErrorRate = Math.max(...errorRates);
        const minErrorRate = Math.min(...errorRates);
        const errorRateRange = maxErrorRate - minErrorRate;

        // Lower range = higher consistency
        return Math.max(0, 100 - (errorRateRange * 2));
    }

    private calculateThresholdScore(thresholdResults: ThresholdResult[]): number {
        if (thresholdResults.length === 0) return 100;

        const passed = thresholdResults.filter(t => t.passed).length;
        const total = thresholdResults.length;

        return (passed / total) * 100;
    }

    private identifyBottlenecks(results: LoadTestResults): Bottleneck[] {
        const bottlenecks: Bottleneck[] = [];
        const { summary, endpointResults } = results;

        // High error rate bottleneck
        if (summary.errorRate > 10) {
            const affectedEndpoints = endpointResults
                .filter(ep => ep.errorRate > 10)
                .map(ep => `${ep.method} ${ep.path}`);

            bottlenecks.push({
                type: 'errors',
                severity: summary.errorRate > 25 ? 'critical' : 'high',
                description: `High error rate detected: ${summary.errorRate.toFixed(2)}%`,
                affectedEndpoints,
                suggestedActions: [
                    'Review server logs for error patterns',
                    'Check database connection pool settings',
                    'Verify API endpoint implementations',
                    'Monitor server resource utilization'
                ],
                impact: 'Reduced system reliability and user experience'
            });
        }

        // High latency bottleneck
        if (summary.p95Latency > 2000) {
            const slowEndpoints = endpointResults
                .filter(ep => ep.p95Latency > 2000)
                .map(ep => `${ep.method} ${ep.path}`);

            bottlenecks.push({
                type: 'latency',
                severity: summary.p95Latency > 5000 ? 'critical' : 'high',
                description: `High response times detected: P95 = ${summary.p95Latency.toFixed(0)}ms`,
                affectedEndpoints: slowEndpoints,
                suggestedActions: [
                    'Optimize database queries',
                    'Implement caching strategies',
                    'Review algorithm complexity',
                    'Scale server resources',
                    'Add connection pooling'
                ],
                impact: 'Poor user experience and potential timeouts'
            });
        }

        // Low throughput bottleneck
        if (summary.throughput < 10) {
            bottlenecks.push({
                type: 'throughput',
                severity: summary.throughput < 5 ? 'critical' : 'medium',
                description: `Low throughput detected: ${summary.throughput.toFixed(2)} req/s`,
                affectedEndpoints: ['All endpoints'],
                suggestedActions: [
                    'Increase server capacity',
                    'Optimize application code',
                    'Review database performance',
                    'Implement load balancing',
                    'Check network bandwidth'
                ],
                impact: 'Limited system capacity and scalability'
            });
        }

        return bottlenecks;
    }

    private generateRecommendations(results: LoadTestResults, bottlenecks: Bottleneck[]): Recommendation[] {
        const recommendations: Recommendation[] = [];
        const { summary } = results;

        // Performance recommendations
        if (summary.p95Latency > 1000) {
            recommendations.push({
                category: 'performance',
                priority: 'high',
                title: 'Optimize Response Times',
                description: 'Response times are above acceptable thresholds. Consider implementing caching, optimizing database queries, and reviewing algorithm efficiency.',
                expectedImpact: 'Reduce P95 latency by 30-50%',
                implementationEffort: 'medium'
            });
        }

        // Reliability recommendations
        if (summary.errorRate > 5) {
            recommendations.push({
                category: 'reliability',
                priority: 'critical',
                title: 'Reduce Error Rate',
                description: 'Error rate is above acceptable levels. Investigate error patterns, implement proper error handling, and add monitoring.',
                expectedImpact: 'Reduce error rate to <2%',
                implementationEffort: 'high'
            });
        }

        // Scalability recommendations
        if (summary.throughput < 50) {
            recommendations.push({
                category: 'scalability',
                priority: 'medium',
                title: 'Improve System Throughput',
                description: 'System throughput is below expected levels. Consider horizontal scaling, load balancing, and resource optimization.',
                expectedImpact: 'Increase throughput by 2-3x',
                implementationEffort: 'high'
            });
        }

        // Configuration recommendations
        if (bottlenecks.some(b => b.type === 'resource')) {
            recommendations.push({
                category: 'configuration',
                priority: 'medium',
                title: 'Optimize Resource Configuration',
                description: 'Resource bottlenecks detected. Review server configuration, connection pools, and memory allocation.',
                expectedImpact: 'Improve resource utilization by 20-30%',
                implementationEffort: 'low'
            });
        }

        return recommendations;
    }

    private analyzeThresholds(results: LoadTestResults): ThresholdAnalysis {
        const { thresholdResults } = results;

        const passed = thresholdResults.filter(t => t.passed).length;
        const failed = thresholdResults.filter(t => !t.passed).length;
        const total = thresholdResults.length;
        const passRate = total > 0 ? (passed / total) * 100 : 100;

        const criticalFailures = thresholdResults
            .filter(t => !t.passed && (t.metric.includes('error') || t.actual > t.threshold * 2))
            .map(t => `${t.metric}: ${t.actual} > ${t.threshold}`);

        const warnings = thresholdResults
            .filter(t => !t.passed && !criticalFailures.includes(`${t.metric}: ${t.actual} > ${t.threshold}`))
            .map(t => `${t.metric}: ${t.actual} > ${t.threshold}`);

        return {
            passed,
            failed,
            totalThresholds: total,
            passRate,
            criticalFailures,
            warnings
        };
    }

    private compareSummaries(baseline: TestSummary, current: TestSummary): SummaryComparison {
        return {
            totalRequests: this.compareMetric(baseline.totalRequests, current.totalRequests, 'higher'),
            avgLatency: this.compareMetric(baseline.avgLatency, current.avgLatency, 'lower'),
            p95Latency: this.compareMetric(baseline.p95Latency, current.p95Latency, 'lower'),
            p99Latency: this.compareMetric(baseline.p99Latency, current.p99Latency, 'lower'),
            throughput: this.compareMetric(baseline.throughput, current.throughput, 'higher'),
            errorRate: this.compareMetric(baseline.errorRate, current.errorRate, 'lower')
        };
    }

    private compareEndpoints(baseline: EndpointResult[], current: EndpointResult[]): EndpointComparison[] {
        const comparisons: EndpointComparison[] = [];

        for (const currentEndpoint of current) {
            const baselineEndpoint = baseline.find(
                ep => ep.path === currentEndpoint.path && ep.method === currentEndpoint.method
            );

            if (baselineEndpoint) {
                comparisons.push({
                    path: currentEndpoint.path,
                    method: currentEndpoint.method,
                    avgLatency: this.compareMetric(baselineEndpoint.avgLatency, currentEndpoint.avgLatency, 'lower'),
                    p95Latency: this.compareMetric(baselineEndpoint.p95Latency, currentEndpoint.p95Latency, 'lower'),
                    throughput: this.compareMetric(baselineEndpoint.throughput, currentEndpoint.throughput, 'higher'),
                    errorRate: this.compareMetric(baselineEndpoint.errorRate, currentEndpoint.errorRate, 'lower')
                });
            }
        }

        return comparisons;
    }

    private compareMetric(baseline: number, current: number, betterDirection: 'higher' | 'lower'): MetricComparison {
        const change = current - baseline;
        const changePercent = baseline !== 0 ? (change / baseline) * 100 : 0;

        let trend: 'improved' | 'degraded' | 'stable';
        if (Math.abs(changePercent) < 5) {
            trend = 'stable';
        } else if (betterDirection === 'higher') {
            trend = change > 0 ? 'improved' : 'degraded';
        } else {
            trend = change < 0 ? 'improved' : 'degraded';
        }

        const significance: 'high' | 'medium' | 'low' =
            Math.abs(changePercent) > 20 ? 'high' :
                Math.abs(changePercent) > 10 ? 'medium' : 'low';

        return {
            baseline,
            current,
            change,
            changePercent,
            trend,
            significance
        };
    }

    private identifyRegressions(summary: SummaryComparison, endpoints: EndpointComparison[]): RegressionAlert[] {
        const regressions: RegressionAlert[] = [];

        // Check summary regressions
        Object.entries(summary).forEach(([metric, comparison]) => {
            if (comparison.trend === 'degraded' && comparison.significance !== 'low') {
                regressions.push({
                    metric,
                    severity: comparison.significance === 'high' ? 'critical' : 'warning',
                    message: `${metric} has degraded by ${Math.abs(comparison.changePercent).toFixed(1)}%`,
                    baseline: comparison.baseline,
                    current: comparison.current,
                    changePercent: comparison.changePercent
                });
            }
        });

        // Check endpoint regressions
        endpoints.forEach(endpoint => {
            Object.entries(endpoint).forEach(([metric, comparison]) => {
                if (typeof comparison === 'object' && comparison.trend === 'degraded' && comparison.significance === 'high') {
                    regressions.push({
                        metric,
                        endpoint: `${endpoint.method} ${endpoint.path}`,
                        severity: 'warning',
                        message: `${metric} for ${endpoint.method} ${endpoint.path} has degraded by ${Math.abs(comparison.changePercent).toFixed(1)}%`,
                        baseline: comparison.baseline,
                        current: comparison.current,
                        changePercent: comparison.changePercent
                    });
                }
            });
        });

        return regressions;
    }

    private identifyImprovements(summary: SummaryComparison, endpoints: EndpointComparison[]): ImprovementAlert[] {
        const improvements: ImprovementAlert[] = [];

        // Check summary improvements
        Object.entries(summary).forEach(([metric, comparison]) => {
            if (comparison.trend === 'improved' && comparison.significance !== 'low') {
                improvements.push({
                    metric,
                    message: `${metric} has improved by ${Math.abs(comparison.changePercent).toFixed(1)}%`,
                    baseline: comparison.baseline,
                    current: comparison.current,
                    changePercent: comparison.changePercent
                });
            }
        });

        return improvements;
    }

    private generateComparisonRecommendations(regressions: RegressionAlert[], improvements: ImprovementAlert[]): string[] {
        const recommendations: string[] = [];

        if (regressions.length > 0) {
            recommendations.push('Investigate performance regressions and consider rolling back recent changes');

            const criticalRegressions = regressions.filter(r => r.severity === 'critical');
            if (criticalRegressions.length > 0) {
                recommendations.push('Address critical performance regressions immediately');
            }
        }

        if (improvements.length > 0) {
            recommendations.push('Document and maintain the changes that led to performance improvements');
        }

        if (regressions.length === 0 && improvements.length > 0) {
            recommendations.push('Consider this release as a performance improvement baseline');
        }

        return recommendations;
    }

    private generateVisualizations(testRun: LoadTestRun): TestVisualizations {
        if (!testRun.results) {
            throw new Error('Test results are required for visualizations');
        }

        const charts = this.generateCharts(testRun.results);
        const tables = this.generateTables(testRun.results);
        const metrics = this.generateMetricCards(testRun.results);

        return {
            charts,
            tables,
            metrics
        };
    }

    private generateCharts(results: LoadTestResults): ChartData[] {
        const charts: ChartData[] = [];

        // Throughput over time chart
        if (results.metrics.throughputOverTime.length > 0) {
            charts.push({
                id: 'throughput-over-time',
                type: 'line',
                title: 'Throughput Over Time',
                description: 'Shows how request throughput changed during the test',
                data: {
                    labels: results.metrics.throughputOverTime.map(point =>
                        new Date(point.timestamp).toLocaleTimeString()
                    ),
                    datasets: [{
                        label: 'Requests per Second',
                        data: results.metrics.throughputOverTime.map(point => point.requestsPerSecond),
                        borderColor: '#3b82f6',
                        backgroundColor: 'rgba(59, 130, 246, 0.1)',
                        fill: true
                    }, {
                        label: 'Virtual Users',
                        data: results.metrics.throughputOverTime.map(point => point.virtualUsers),
                        borderColor: '#10b981',
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        yAxisID: 'y1'
                    }]
                },
                config: {
                    xAxis: 'Time',
                    yAxis: 'Requests/sec',
                    showLegend: true,
                    showGrid: true,
                    responsive: true
                }
            });
        }

        // Response time percentiles chart
        if (results.metrics.responseTimePercentiles.length > 0) {
            charts.push({
                id: 'response-time-percentiles',
                type: 'line',
                title: 'Response Time Percentiles',
                description: 'Response time distribution across different percentiles',
                data: {
                    labels: results.metrics.responseTimePercentiles.map(p => `P${p.percentile}`),
                    datasets: [{
                        label: 'Response Time (ms)',
                        data: results.metrics.responseTimePercentiles.map(p => p.latency),
                        borderColor: '#f59e0b',
                        backgroundColor: 'rgba(245, 158, 11, 0.1)',
                        fill: true
                    }]
                },
                config: {
                    xAxis: 'Percentile',
                    yAxis: 'Latency (ms)',
                    showLegend: false,
                    showGrid: true,
                    responsive: true
                }
            });
        }

        // Latency distribution histogram
        charts.push({
            id: 'latency-distribution',
            type: 'bar',
            title: 'Latency Distribution',
            description: 'Distribution of response times across different ranges',
            data: {
                labels: Object.keys(results.metrics.latencyDistribution),
                datasets: [{
                    label: 'Request Count',
                    data: Object.values(results.metrics.latencyDistribution),
                    backgroundColor: [
                        '#10b981', '#34d399', '#fbbf24', '#f59e0b', '#ef4444', '#dc2626', '#991b1b'
                    ]
                }]
            },
            config: {
                xAxis: 'Latency Range',
                yAxis: 'Request Count',
                showLegend: false,
                showGrid: true,
                responsive: true
            }
        });

        // Endpoint performance comparison
        if (results.endpointResults.length > 1) {
            charts.push({
                id: 'endpoint-performance',
                type: 'bar',
                title: 'Endpoint Performance Comparison',
                description: 'Average response time comparison across endpoints',
                data: {
                    labels: results.endpointResults.map(ep => `${ep.method} ${ep.path}`),
                    datasets: [{
                        label: 'Avg Latency (ms)',
                        data: results.endpointResults.map(ep => ep.avgLatency),
                        backgroundColor: 'rgba(59, 130, 246, 0.6)',
                        borderColor: '#3b82f6',
                        borderWidth: 1
                    }, {
                        label: 'P95 Latency (ms)',
                        data: results.endpointResults.map(ep => ep.p95Latency),
                        backgroundColor: 'rgba(245, 158, 11, 0.6)',
                        borderColor: '#f59e0b',
                        borderWidth: 1
                    }]
                },
                config: {
                    xAxis: 'Endpoint',
                    yAxis: 'Latency (ms)',
                    showLegend: true,
                    showGrid: true,
                    responsive: true
                }
            });
        }

        // Error rate by endpoint
        const endpointsWithErrors = results.endpointResults.filter(ep => ep.errorRate > 0);
        if (endpointsWithErrors.length > 0) {
            charts.push({
                id: 'error-rate-by-endpoint',
                type: 'bar',
                title: 'Error Rate by Endpoint',
                description: 'Error rates across different endpoints',
                data: {
                    labels: endpointsWithErrors.map(ep => `${ep.method} ${ep.path}`),
                    datasets: [{
                        label: 'Error Rate (%)',
                        data: endpointsWithErrors.map(ep => ep.errorRate),
                        backgroundColor: endpointsWithErrors.map(ep =>
                            ep.errorRate > 10 ? '#dc2626' :
                                ep.errorRate > 5 ? '#f59e0b' : '#fbbf24'
                        )
                    }]
                },
                config: {
                    xAxis: 'Endpoint',
                    yAxis: 'Error Rate (%)',
                    showLegend: false,
                    showGrid: true,
                    responsive: true
                }
            });
        }

        // Error distribution pie chart
        if (Object.keys(results.metrics.errorDistribution).length > 0) {
            const errorData = Object.entries(results.metrics.errorDistribution)
                .map(([code, data]: [string, any]) => ({
                    label: `HTTP ${code}`,
                    count: data.count,
                    percentage: data.percentage
                }))
                .sort((a, b) => b.count - a.count);

            charts.push({
                id: 'error-distribution',
                type: 'pie',
                title: 'Error Distribution',
                description: 'Breakdown of different error types by HTTP status code',
                data: {
                    labels: errorData.map(item => item.label),
                    datasets: [{
                        data: errorData.map(item => item.count),
                        backgroundColor: [
                            '#ef4444', '#f97316', '#eab308', '#84cc16', '#06b6d4',
                            '#8b5cf6', '#ec4899', '#6b7280', '#374151'
                        ]
                    }]
                },
                config: {
                    showLegend: true,
                    responsive: true
                }
            });
        }

        // Performance heatmap (if we have time-series data)
        if (results.metrics.throughputOverTime.length > 10) {
            const heatmapData = this.generatePerformanceHeatmap(results.metrics.throughputOverTime);
            charts.push({
                id: 'performance-heatmap',
                type: 'heatmap',
                title: 'Performance Heatmap',
                description: 'Performance intensity over time periods',
                data: heatmapData,
                config: {
                    xAxis: 'Time Period',
                    yAxis: 'Performance Level',
                    showLegend: true,
                    responsive: true
                }
            });
        }

        return charts;
    }

    private generatePerformanceHeatmap(throughputData: ThroughputPoint[]): any {
        // Group data into time buckets and performance levels
        const bucketSize = Math.max(1, Math.floor(throughputData.length / 20)); // 20 time buckets
        const buckets: any[] = [];

        for (let i = 0; i < throughputData.length; i += bucketSize) {
            const bucket = throughputData.slice(i, i + bucketSize);
            const avgThroughput = bucket.reduce((sum, point) => sum + point.requestsPerSecond, 0) / bucket.length;
            const timeLabel = new Date(bucket[0].timestamp).toLocaleTimeString();

            buckets.push({
                x: timeLabel,
                y: 'Throughput',
                v: avgThroughput
            });
        }

        return {
            datasets: [{
                label: 'Performance Intensity',
                data: buckets,
                backgroundColor: function (context: any) {
                    const value = context.parsed.v;
                    const max = Math.max(...buckets.map(b => b.v));
                    const intensity = value / max;
                    return `rgba(59, 130, 246, ${intensity})`;
                }
            }]
        };
    }

    private generateTables(results: LoadTestResults): TableData[] {
        const tables: TableData[] = [];

        // Endpoint performance table
        tables.push({
            id: 'endpoint-performance',
            title: 'Endpoint Performance Summary',
            headers: ['Endpoint', 'Method', 'Requests', 'Avg Latency (ms)', 'P95 Latency (ms)', 'Error Rate (%)', 'Throughput (req/s)'],
            rows: results.endpointResults.map(endpoint => [
                endpoint.path,
                endpoint.method,
                endpoint.totalRequests,
                Math.round(endpoint.avgLatency),
                Math.round(endpoint.p95Latency),
                endpoint.errorRate.toFixed(2),
                endpoint.throughput.toFixed(2)
            ]),
            sortable: true,
            filterable: true
        });

        // Threshold results table
        if (results.thresholdResults.length > 0) {
            tables.push({
                id: 'threshold-results',
                title: 'Threshold Results',
                headers: ['Metric', 'Threshold', 'Actual', 'Status', 'Description'],
                rows: results.thresholdResults.map(threshold => [
                    threshold.metric,
                    threshold.threshold,
                    threshold.actual.toFixed(2),
                    threshold.passed ? 'PASS' : 'FAIL',
                    threshold.description
                ]),
                sortable: true,
                filterable: true
            });
        }

        return tables;
    }

    private generateMetricCards(results: LoadTestResults): MetricCard[] {
        const { summary } = results;

        return [
            {
                id: 'total-requests',
                title: 'Total Requests',
                value: summary.totalRequests.toLocaleString(),
                status: 'good',
                description: 'Total number of requests sent during the test'
            },
            {
                id: 'avg-latency',
                title: 'Average Latency',
                value: Math.round(summary.avgLatency),
                unit: 'ms',
                status: summary.avgLatency > 1000 ? 'critical' : summary.avgLatency > 500 ? 'warning' : 'good',
                description: 'Average response time across all requests'
            },
            {
                id: 'p95-latency',
                title: 'P95 Latency',
                value: Math.round(summary.p95Latency),
                unit: 'ms',
                status: summary.p95Latency > 2000 ? 'critical' : summary.p95Latency > 1000 ? 'warning' : 'good',
                description: '95th percentile response time'
            },
            {
                id: 'throughput',
                title: 'Throughput',
                value: summary.throughput.toFixed(1),
                unit: 'req/s',
                status: summary.throughput < 10 ? 'critical' : summary.throughput < 50 ? 'warning' : 'good',
                description: 'Requests processed per second'
            },
            {
                id: 'error-rate',
                title: 'Error Rate',
                value: summary.errorRate.toFixed(2),
                unit: '%',
                status: summary.errorRate > 10 ? 'critical' : summary.errorRate > 5 ? 'warning' : 'good',
                description: 'Percentage of failed requests'
            },
            {
                id: 'virtual-users',
                title: 'Virtual Users',
                value: summary.virtualUsers,
                status: 'good',
                description: 'Number of concurrent virtual users'
            }
        ];
    }
}