import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { TestQueueService } from '../services/TestQueueService';
import { LoadTestConfiguration } from '../types/loadTest';
import { logger } from '../utils/logger';

const TestEndpointSchema = z.object({
    path: z.string(),
    method: z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS']),
    headers: z.record(z.string()).optional(),
    body: z.any().optional(),
    weight: z.number().min(1).optional(),
    expectedStatus: z.number().min(100).max(599).optional()
});

const TestThresholdsSchema = z.object({
    avgLatency: z.number().min(0).optional(),
    p95Latency: z.number().min(0).optional(),
    p99Latency: z.number().min(0).optional(),
    errorRate: z.number().min(0).max(100).optional(),
    throughput: z.number().min(0).optional()
});

const LoadTestOptionsSchema = z.object({
    userAgent: z.string().optional(),
    timeout: z.number().min(1).max(300).optional(),
    keepAlive: z.boolean().optional(),
    followRedirects: z.boolean().optional(),
    maxRedirects: z.number().min(0).max(20).optional(),
    authToken: z.string().optional(),
    customHeaders: z.record(z.string()).optional()
});

const LoadTestConfigurationSchema = z.object({
    projectId: z.string().uuid('Invalid project ID format'),
    environment: z.string().min(1, 'Environment is required'),
    baseUrl: z.string().url('Invalid base URL format'),
    endpoints: z.array(TestEndpointSchema).min(1, 'At least one endpoint is required'),
    duration: z.number().min(1).max(3600, 'Duration must be between 1 and 3600 seconds'),
    concurrency: z.number().min(1).max(1000, 'Concurrency must be between 1 and 1000'),
    rampUpDuration: z.number().min(0).max(300).optional(),
    thresholds: TestThresholdsSchema.optional(),
    options: LoadTestOptionsSchema.optional()
});

const QueueTestRequestSchema = z.object({
    configuration: LoadTestConfigurationSchema,
    priority: z.number().min(0).max(10).optional(),
    delay: z.number().min(0).optional(),
    attempts: z.number().min(1).max(5).optional()
});

export class LoadTestController {
    private queueService: TestQueueService;

    constructor() {
        this.queueService = new TestQueueService();
    }

    async queueLoadTest(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { configuration, priority, delay, attempts } = QueueTestRequestSchema.parse(request.body);

            logger.info(`Queueing load test for project ${configuration.projectId}`);

            const testId = await this.queueService.queueLoadTest(configuration, {
                priority,
                delay,
                attempts
            });

            return reply.status(201).send({
                success: true,
                data: {
                    testId,
                    status: 'queued',
                    message: 'Load test has been queued for execution'
                },
                meta: {
                    queuedAt: new Date().toISOString(),
                    estimatedStartTime: delay ? new Date(Date.now() + delay).toISOString() : 'immediate'
                }
            });

        } catch (error) {
            logger.error('Error queueing load test:', error);

            if (error instanceof z.ZodError) {
                return reply.status(400).send({
                    success: false,
                    error: 'Validation error',
                    details: error.errors
                });
            }

            return reply.status(500).send({
                success: false,
                error: 'Failed to queue load test',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async getTestStatus(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { testId } = request.params as { testId: string };

            if (!testId) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test ID is required'
                });
            }

            const testStatus = await this.queueService.getTestStatus(testId);

            if (!testStatus) {
                return reply.status(404).send({
                    success: false,
                    error: 'Test not found',
                    message: `No test found with ID ${testId}`
                });
            }

            return reply.status(200).send({
                success: true,
                data: testStatus
            });

        } catch (error) {
            logger.error('Error getting test status:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to get test status',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async getTestResult(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { testId } = request.params as { testId: string };

            if (!testId) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test ID is required'
                });
            }

            const testResult = await this.queueService.getTestResult(testId);

            if (!testResult) {
                return reply.status(404).send({
                    success: false,
                    error: 'Test result not found',
                    message: `No test result found with ID ${testId}`
                });
            }

            return reply.status(200).send({
                success: true,
                data: testResult
            });

        } catch (error) {
            logger.error('Error getting test result:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to get test result',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async cancelTest(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { testId } = request.params as { testId: string };

            if (!testId) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test ID is required'
                });
            }

            const cancelled = await this.queueService.cancelTest(testId);

            if (!cancelled) {
                return reply.status(400).send({
                    success: false,
                    error: 'Failed to cancel test',
                    message: 'Test may not exist or may already be completed'
                });
            }

            return reply.status(200).send({
                success: true,
                data: {
                    testId,
                    status: 'cancelled',
                    message: 'Test has been cancelled'
                },
                meta: {
                    cancelledAt: new Date().toISOString()
                }
            });

        } catch (error) {
            logger.error('Error cancelling test:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to cancel test',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async getQueueStats(request: FastifyRequest, reply: FastifyReply) {
        try {
            const stats = await this.queueService.getQueueStats();

            return reply.status(200).send({
                success: true,
                data: {
                    queue: stats,
                    timestamp: new Date().toISOString()
                }
            });

        } catch (error) {
            logger.error('Error getting queue stats:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to get queue statistics',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async getActiveTests(request: FastifyRequest, reply: FastifyReply) {
        try {
            const activeTests = await this.queueService.getActiveTests();

            return reply.status(200).send({
                success: true,
                data: {
                    tests: activeTests,
                    count: activeTests.length,
                    timestamp: new Date().toISOString()
                }
            });

        } catch (error) {
            logger.error('Error getting active tests:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to get active tests',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async getTestHistory(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { projectId } = request.params as { projectId: string };
            const { limit } = request.query as { limit?: string };

            if (!projectId) {
                return reply.status(400).send({
                    success: false,
                    error: 'Project ID is required'
                });
            }

            const limitNum = limit ? parseInt(limit, 10) : 50;
            if (isNaN(limitNum) || limitNum < 1 || limitNum > 200) {
                return reply.status(400).send({
                    success: false,
                    error: 'Invalid limit parameter',
                    message: 'Limit must be a number between 1 and 200'
                });
            }

            const history = await this.queueService.getTestHistory(projectId, limitNum);

            return reply.status(200).send({
                success: true,
                data: {
                    tests: history,
                    count: history.length,
                    projectId,
                    limit: limitNum
                }
            });

        } catch (error) {
            logger.error('Error getting test history:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to get test history',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async validateConfiguration(request: FastifyRequest, reply: FastifyReply) {
        try {
            const configuration = LoadTestConfigurationSchema.parse(request.body);

            // Additional validation logic
            const validationResults = {
                valid: true,
                warnings: [] as string[],
                suggestions: [] as string[]
            };

            // Check endpoint weights
            const totalWeight = configuration.endpoints.reduce((sum, ep) => sum + (ep.weight || 1), 0);
            if (totalWeight === 0) {
                validationResults.warnings.push('All endpoints have zero weight');
            }

            // Check duration vs concurrency
            if (configuration.duration < 10 && configuration.concurrency > 100) {
                validationResults.warnings.push('Short duration with high concurrency may not provide meaningful results');
            }

            // Check thresholds
            if (configuration.thresholds) {
                if (configuration.thresholds.errorRate && configuration.thresholds.errorRate > 50) {
                    validationResults.warnings.push('Error rate threshold is very high (>50%)');
                }

                if (configuration.thresholds.avgLatency && configuration.thresholds.avgLatency < 10) {
                    validationResults.warnings.push('Average latency threshold is very low (<10ms)');
                }
            }

            // Suggestions
            if (!configuration.thresholds) {
                validationResults.suggestions.push('Consider adding performance thresholds to define success criteria');
            }

            if (!configuration.rampUpDuration && configuration.concurrency > 50) {
                validationResults.suggestions.push('Consider adding a ramp-up duration for high concurrency tests');
            }

            return reply.status(200).send({
                success: true,
                data: {
                    configuration,
                    validation: validationResults
                }
            });

        } catch (error) {
            logger.error('Error validating configuration:', error);

            if (error instanceof z.ZodError) {
                return reply.status(400).send({
                    success: false,
                    error: 'Configuration validation failed',
                    details: error.errors
                });
            }

            return reply.status(500).send({
                success: false,
                error: 'Failed to validate configuration',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async getServiceHealth(request: FastifyRequest, reply: FastifyReply) {
        try {
            const isHealthy = await this.queueService.isHealthy();
            const stats = await this.queueService.getQueueStats();

            return reply.status(isHealthy ? 200 : 503).send({
                success: isHealthy,
                data: {
                    service: 'load-testing-engine',
                    status: isHealthy ? 'healthy' : 'unhealthy',
                    version: '1.0.0',
                    queue: stats,
                    timestamp: new Date().toISOString()
                }
            });

        } catch (error) {
            logger.error('Error getting service health:', error);

            return reply.status(503).send({
                success: false,
                error: 'Service health check failed',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }
}