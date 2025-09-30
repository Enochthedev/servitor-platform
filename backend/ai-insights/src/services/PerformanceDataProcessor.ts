import { PerformanceMetrics, ProcessedMetrics, EndpointMetrics } from '../types/analysis';
import { logger } from '../utils/logger';

export interface StatisticalSummary {
    mean: number;
    median: number;
    p95: number;
    p99: number;
    min: number;
    max: number;
    stdDev: number;
}

export interface TimeSeriesPoint {
    timestamp: Date;
    value: number;
}

export interface AggregatedMetrics {
    hourly: TimeSeriesPoint[];
    daily: TimeSeriesPoint[];
    weekly: TimeSeriesPoint[];
}

export class PerformanceDataProcessor {
    /**
     * Process raw performance metrics into structured analysis data
     */
    static processMetrics(
        projectId: string,
        rawMetrics: PerformanceMetrics[],
        timeRange: { start: Date; end: Date }
    ): ProcessedMetrics {
        if (!rawMetrics || rawMetrics.length === 0) {
            return this.createEmptyProcessedMetrics(projectId, timeRange);
        }

        // Filter metrics within time range
        const filteredMetrics = rawMetrics.filter(
            metric => metric.timestamp >= timeRange.start && metric.timestamp <= timeRange.end
        );

        if (filteredMetrics.length === 0) {
            return this.createEmptyProcessedMetrics(projectId, timeRange);
        }

        // Calculate summary statistics
        const summary = this.calculateSummaryStatistics(filteredMetrics);

        // Process endpoint-specific metrics
        const endpointMetrics = this.processEndpointMetrics(filteredMetrics);

        // Create time series data
        const timeSeries = this.createTimeSeries(filteredMetrics);

        // Calculate resource usage if available
        const resourceUsage = this.calculateResourceUsage(filteredMetrics);

        return {
            projectId,
            timeRange,
            summary,
            endpointMetrics,
            timeSeries,
            resourceUsage
        };
    }

    /**
     * Calculate statistical summary for all metrics
     */
    private static calculateSummaryStatistics(metrics: PerformanceMetrics[]) {
        const latencies = metrics.map(m => m.latency);
        const throughputs = metrics.map(m => m.throughput);
        const errorRates = metrics.map(m => m.errorRate);

        // Calculate uptime based on successful requests
        const successfulRequests = metrics.filter(m => m.errorRate < 100).length;
        const uptime = (successfulRequests / metrics.length) * 100;

        return {
            totalRequests: metrics.length,
            avgLatency: this.calculateMean(latencies),
            p95Latency: this.calculatePercentile(latencies, 95),
            p99Latency: this.calculatePercentile(latencies, 99),
            avgThroughput: this.calculateMean(throughputs),
            peakThroughput: Math.max(...throughputs),
            errorRate: this.calculateMean(errorRates),
            uptime: Math.round(uptime * 100) / 100
        };
    }

    /**
     * Process metrics grouped by endpoint
     */
    private static processEndpointMetrics(metrics: PerformanceMetrics[]): EndpointMetrics[] {
        const endpointGroups = this.groupByEndpoint(metrics);

        return Object.entries(endpointGroups).map(([endpointKey, endpointMetrics]) => {
            const [endpoint, method] = endpointKey.split('::');
            const latencies = endpointMetrics.map(m => m.latency);
            const errorRates = endpointMetrics.map(m => m.errorRate);
            const throughputs = endpointMetrics.map(m => m.throughput);

            // Calculate status code distribution
            const statusCodeDistribution: Record<number, number> = {};
            endpointMetrics.forEach(metric => {
                statusCodeDistribution[metric.statusCode] =
                    (statusCodeDistribution[metric.statusCode] || 0) + 1;
            });

            return {
                endpoint,
                method,
                requestCount: endpointMetrics.length,
                avgLatency: this.calculateMean(latencies),
                p95Latency: this.calculatePercentile(latencies, 95),
                errorRate: this.calculateMean(errorRates),
                throughput: this.calculateMean(throughputs),
                statusCodeDistribution
            };
        });
    }

    /**
     * Create time series data for visualization
     */
    private static createTimeSeries(metrics: PerformanceMetrics[]) {
        // Sort metrics by timestamp
        const sortedMetrics = metrics.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

        // Group by time intervals (e.g., 5-minute buckets)
        const timeIntervalMs = 5 * 60 * 1000; // 5 minutes
        const timeBuckets = new Map<number, PerformanceMetrics[]>();

        sortedMetrics.forEach(metric => {
            const bucketKey = Math.floor(metric.timestamp.getTime() / timeIntervalMs) * timeIntervalMs;
            if (!timeBuckets.has(bucketKey)) {
                timeBuckets.set(bucketKey, []);
            }
            timeBuckets.get(bucketKey)!.push(metric);
        });

        const timestamps: Date[] = [];
        const latency: number[] = [];
        const throughput: number[] = [];
        const errorRate: number[] = [];

        Array.from(timeBuckets.entries())
            .sort(([a], [b]) => a - b)
            .forEach(([bucketKey, bucketMetrics]) => {
                timestamps.push(new Date(bucketKey));
                latency.push(this.calculateMean(bucketMetrics.map(m => m.latency)));
                throughput.push(this.calculateMean(bucketMetrics.map(m => m.throughput)));
                errorRate.push(this.calculateMean(bucketMetrics.map(m => m.errorRate)));
            });

        return {
            timestamps,
            latency,
            throughput,
            errorRate
        };
    }

    /**
     * Calculate resource usage statistics if available
     */
    private static calculateResourceUsage(metrics: PerformanceMetrics[]) {
        const metricsWithResources = metrics.filter(m => m.cpuUsage !== undefined && m.memoryUsage !== undefined);

        if (metricsWithResources.length === 0) {
            return undefined;
        }

        const cpuUsages = metricsWithResources.map(m => m.cpuUsage!);
        const memoryUsages = metricsWithResources.map(m => m.memoryUsage!);

        return {
            avgCpuUsage: this.calculateMean(cpuUsages),
            peakCpuUsage: Math.max(...cpuUsages),
            avgMemoryUsage: this.calculateMean(memoryUsages),
            peakMemoryUsage: Math.max(...memoryUsages)
        };
    }

    /**
     * Aggregate metrics by different time periods
     */
    static aggregateMetricsByTime(
        metrics: PerformanceMetrics[],
        metricType: 'latency' | 'throughput' | 'errorRate'
    ): AggregatedMetrics {
        const getValue = (metric: PerformanceMetrics) => {
            switch (metricType) {
                case 'latency': return metric.latency;
                case 'throughput': return metric.throughput;
                case 'errorRate': return metric.errorRate;
            }
        };

        return {
            hourly: this.aggregateByInterval(metrics, getValue, 60 * 60 * 1000), // 1 hour
            daily: this.aggregateByInterval(metrics, getValue, 24 * 60 * 60 * 1000), // 1 day
            weekly: this.aggregateByInterval(metrics, getValue, 7 * 24 * 60 * 60 * 1000) // 1 week
        };
    }

    /**
     * Detect performance anomalies using statistical methods
     */
    static detectAnomalies(
        metrics: PerformanceMetrics[],
        metricType: 'latency' | 'throughput' | 'errorRate',
        threshold: number = 2.0
    ): Array<{ timestamp: Date; value: number; severity: 'low' | 'medium' | 'high' }> {
        if (metrics.length < 10) {
            return []; // Need minimum data points for anomaly detection
        }

        const values = metrics.map(m => {
            switch (metricType) {
                case 'latency': return m.latency;
                case 'throughput': return m.throughput;
                case 'errorRate': return m.errorRate;
            }
        });

        const mean = this.calculateMean(values);
        const stdDev = this.calculateStandardDeviation(values);

        const anomalies: Array<{ timestamp: Date; value: number; severity: 'low' | 'medium' | 'high' }> = [];

        metrics.forEach((metric, index) => {
            const value = values[index];
            const zScore = Math.abs((value - mean) / stdDev);

            if (zScore > threshold) {
                let severity: 'low' | 'medium' | 'high' = 'low';
                if (zScore > threshold * 2) severity = 'high';
                else if (zScore > threshold * 1.5) severity = 'medium';

                anomalies.push({
                    timestamp: metric.timestamp,
                    value,
                    severity
                });
            }
        });

        return anomalies;
    }

    /**
     * Calculate performance trends over time
     */
    static calculateTrends(
        metrics: PerformanceMetrics[],
        metricType: 'latency' | 'throughput' | 'errorRate'
    ): {
        trend: 'improving' | 'degrading' | 'stable';
        direction: 'up' | 'down' | 'flat';
        slope: number;
        confidence: number;
    } {
        if (metrics.length < 5) {
            return { trend: 'stable', direction: 'flat', slope: 0, confidence: 0 };
        }

        const sortedMetrics = metrics.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
        const values = sortedMetrics.map(m => {
            switch (metricType) {
                case 'latency': return m.latency;
                case 'throughput': return m.throughput;
                case 'errorRate': return m.errorRate;
            }
        });

        // Calculate linear regression
        const n = values.length;
        const x = Array.from({ length: n }, (_, i) => i);
        const y = values;

        const sumX = x.reduce((a, b) => a + b, 0);
        const sumY = y.reduce((a, b) => a + b, 0);
        const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
        const sumXX = x.reduce((sum, xi) => sum + xi * xi, 0);

        const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);

        // Calculate correlation coefficient for confidence
        const meanX = sumX / n;
        const meanY = sumY / n;
        const numerator = x.reduce((sum, xi, i) => sum + (xi - meanX) * (y[i] - meanY), 0);
        const denomX = Math.sqrt(x.reduce((sum, xi) => sum + Math.pow(xi - meanX, 2), 0));
        const denomY = Math.sqrt(y.reduce((sum, yi) => sum + Math.pow(yi - meanY, 2), 0));
        const correlation = numerator / (denomX * denomY);
        const confidence = Math.abs(correlation);

        // Determine trend direction
        let direction: 'up' | 'down' | 'flat' = 'flat';
        let trend: 'improving' | 'degrading' | 'stable' = 'stable';

        if (Math.abs(slope) > 0.1) { // Threshold for significant change
            direction = slope > 0 ? 'up' : 'down';

            // For latency and error rate, up is degrading, down is improving
            // For throughput, up is improving, down is degrading
            if (metricType === 'throughput') {
                trend = slope > 0 ? 'improving' : 'degrading';
            } else {
                trend = slope > 0 ? 'degrading' : 'improving';
            }
        }

        return { trend, direction, slope, confidence };
    }

    /**
     * Identify performance bottlenecks
     */
    static identifyBottlenecks(processedMetrics: ProcessedMetrics): Array<{
        type: 'endpoint' | 'database' | 'network' | 'cpu' | 'memory';
        description: string;
        impact: 'high' | 'medium' | 'low';
        affectedEndpoints: string[];
        metrics: Record<string, number>;
    }> {
        const bottlenecks: Array<{
            type: 'endpoint' | 'database' | 'network' | 'cpu' | 'memory';
            description: string;
            impact: 'high' | 'medium' | 'low';
            affectedEndpoints: string[];
            metrics: Record<string, number>;
        }> = [];

        // Identify slow endpoints
        const slowEndpoints = processedMetrics.endpointMetrics
            .filter(endpoint => endpoint.avgLatency > 1000) // > 1 second
            .sort((a, b) => b.avgLatency - a.avgLatency);

        if (slowEndpoints.length > 0) {
            bottlenecks.push({
                type: 'endpoint',
                description: `${slowEndpoints.length} endpoints with high latency (>1s average)`,
                impact: slowEndpoints[0].avgLatency > 5000 ? 'high' : 'medium',
                affectedEndpoints: slowEndpoints.map(e => `${e.method} ${e.endpoint}`),
                metrics: {
                    slowestLatency: slowEndpoints[0].avgLatency,
                    affectedEndpointCount: slowEndpoints.length
                }
            });
        }

        // Identify high error rate endpoints
        const errorProneEndpoints = processedMetrics.endpointMetrics
            .filter(endpoint => endpoint.errorRate > 5) // > 5% error rate
            .sort((a, b) => b.errorRate - a.errorRate);

        if (errorProneEndpoints.length > 0) {
            bottlenecks.push({
                type: 'endpoint',
                description: `${errorProneEndpoints.length} endpoints with high error rates (>5%)`,
                impact: errorProneEndpoints[0].errorRate > 20 ? 'high' : 'medium',
                affectedEndpoints: errorProneEndpoints.map(e => `${e.method} ${e.endpoint}`),
                metrics: {
                    highestErrorRate: errorProneEndpoints[0].errorRate,
                    affectedEndpointCount: errorProneEndpoints.length
                }
            });
        }

        // Check resource usage bottlenecks
        if (processedMetrics.resourceUsage) {
            if (processedMetrics.resourceUsage.avgCpuUsage > 80) {
                bottlenecks.push({
                    type: 'cpu',
                    description: `High CPU usage detected (${processedMetrics.resourceUsage.avgCpuUsage.toFixed(1)}% average)`,
                    impact: processedMetrics.resourceUsage.peakCpuUsage > 95 ? 'high' : 'medium',
                    affectedEndpoints: [],
                    metrics: {
                        avgCpuUsage: processedMetrics.resourceUsage.avgCpuUsage,
                        peakCpuUsage: processedMetrics.resourceUsage.peakCpuUsage
                    }
                });
            }

            if (processedMetrics.resourceUsage.avgMemoryUsage > 1024) { // > 1GB
                bottlenecks.push({
                    type: 'memory',
                    description: `High memory usage detected (${(processedMetrics.resourceUsage.avgMemoryUsage / 1024).toFixed(1)}GB average)`,
                    impact: processedMetrics.resourceUsage.peakMemoryUsage > 2048 ? 'high' : 'medium',
                    affectedEndpoints: [],
                    metrics: {
                        avgMemoryUsage: processedMetrics.resourceUsage.avgMemoryUsage,
                        peakMemoryUsage: processedMetrics.resourceUsage.peakMemoryUsage
                    }
                });
            }
        }

        return bottlenecks;
    }

    // Helper methods
    private static groupByEndpoint(metrics: PerformanceMetrics[]): Record<string, PerformanceMetrics[]> {
        return metrics.reduce((groups, metric) => {
            const key = `${metric.endpoint}::${metric.method}`;
            if (!groups[key]) {
                groups[key] = [];
            }
            groups[key].push(metric);
            return groups;
        }, {} as Record<string, PerformanceMetrics[]>);
    }

    private static aggregateByInterval(
        metrics: PerformanceMetrics[],
        getValue: (metric: PerformanceMetrics) => number,
        intervalMs: number
    ): TimeSeriesPoint[] {
        const buckets = new Map<number, number[]>();

        metrics.forEach(metric => {
            const bucketKey = Math.floor(metric.timestamp.getTime() / intervalMs) * intervalMs;
            if (!buckets.has(bucketKey)) {
                buckets.set(bucketKey, []);
            }
            buckets.get(bucketKey)!.push(getValue(metric));
        });

        return Array.from(buckets.entries())
            .sort(([a], [b]) => a - b)
            .map(([timestamp, values]) => ({
                timestamp: new Date(timestamp),
                value: this.calculateMean(values)
            }));
    }

    private static createEmptyProcessedMetrics(projectId: string, timeRange: { start: Date; end: Date }): ProcessedMetrics {
        return {
            projectId,
            timeRange,
            summary: {
                totalRequests: 0,
                avgLatency: 0,
                p95Latency: 0,
                p99Latency: 0,
                avgThroughput: 0,
                peakThroughput: 0,
                errorRate: 0,
                uptime: 0
            },
            endpointMetrics: [],
            timeSeries: {
                timestamps: [],
                latency: [],
                throughput: [],
                errorRate: []
            }
        };
    }

    // Statistical utility methods
    private static calculateMean(values: number[]): number {
        if (values.length === 0) return 0;
        return values.reduce((sum, value) => sum + value, 0) / values.length;
    }

    private static calculatePercentile(values: number[], percentile: number): number {
        if (values.length === 0) return 0;

        const sorted = [...values].sort((a, b) => a - b);
        const index = Math.ceil((percentile / 100) * sorted.length) - 1;
        return sorted[Math.max(0, index)];
    }

    private static calculateStandardDeviation(values: number[]): number {
        if (values.length === 0) return 0;

        const mean = this.calculateMean(values);
        const squaredDifferences = values.map(value => Math.pow(value - mean, 2));
        const variance = this.calculateMean(squaredDifferences);
        return Math.sqrt(variance);
    }
}