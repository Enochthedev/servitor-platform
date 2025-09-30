import { MetricsService } from '../../services/MetricsService';
import { CreateMetricDataInput } from '../../types/metrics';

// Mock Redis
jest.mock('../../utils/redis', () => ({
    redis: {
        publishMetricUpdate: jest.fn(),
        getCachedMetrics: jest.fn(),
        cacheLatestMetrics: jest.fn(),
    },
}));

// Mock logger
jest.mock('../../utils/logger', () => ({
    logger: {
        debug: jest.fn(),
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
    },
}));

describe('MetricsService', () => {
    let metricsService: MetricsService;

    beforeEach(() => {
        metricsService = new MetricsService();
        jest.clearAllMocks();
    });

    describe('ingestMetric', () => {
        it('should successfully ingest a valid metric', async () => {
            const validMetric: CreateMetricDataInput = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production',
                endpoint: '/api/users',
                method: 'GET',
                statusCode: 200,
                latencyMs: 150,
                throughputRps: 100,
                errorRate: 0,
            };

            const result = await metricsService.ingestMetric(validMetric);

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.projectId).toBe(validMetric.projectId);
                expect(result.data.environment).toBe(validMetric.environment);
                expect(result.data.endpoint).toBe(validMetric.endpoint);
                expect(result.data.method).toBe(validMetric.method);
            }
        });

        it('should reject invalid metric data', async () => {
            const invalidMetric = {
                projectId: 'invalid-uuid',
                environment: '',
                endpoint: '/api/users',
                method: 'GET',
            };

            const result = await metricsService.ingestMetric(invalidMetric);

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.errors).toHaveLength(2); // Invalid UUID and empty environment
                expect(result.errors[0]).toContain('projectId');
                expect(result.errors[1]).toContain('environment');
            }
        });

        it('should sanitize metric data', async () => {
            const metricWithHtml: CreateMetricDataInput = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production',
                endpoint: '/api/users<script>alert("xss")</script>',
                method: 'get',
                userAgent: 'Mozilla/5.0 <script>alert("xss")</script>',
            };

            const result = await metricsService.ingestMetric(metricWithHtml);

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.endpoint).toBe('/api/usersscriptalert("xss")/script');
                expect(result.data.method).toBe('GET');
                expect(result.data.userAgent).toBe('Mozilla/5.0 scriptalert("xss")/script');
            }
        });
    });

    describe('ingestMetricBatch', () => {
        it('should successfully ingest a valid batch of metrics', async () => {
            const validBatch = {
                metrics: [
                    {
                        projectId: '123e4567-e89b-12d3-a456-426614174000',
                        environment: 'production',
                        endpoint: '/api/users',
                        method: 'GET',
                        statusCode: 200,
                        latencyMs: 150,
                    },
                    {
                        projectId: '123e4567-e89b-12d3-a456-426614174000',
                        environment: 'production',
                        endpoint: '/api/posts',
                        method: 'POST',
                        statusCode: 201,
                        latencyMs: 200,
                    },
                ],
            };

            const result = await metricsService.ingestMetricBatch(validBatch);

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.processed).toBe(2);
                expect(result.failed).toBe(0);
            }
        });

        it('should reject empty batch', async () => {
            const emptyBatch = {
                metrics: [],
            };

            const result = await metricsService.ingestMetricBatch(emptyBatch);

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.errors[0]).toContain('metrics');
            }
        });

        it('should reject batch with too many metrics', async () => {
            const largeBatch = {
                metrics: Array(1001).fill({
                    projectId: '123e4567-e89b-12d3-a456-426614174000',
                    environment: 'production',
                    endpoint: '/api/test',
                    method: 'GET',
                }),
            };

            const result = await metricsService.ingestMetricBatch(largeBatch);

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.errors[0]).toContain('metrics');
            }
        });
    });

    describe('validateProjectAccess', () => {
        it('should validate project access', async () => {
            const projectId = '123e4567-e89b-12d3-a456-426614174000';
            const userId = 'user-123';

            const hasAccess = await metricsService.validateProjectAccess(projectId, userId);

            // Currently returns true as it's a placeholder
            expect(hasAccess).toBe(true);
        });
    });
});