import { BottleneckAnalyzer } from '../../services/BottleneckAnalyzer';
import { OpenAIService } from '../../services/OpenAIService';
import { ProcessedMetrics } from '../../types/analysis';

// Mock OpenAI service
jest.mock('../../services/OpenAIService');

describe('BottleneckAnalyzer', () => {
    let bottleneckAnalyzer: BottleneckAnalyzer;
    let mockOpenAIService: jest.Mocked<OpenAIService>;

    const mockProcessedMetrics: ProcessedMetrics = {
        projectId: 'test-project',
        timeRange: {
            start: new Date('2024-01-01T09:00:00Z'),
            end: new Date('2024-01-01T11:00:00Z')
        },
        summary: {
            totalRequests: 1000,
            avgLatency: 1500, // High latency
            p95Latency: 3000,
            p99Latency: 5000,
            avgThroughput: 50,
            peakThroughput: 100,
            errorRate: 8, // High error rate
            uptime: 95
        },
        endpointMetrics: [
            {
                endpoint: '/api/users',
                method: 'GET',
                requestCount: 500,
                avgLatency: 2000, // Very slow endpoint
                p95Latency: 4000,
                errorRate: 12, // High error rate
                throughput: 25,
                statusCodeDistribution: { 200: 440, 500: 60 }
            },
            {
                endpoint: '/api/orders',
                method: 'POST',
                requestCount: 300,
                avgLatency: 800,
                p95Latency: 1500,
                errorRate: 3,
                throughput: 15,
                statusCodeDistribution: { 201: 291, 400: 9 }
            }
        ],
        timeSeries: {
            timestamps: [new Date('2024-01-01T10:00:00Z')],
            latency: [1500],
            throughput: [50],
            errorRate: [8]
        },
        resourceUsage: {
            avgCpuUsage: 85, // High CPU usage
            peakCpuUsage: 95,
            avgMemoryUsage: 1500, // High memory usage
            peakMemoryUsage: 2000
        }
    };

    beforeEach(() => {
        mockOpenAIService = {
            generateCompletion: jest.fn(),
            generateStructuredAnalysis: jest.fn(),
            testConnection: jest.fn()
        } as any;

        bottleneckAnalyzer = new BottleneckAnalyzer(mockOpenAIService);
    });

    describe('analyzeBottlenecks', () => {
        it('should identify statistical bottlenecks without AI', async () => {
            // Mock AI service to fail so we get statistical analysis only
            mockOpenAIService.generateCompletion.mockResolvedValue({
                success: false,
                error: { code: 'AI_UNAVAILABLE', message: 'AI service unavailable' },
                metadata: { tokensUsed: 0, processingTimeMs: 0, modelUsed: 'none', retryCount: 0 }
            });

            const result = await bottleneckAnalyzer.analyzeBottlenecks(mockProcessedMetrics);

            expect(result.bottlenecks.length).toBeGreaterThan(0);

            // Should identify endpoint latency bottleneck
            const latencyBottleneck = result.bottlenecks.find(b =>
                b.type === 'endpoint' && b.description.includes('latency')
            );
            expect(latencyBottleneck).toBeDefined();
            expect(latencyBottleneck!.severity).toBe('high');

            // Should identify endpoint error bottleneck
            const errorBottleneck = result.bottlenecks.find(b =>
                b.type === 'endpoint' && b.description.includes('error rate')
            );
            expect(errorBottleneck).toBeDefined();

            // Should identify CPU bottleneck
            const cpuBottleneck = result.bottlenecks.find(b => b.type === 'cpu');
            expect(cpuBottleneck).toBeDefined();
            expect(cpuBottleneck!.severity).toBe('high');

            // Should identify memory bottleneck
            const memoryBottleneck = result.bottlenecks.find(b => b.type === 'memory');
            expect(memoryBottleneck).toBeDefined();
        });

        it('should enhance analysis with AI when available', async () => {
            const mockAIResponse = {
                enhancedBottlenecks: [
                    {
                        id: 'ai_bottleneck_1',
                        type: 'database',
                        severity: 'critical',
                        description: 'Database connection pool exhaustion causing high latency',
                        rootCause: {
                            primaryCause: 'Insufficient database connections',
                            contributingFactors: ['High concurrent requests', 'Long-running queries'],
                            evidence: ['Connection timeout errors', 'Query execution time spikes'],
                            confidence: 0.9
                        }
                    }
                ],
                correlations: [
                    {
                        bottleneckIds: ['endpoint_latency_0', 'ai_bottleneck_1'],
                        correlationType: 'causal',
                        strength: 0.85,
                        description: 'Database issues causing endpoint latency'
                    }
                ],
                recommendations: [
                    {
                        bottleneckId: 'ai_bottleneck_1',
                        priority: 'immediate',
                        category: 'infrastructure',
                        title: 'Increase database connection pool size',
                        description: 'Scale up database connections to handle load',
                        implementation: {
                            effort: 'low',
                            timeEstimate: '2 hours',
                            steps: ['Update connection pool config', 'Restart services', 'Monitor performance']
                        },
                        expectedImpact: {
                            latencyImprovement: '60% reduction',
                            throughputImprovement: '40% increase',
                            errorReduction: '80% fewer connection errors'
                        }
                    }
                ]
            };

            mockOpenAIService.generateCompletion.mockResolvedValue({
                success: true,
                data: { content: JSON.stringify(mockAIResponse) },
                metadata: { tokensUsed: 1500, processingTimeMs: 2000, modelUsed: 'gpt-4', retryCount: 0 }
            });

            const result = await bottleneckAnalyzer.analyzeBottlenecks(mockProcessedMetrics);

            expect(result.bottlenecks.length).toBeGreaterThan(0);
            expect(result.recommendations.length).toBeGreaterThan(0);
            expect(result.correlations.length).toBeGreaterThan(0);

            // Should include AI-identified bottlenecks
            const aiBottleneck = result.bottlenecks.find(b => b.id === 'ai_bottleneck_1');
            expect(aiBottleneck).toBeDefined();

            // Should include AI recommendations
            expect(result.recommendations[0].title).toBe('Increase database connection pool size');
        });

        it('should handle AI service errors gracefully', async () => {
            mockOpenAIService.generateCompletion.mockRejectedValue(
                new Error('Network timeout')
            );

            const result = await bottleneckAnalyzer.analyzeBottlenecks(mockProcessedMetrics);

            // Should still return statistical analysis
            expect(result.bottlenecks.length).toBeGreaterThan(0);
            expect(result.impactAssessment).toBeDefined();
            expect(result.recommendations.length).toBeGreaterThan(0);
        });

        it('should calculate impact assessment correctly', async () => {
            mockOpenAIService.generateCompletion.mockResolvedValue({
                success: false,
                error: { code: 'AI_UNAVAILABLE', message: 'AI service unavailable' },
                metadata: { tokensUsed: 0, processingTimeMs: 0, modelUsed: 'none', retryCount: 0 }
            });

            const result = await bottleneckAnalyzer.analyzeBottlenecks(mockProcessedMetrics);

            expect(result.impactAssessment.overallImpact).toBe('high');
            expect(result.impactAssessment.affectedUserPercentage).toBeGreaterThan(0);
            expect(result.impactAssessment.performanceDegradation.latencyIncrease).toBeGreaterThan(0);
        });

        it('should generate basic recommendations for statistical bottlenecks', async () => {
            mockOpenAIService.generateCompletion.mockResolvedValue({
                success: false,
                error: { code: 'AI_UNAVAILABLE', message: 'AI service unavailable' },
                metadata: { tokensUsed: 0, processingTimeMs: 0, modelUsed: 'none', retryCount: 0 }
            });

            const result = await bottleneckAnalyzer.analyzeBottlenecks(mockProcessedMetrics);

            expect(result.recommendations.length).toBeGreaterThan(0);

            const recommendations = result.recommendations;
            expect(recommendations.some(r => r.priority === 'immediate')).toBe(true);
            expect(recommendations.every(r => r.implementation.steps.length > 0)).toBe(true);
        });
    });

    describe('edge cases', () => {
        it('should handle metrics with no bottlenecks', async () => {
            const goodMetrics: ProcessedMetrics = {
                ...mockProcessedMetrics,
                summary: {
                    ...mockProcessedMetrics.summary,
                    avgLatency: 100, // Good latency
                    errorRate: 0.5, // Low error rate
                },
                endpointMetrics: mockProcessedMetrics.endpointMetrics.map(e => ({
                    ...e,
                    avgLatency: 150, // Good latency
                    errorRate: 0.1 // Low error rate
                })),
                resourceUsage: {
                    avgCpuUsage: 30, // Low CPU usage
                    peakCpuUsage: 50,
                    avgMemoryUsage: 256, // Low memory usage
                    peakMemoryUsage: 512
                }
            };

            mockOpenAIService.generateCompletion.mockResolvedValue({
                success: false,
                error: { code: 'AI_UNAVAILABLE', message: 'AI service unavailable' },
                metadata: { tokensUsed: 0, processingTimeMs: 0, modelUsed: 'none', retryCount: 0 }
            });

            const result = await bottleneckAnalyzer.analyzeBottlenecks(goodMetrics);

            expect(result.bottlenecks.length).toBe(0);
            expect(result.impactAssessment.overallImpact).toBe('low');
        });

        it('should handle empty endpoint metrics', async () => {
            const emptyMetrics: ProcessedMetrics = {
                ...mockProcessedMetrics,
                endpointMetrics: []
            };

            mockOpenAIService.generateCompletion.mockResolvedValue({
                success: false,
                error: { code: 'AI_UNAVAILABLE', message: 'AI service unavailable' },
                metadata: { tokensUsed: 0, processingTimeMs: 0, modelUsed: 'none', retryCount: 0 }
            });

            const result = await bottleneckAnalyzer.analyzeBottlenecks(emptyMetrics);

            expect(result).toBeDefined();
            expect(result.bottlenecks).toBeDefined();
            expect(result.impactAssessment).toBeDefined();
        });

        it('should handle missing resource usage data', async () => {
            const noResourceMetrics: ProcessedMetrics = {
                ...mockProcessedMetrics,
                resourceUsage: undefined
            };

            mockOpenAIService.generateCompletion.mockResolvedValue({
                success: false,
                error: { code: 'AI_UNAVAILABLE', message: 'AI service unavailable' },
                metadata: { tokensUsed: 0, processingTimeMs: 0, modelUsed: 'none', retryCount: 0 }
            });

            const result = await bottleneckAnalyzer.analyzeBottlenecks(noResourceMetrics);

            expect(result).toBeDefined();
            // Should not include CPU or memory bottlenecks
            expect(result.bottlenecks.every(b => b.type !== 'cpu' && b.type !== 'memory')).toBe(true);
        });
    });
});