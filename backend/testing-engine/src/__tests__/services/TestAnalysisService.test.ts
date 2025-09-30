import { TestAnalysisService } from '../../services/TestAnalysisService';
import { LoadTestRun, LoadTestResults } from '../../types/loadTest';

describe('TestAnalysisService', () => {
    let service: TestAnalysisService;
    let mockTestRun: LoadTestRun;
    let mockResults: LoadTestResults;

    beforeEach(() => {
        service = new TestAnalysisService();

        mockResults = {
            summary: {
                totalRequests: 1000,
                successfulRequests: 950,
                failedRequests: 50,
                avgLatency: 250,
                p95Latency: 800,
                p99Latency: 1200,
                minLatency: 50,
                maxLatency: 2000,
                throughput: 16.67,
                errorRate: 5,
                duration: 60,
                virtualUsers: 10
            },
            metrics: {
                latencyDistribution: {
                    '0-10ms': 10,
                    '10-50ms': 50,
                    '50-100ms': 200,
                    '100-500ms': 600,
                    '500ms-1s': 100,
                    '1s-5s': 35,
                    '5s+': 5
                },
                throughputOverTime: [
                    {
                        timestamp: new Date('2023-01-01T00:00:00Z'),
                        requestsPerSecond: 15,
                        virtualUsers: 10
                    },
                    {
                        timestamp: new Date('2023-01-01T00:01:00Z'),
                        requestsPerSecond: 18,
                        virtualUsers: 10
                    }
                ],
                errorDistribution: {
                    '500': {
                        count: 30,
                        percentage: 60,
                        examples: ['/api/users', '/api/orders']
                    },
                    '503': {
                        count: 20,
                        percentage: 40,
                        examples: ['/api/products']
                    }
                },
                responseTimePercentiles: [
                    { percentile: 50, latency: 200 },
                    { percentile: 75, latency: 300 },
                    { percentile: 90, latency: 600 },
                    { percentile: 95, latency: 800 },
                    { percentile: 99, latency: 1200 },
                    { percentile: 99.9, latency: 1800 }
                ]
            },
            endpointResults: [
                {
                    path: '/users',
                    method: 'GET',
                    totalRequests: 500,
                    successfulRequests: 480,
                    failedRequests: 20,
                    avgLatency: 200,
                    p95Latency: 600,
                    p99Latency: 900,
                    throughput: 8.33,
                    errorRate: 4,
                    statusCodeDistribution: { 200: 480, 500: 20 }
                },
                {
                    path: '/users',
                    method: 'POST',
                    totalRequests: 300,
                    successfulRequests: 270,
                    failedRequests: 30,
                    avgLatency: 350,
                    p95Latency: 1200,
                    p99Latency: 1800,
                    throughput: 5,
                    errorRate: 10,
                    statusCodeDistribution: { 201: 270, 500: 25, 503: 5 }
                },
                {
                    path: '/products',
                    method: 'GET',
                    totalRequests: 200,
                    successfulRequests: 200,
                    failedRequests: 0,
                    avgLatency: 150,
                    p95Latency: 400,
                    p99Latency: 600,
                    throughput: 3.33,
                    errorRate: 0,
                    statusCodeDistribution: { 200: 200 }
                }
            ],
            thresholdResults: [
                {
                    metric: 'http_req_duration',
                    threshold: 500,
                    actual: 250,
                    passed: true,
                    description: 'avg<500'
                },
                {
                    metric: 'http_req_duration',
                    threshold: 1000,
                    actual: 800,
                    passed: true,
                    description: 'p(95)<1000'
                },
                {
                    metric: 'errors',
                    threshold: 0.02,
                    actual: 0.05,
                    passed: false,
                    description: 'rate<0.02'
                }
            ]
        };

        mockTestRun = {
            id: 'test-123',
            projectId: '123e4567-e89b-12d3-a456-426614174000',
            environment: 'staging',
            configuration: {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'staging',
                baseUrl: 'https://api.example.com',
                endpoints: [
                    { path: '/users', method: 'GET' },
                    { path: '/users', method: 'POST' },
                    { path: '/products', method: 'GET' }
                ],
                duration: 60,
                concurrency: 10
            },
            status: 'completed',
            results: mockResults,
            createdAt: new Date('2023-01-01T00:00:00Z'),
            updatedAt: new Date('2023-01-01T00:02:00Z'),
            startTime: new Date('2023-01-01T00:00:30Z'),
            endTime: new Date('2023-01-01T00:01:30Z')
        };
    });

    describe('analyzeTestResults', () => {
        it('should analyze test results successfully', async () => {
            const analysis = await service.analyzeTestResults(mockTestRun);

            expect(analysis.performanceScore).toBeGreaterThan(0);
            expect(analysis.performanceScore).toBeLessThanOrEqual(100);
            expect(analysis.bottlenecks).toBeDefined();
            expect(analysis.recommendations).toBeDefined();
            expect(analysis.thresholdAnalysis).toBeDefined();
        });

        it('should throw error when test results are missing', async () => {
            const testRunWithoutResults = { ...mockTestRun };
            delete testRunWithoutResults.results;

            await expect(service.analyzeTestResults(testRunWithoutResults))
                .rejects.toThrow('Test results are required for analysis');
        });

        it('should calculate performance score correctly', async () => {
            const analysis = await service.analyzeTestResults(mockTestRun);

            // With 5% error rate and moderate latency, score should be reduced but not terrible
            expect(analysis.performanceScore).toBeGreaterThan(60);
            expect(analysis.performanceScore).toBeLessThan(90);
        });

        it('should identify bottlenecks correctly', async () => {
            // Create test run with high error rate
            const highErrorTestRun = {
                ...mockTestRun,
                results: {
                    ...mockResults,
                    summary: {
                        ...mockResults.summary,
                        errorRate: 15 // High error rate
                    }
                }
            };

            const analysis = await service.analyzeTestResults(highErrorTestRun);

            expect(analysis.bottlenecks.length).toBeGreaterThan(0);
            expect(analysis.bottlenecks.some(b => b.type === 'errors')).toBe(true);
        });

        it('should identify high latency bottlenecks', async () => {
            const highLatencyTestRun = {
                ...mockTestRun,
                results: {
                    ...mockResults,
                    summary: {
                        ...mockResults.summary,
                        p95Latency: 3000 // Very high latency
                    }
                }
            };

            const analysis = await service.analyzeTestResults(highLatencyTestRun);

            expect(analysis.bottlenecks.some(b => b.type === 'latency')).toBe(true);
        });

        it('should identify low throughput bottlenecks', async () => {
            const lowThroughputTestRun = {
                ...mockTestRun,
                results: {
                    ...mockResults,
                    summary: {
                        ...mockResults.summary,
                        throughput: 3 // Very low throughput
                    }
                }
            };

            const analysis = await service.analyzeTestResults(lowThroughputTestRun);

            expect(analysis.bottlenecks.some(b => b.type === 'throughput')).toBe(true);
        });

        it('should generate appropriate recommendations', async () => {
            const analysis = await service.analyzeTestResults(mockTestRun);

            expect(analysis.recommendations.length).toBeGreaterThan(0);
            expect(analysis.recommendations.every(r =>
                ['performance', 'reliability', 'scalability', 'configuration'].includes(r.category)
            )).toBe(true);
            expect(analysis.recommendations.every(r =>
                ['high', 'medium', 'low'].includes(r.priority)
            )).toBe(true);
        });

        it('should analyze thresholds correctly', async () => {
            const analysis = await service.analyzeTestResults(mockTestRun);

            expect(analysis.thresholdAnalysis.passed).toBe(2);
            expect(analysis.thresholdAnalysis.failed).toBe(1);
            expect(analysis.thresholdAnalysis.totalThresholds).toBe(3);
            expect(analysis.thresholdAnalysis.passRate).toBeCloseTo(66.67, 1);
        });
    });

    describe('compareTestResults', () => {
        it('should compare test results successfully', async () => {
            const baselineTestRun = { ...mockTestRun };
            const currentTestRun = {
                ...mockTestRun,
                id: 'test-456',
                results: {
                    ...mockResults,
                    summary: {
                        ...mockResults.summary,
                        avgLatency: 300, // Increased latency
                        errorRate: 3 // Decreased error rate
                    }
                }
            };

            const comparison = await service.compareTestResults(baselineTestRun, currentTestRun);

            expect(comparison.baseline).toBe(baselineTestRun);
            expect(comparison.current).toBe(currentTestRun);
            expect(comparison.comparison.summary).toBeDefined();
            expect(comparison.comparison.endpoints).toBeDefined();
            expect(comparison.comparison.recommendations).toBeDefined();
            expect(comparison.comparison.regressions).toBeDefined();
            expect(comparison.comparison.improvements).toBeDefined();
        });

        it('should identify regressions correctly', async () => {
            const baselineTestRun = { ...mockTestRun };
            const currentTestRun = {
                ...mockTestRun,
                id: 'test-456',
                results: {
                    ...mockResults,
                    summary: {
                        ...mockResults.summary,
                        avgLatency: 500, // Significantly increased latency
                        errorRate: 15 // Significantly increased error rate
                    }
                }
            };

            const comparison = await service.compareTestResults(baselineTestRun, currentTestRun);

            expect(comparison.comparison.regressions.length).toBeGreaterThan(0);
            expect(comparison.comparison.regressions.some(r => r.metric === 'avgLatency')).toBe(true);
            expect(comparison.comparison.regressions.some(r => r.metric === 'errorRate')).toBe(true);
        });

        it('should identify improvements correctly', async () => {
            const baselineTestRun = { ...mockTestRun };
            const currentTestRun = {
                ...mockTestRun,
                id: 'test-456',
                results: {
                    ...mockResults,
                    summary: {
                        ...mockResults.summary,
                        avgLatency: 150, // Significantly decreased latency
                        throughput: 25 // Significantly increased throughput
                    }
                }
            };

            const comparison = await service.compareTestResults(baselineTestRun, currentTestRun);

            expect(comparison.comparison.improvements.length).toBeGreaterThan(0);
            expect(comparison.comparison.improvements.some(i => i.metric === 'avgLatency')).toBe(true);
            expect(comparison.comparison.improvements.some(i => i.metric === 'throughput')).toBe(true);
        });

        it('should throw error when baseline results are missing', async () => {
            const baselineWithoutResults = { ...mockTestRun };
            delete baselineWithoutResults.results;
            const currentTestRun = { ...mockTestRun, id: 'test-456' };

            await expect(service.compareTestResults(baselineWithoutResults, currentTestRun))
                .rejects.toThrow('Both test runs must have results for comparison');
        });
    });

    describe('generateTestReport', () => {
        it('should generate comprehensive test report', async () => {
            const report = await service.generateTestReport(mockTestRun);

            expect(report.testRun).toBe(mockTestRun);
            expect(report.analysis).toBeDefined();
            expect(report.visualizations).toBeDefined();
            expect(report.exportFormats).toBeDefined();

            // Check visualizations structure
            expect(report.visualizations.charts).toBeDefined();
            expect(report.visualizations.tables).toBeDefined();
            expect(report.visualizations.metrics).toBeDefined();

            // Check export formats
            expect(report.exportFormats.length).toBeGreaterThan(0);
            expect(report.exportFormats.every(f =>
                ['pdf', 'html', 'json', 'csv', 'xlsx'].includes(f.format)
            )).toBe(true);
        });

        it('should generate charts correctly', async () => {
            const report = await service.generateTestReport(mockTestRun);

            expect(report.visualizations.charts.length).toBeGreaterThan(0);

            const throughputChart = report.visualizations.charts.find(c => c.id === 'throughput-over-time');
            expect(throughputChart).toBeDefined();
            expect(throughputChart?.type).toBe('line');

            const latencyDistChart = report.visualizations.charts.find(c => c.id === 'latency-distribution');
            expect(latencyDistChart).toBeDefined();
            expect(latencyDistChart?.type).toBe('bar');
        });

        it('should generate tables correctly', async () => {
            const report = await service.generateTestReport(mockTestRun);

            expect(report.visualizations.tables.length).toBeGreaterThan(0);

            const endpointTable = report.visualizations.tables.find(t => t.id === 'endpoint-performance');
            expect(endpointTable).toBeDefined();
            expect(endpointTable?.headers).toContain('Endpoint');
            expect(endpointTable?.headers).toContain('Method');
            expect(endpointTable?.rows.length).toBe(3); // 3 endpoints in mock data
        });

        it('should generate metric cards correctly', async () => {
            const report = await service.generateTestReport(mockTestRun);

            expect(report.visualizations.metrics.length).toBeGreaterThan(0);

            const totalRequestsCard = report.visualizations.metrics.find(m => m.id === 'total-requests');
            expect(totalRequestsCard).toBeDefined();
            expect(totalRequestsCard?.value).toBe('1,000');

            const avgLatencyCard = report.visualizations.metrics.find(m => m.id === 'avg-latency');
            expect(avgLatencyCard).toBeDefined();
            expect(avgLatencyCard?.unit).toBe('ms');
        });
    });

    describe('metric comparison', () => {
        it('should compare metrics correctly for higher-is-better metrics', () => {
            const compareMetric = (service as any).compareMetric.bind(service);

            const comparison = compareMetric(100, 120, 'higher');

            expect(comparison.baseline).toBe(100);
            expect(comparison.current).toBe(120);
            expect(comparison.change).toBe(20);
            expect(comparison.changePercent).toBe(20);
            expect(comparison.trend).toBe('improved');
        });

        it('should compare metrics correctly for lower-is-better metrics', () => {
            const compareMetric = (service as any).compareMetric.bind(service);

            const comparison = compareMetric(500, 300, 'lower');

            expect(comparison.baseline).toBe(500);
            expect(comparison.current).toBe(300);
            expect(comparison.change).toBe(-200);
            expect(comparison.changePercent).toBe(-40);
            expect(comparison.trend).toBe('improved');
        });

        it('should identify stable metrics', () => {
            const compareMetric = (service as any).compareMetric.bind(service);

            const comparison = compareMetric(100, 102, 'higher');

            expect(comparison.trend).toBe('stable');
            expect(comparison.significance).toBe('low');
        });

        it('should identify high significance changes', () => {
            const compareMetric = (service as any).compareMetric.bind(service);

            const comparison = compareMetric(100, 130, 'higher');

            expect(comparison.significance).toBe('high');
        });
    });
});