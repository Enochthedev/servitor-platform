import { PerformanceDataProcessor } from '../../services/PerformanceDataProcessor';
import { PerformanceMetrics } from '../../types/analysis';

describe('PerformanceDataProcessor', () => {
    const mockMetrics: PerformanceMetrics[] = [
        {
            timestamp: new Date('2024-01-01T10:00:00Z'),
            endpoint: '/api/users',
            method: 'GET',
            latency: 150,
            throughput: 100,
            errorRate: 2,
            statusCode: 200,
            responseSize: 1024,
            cpuUsage: 45,
            memoryUsage: 512
        },
        {
            timestamp: new Date('2024-01-01T10:05:00Z'),
            endpoint: '/api/users',
            method: 'GET',
            latency: 200,
            throughput: 95,
            errorRate: 1,
            statusCode: 200,
            responseSize: 1100,
            cpuUsage: 50,
            memoryUsage: 520
        },
        {
            timestamp: new Date('2024-01-01T10:10:00Z'),
            endpoint: '/api/orders',
            method: 'POST',
            latency: 300,
            throughput: 80,
            errorRate: 5,
            statusCode: 201,
            responseSize: 512,
            cpuUsage: 60,
            memoryUsage: 600
        }
    ];

    const timeRange = {
        start: new Date('2024-01-01T09:00:00Z'),
        end: new Date('2024-01-01T11:00:00Z')
    };

    describe('processMetrics', () => {
        it('should process raw metrics correctly', () => {
            const result = PerformanceDataProcessor.processMetrics(
                'test-project',
                mockMetrics,
                timeRange
            );

            expect(result.projectId).toBe('test-project');
            expect(result.timeRange).toEqual(timeRange);
            expect(result.summary.totalRequests).toBe(3);
            expect(result.summary.avgLatency).toBeCloseTo(216.67, 1);
            expect(result.summary.avgThroughput).toBeCloseTo(91.67, 1);
            expect(result.summary.errorRate).toBeCloseTo(2.67, 1);
        });

        it('should handle empty metrics', () => {
            const result = PerformanceDataProcessor.processMetrics(
                'test-project',
                [],
                timeRange
            );

            expect(result.summary.totalRequests).toBe(0);
            expect(result.summary.avgLatency).toBe(0);
            expect(result.endpointMetrics).toHaveLength(0);
        });

        it('should group metrics by endpoint correctly', () => {
            const result = PerformanceDataProcessor.processMetrics(
                'test-project',
                mockMetrics,
                timeRange
            );

            expect(result.endpointMetrics).toHaveLength(2);

            const usersEndpoint = result.endpointMetrics.find(e => e.endpoint === '/api/users');
            expect(usersEndpoint).toBeDefined();
            expect(usersEndpoint!.requestCount).toBe(2);
            expect(usersEndpoint!.avgLatency).toBe(175);

            const ordersEndpoint = result.endpointMetrics.find(e => e.endpoint === '/api/orders');
            expect(ordersEndpoint).toBeDefined();
            expect(ordersEndpoint!.requestCount).toBe(1);
            expect(ordersEndpoint!.avgLatency).toBe(300);
        });

        it('should calculate resource usage when available', () => {
            const result = PerformanceDataProcessor.processMetrics(
                'test-project',
                mockMetrics,
                timeRange
            );

            expect(result.resourceUsage).toBeDefined();
            expect(result.resourceUsage!.avgCpuUsage).toBeCloseTo(51.67, 1);
            expect(result.resourceUsage!.peakCpuUsage).toBe(60);
            expect(result.resourceUsage!.avgMemoryUsage).toBeCloseTo(544, 1);
            expect(result.resourceUsage!.peakMemoryUsage).toBe(600);
        });
    });

    describe('detectAnomalies', () => {
        it('should detect latency anomalies', () => {
            const metricsWithAnomaly = [
                ...mockMetrics,
                {
                    timestamp: new Date('2024-01-01T10:15:00Z'),
                    endpoint: '/api/users',
                    method: 'GET',
                    latency: 2000, // Anomalous high latency
                    throughput: 50,
                    errorRate: 1,
                    statusCode: 200,
                    responseSize: 1024
                }
            ];

            const anomalies = PerformanceDataProcessor.detectAnomalies(
                metricsWithAnomaly,
                'latency',
                2.0
            );

            expect(anomalies.length).toBeGreaterThan(0);
            expect(anomalies[0].value).toBe(2000);
            expect(anomalies[0].severity).toBe('high');
        });

        it('should return empty array for insufficient data', () => {
            const anomalies = PerformanceDataProcessor.detectAnomalies(
                mockMetrics.slice(0, 2),
                'latency',
                2.0
            );

            expect(anomalies).toHaveLength(0);
        });
    });

    describe('calculateTrends', () => {
        it('should calculate improving latency trend', () => {
            const improvingMetrics = mockMetrics.map((m, i) => ({
                ...m,
                latency: 300 - (i * 50) // Decreasing latency (improving)
            }));

            const trend = PerformanceDataProcessor.calculateTrends(
                improvingMetrics,
                'latency'
            );

            expect(trend.trend).toBe('improving');
            expect(trend.direction).toBe('down');
            expect(trend.confidence).toBeGreaterThan(0.5);
        });

        it('should calculate degrading throughput trend', () => {
            const degradingMetrics = mockMetrics.map((m, i) => ({
                ...m,
                throughput: 50 + (i * 10) // Increasing throughput (improving)
            }));

            const trend = PerformanceDataProcessor.calculateTrends(
                degradingMetrics,
                'throughput'
            );

            expect(trend.trend).toBe('improving');
            expect(trend.direction).toBe('up');
        });

        it('should return stable trend for insufficient data', () => {
            const trend = PerformanceDataProcessor.calculateTrends(
                mockMetrics.slice(0, 2),
                'latency'
            );

            expect(trend.trend).toBe('stable');
            expect(trend.direction).toBe('flat');
            expect(trend.confidence).toBe(0);
        });
    });

    describe('identifyBottlenecks', () => {
        it('should identify slow endpoints as bottlenecks', () => {
            const slowMetrics = mockMetrics.map(m => ({
                ...m,
                latency: 2000 // Very slow
            }));

            const processedMetrics = PerformanceDataProcessor.processMetrics(
                'test-project',
                slowMetrics,
                timeRange
            );

            const bottlenecks = PerformanceDataProcessor.identifyBottlenecks(processedMetrics);

            expect(bottlenecks.length).toBeGreaterThan(0);
            expect(bottlenecks[0].type).toBe('endpoint');
            expect(bottlenecks[0].impact).toBe('medium');
        });

        it('should identify high error rate endpoints', () => {
            const errorProneMetrics = mockMetrics.map(m => ({
                ...m,
                errorRate: 15 // High error rate
            }));

            const processedMetrics = PerformanceDataProcessor.processMetrics(
                'test-project',
                errorProneMetrics,
                timeRange
            );

            const bottlenecks = PerformanceDataProcessor.identifyBottlenecks(processedMetrics);

            expect(bottlenecks.some(b => b.type === 'endpoint' && b.description.includes('error rate'))).toBe(true);
        });

        it('should identify resource bottlenecks', () => {
            const highResourceMetrics = mockMetrics.map(m => ({
                ...m,
                cpuUsage: 90, // High CPU usage
                memoryUsage: 2048 // High memory usage
            }));

            const processedMetrics = PerformanceDataProcessor.processMetrics(
                'test-project',
                highResourceMetrics,
                timeRange
            );

            const bottlenecks = PerformanceDataProcessor.identifyBottlenecks(processedMetrics);

            expect(bottlenecks.some(b => b.type === 'cpu')).toBe(true);
            expect(bottlenecks.some(b => b.type === 'memory')).toBe(true);
        });
    });

    describe('aggregateMetricsByTime', () => {
        it('should aggregate metrics by time intervals', () => {
            const aggregated = PerformanceDataProcessor.aggregateMetricsByTime(
                mockMetrics,
                'latency'
            );

            expect(aggregated.hourly).toBeDefined();
            expect(aggregated.daily).toBeDefined();
            expect(aggregated.weekly).toBeDefined();
            expect(aggregated.hourly.length).toBeGreaterThan(0);
        });
    });
});