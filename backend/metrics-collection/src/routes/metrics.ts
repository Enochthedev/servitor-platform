import { FastifyInstance } from 'fastify';
import { MetricsController } from '../controllers/MetricsController';
import { combinedAuthMiddleware, optionalAuthMiddleware } from '../middleware/auth';

export async function metricsRoutes(fastify: FastifyInstance) {
    const metricsController = new MetricsController();

    // Metrics ingestion endpoints
    fastify.post('/api/v1/metrics', {
        preHandler: combinedAuthMiddleware,
        schema: {
            description: 'Submit a single metric data point',
            tags: ['metrics'],
            body: {
                type: 'object',
                required: ['projectId', 'environment', 'endpoint', 'method'],
                properties: {
                    projectId: { type: 'string', format: 'uuid' },
                    environment: { type: 'string', minLength: 1, maxLength: 50 },
                    endpoint: { type: 'string', minLength: 1, maxLength: 500 },
                    method: { type: 'string', minLength: 1, maxLength: 10 },
                    statusCode: { type: 'integer', minimum: 100, maximum: 599 },
                    latencyMs: { type: 'number', minimum: 0, maximum: 300000 },
                    throughputRps: { type: 'number', minimum: 0 },
                    errorRate: { type: 'number', minimum: 0, maximum: 100 },
                    cpuUsage: { type: 'number', minimum: 0, maximum: 100 },
                    memoryUsageMb: { type: 'number', minimum: 0 },
                    responseSizeKb: { type: 'number', minimum: 0 },
                    userAgent: { type: 'string', maxLength: 500 },
                    ipAddress: { type: 'string', format: 'ipv4' },
                    traceId: { type: 'string', maxLength: 32 },
                },
            },
            response: {
                201: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                projectId: { type: 'string' },
                                environment: { type: 'string' },
                                endpoint: { type: 'string' },
                                timestamp: { type: 'string', format: 'date-time' },
                            },
                        },
                    },
                },
                400: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' },
                        details: { type: 'array', items: { type: 'string' } },
                    },
                },
                429: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' },
                        retryAfter: { type: 'string', format: 'date-time' },
                        limit: { type: 'integer' },
                        remaining: { type: 'integer' },
                    },
                },
            },
        },
    }, metricsController.submitMetric.bind(metricsController));

    // Batch metrics ingestion
    fastify.post('/api/v1/metrics/batch', {
        preHandler: combinedAuthMiddleware,
        schema: {
            description: 'Submit a batch of metric data points',
            tags: ['metrics'],
            body: {
                type: 'object',
                required: ['metrics'],
                properties: {
                    metrics: {
                        type: 'array',
                        minItems: 1,
                        maxItems: 1000,
                        items: {
                            type: 'object',
                            required: ['projectId', 'environment', 'endpoint', 'method'],
                            properties: {
                                projectId: { type: 'string', format: 'uuid' },
                                environment: { type: 'string', minLength: 1, maxLength: 50 },
                                endpoint: { type: 'string', minLength: 1, maxLength: 500 },
                                method: { type: 'string', minLength: 1, maxLength: 10 },
                                statusCode: { type: 'integer', minimum: 100, maximum: 599 },
                                latencyMs: { type: 'number', minimum: 0, maximum: 300000 },
                                throughputRps: { type: 'number', minimum: 0 },
                                errorRate: { type: 'number', minimum: 0, maximum: 100 },
                                cpuUsage: { type: 'number', minimum: 0, maximum: 100 },
                                memoryUsageMb: { type: 'number', minimum: 0 },
                                responseSizeKb: { type: 'number', minimum: 0 },
                                userAgent: { type: 'string', maxLength: 500 },
                                ipAddress: { type: 'string', format: 'ipv4' },
                                traceId: { type: 'string', maxLength: 32 },
                            },
                        },
                    },
                    timestamp: { type: 'string', format: 'date-time' },
                },
            },
            response: {
                201: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                processed: { type: 'integer' },
                                failed: { type: 'integer' },
                                timestamp: { type: 'string', format: 'date-time' },
                            },
                        },
                    },
                },
            },
        },
    }, metricsController.submitMetricBatch.bind(metricsController));

    // Get latest metrics for a project
    fastify.get('/api/v1/projects/:projectId/metrics/latest', {
        preHandler: optionalAuthMiddleware,
        schema: {
            description: 'Get latest metrics for a project',
            tags: ['metrics'],
            params: {
                type: 'object',
                required: ['projectId'],
                properties: {
                    projectId: { type: 'string', format: 'uuid' },
                },
            },
            querystring: {
                type: 'object',
                properties: {
                    environment: { type: 'string', maxLength: 50 },
                    limit: { type: 'integer', minimum: 1, maximum: 1000, default: 100 },
                },
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    time: { type: 'string', format: 'date-time' },
                                    projectId: { type: 'string' },
                                    environment: { type: 'string' },
                                    endpoint: { type: 'string' },
                                    method: { type: 'string' },
                                    statusCode: { type: 'integer' },
                                    latencyMs: { type: 'number' },
                                    throughputRps: { type: 'number' },
                                    errorRate: { type: 'number' },
                                    cpuUsage: { type: 'number' },
                                    memoryUsageMb: { type: 'number' },
                                    responseSizeKb: { type: 'number' },
                                },
                            },
                        },
                        count: { type: 'integer' },
                    },
                },
            },
        },
    }, metricsController.getLatestMetrics.bind(metricsController));

    // Get metrics summary for a project
    fastify.get('/api/v1/projects/:projectId/metrics/summary', {
        preHandler: optionalAuthMiddleware,
        schema: {
            description: 'Get metrics summary for a project',
            tags: ['metrics'],
            params: {
                type: 'object',
                required: ['projectId'],
                properties: {
                    projectId: { type: 'string', format: 'uuid' },
                },
            },
            querystring: {
                type: 'object',
                properties: {
                    startTime: { type: 'string', format: 'date-time' },
                    endTime: { type: 'string', format: 'date-time' },
                },
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                totalRequests: { type: 'integer' },
                                avgLatency: { type: 'number' },
                                maxLatency: { type: 'number' },
                                avgThroughput: { type: 'number' },
                                avgErrorRate: { type: 'number' },
                                uniqueEndpoints: { type: 'integer' },
                            },
                        },
                    },
                },
            },
        },
    }, metricsController.getMetricsSummary.bind(metricsController));

    // Health check endpoint
    fastify.get('/health', {
        schema: {
            description: 'Health check endpoint',
            tags: ['health'],
            response: {
                200: {
                    type: 'object',
                    properties: {
                        status: { type: 'string' },
                        service: { type: 'string' },
                        timestamp: { type: 'string', format: 'date-time' },
                        version: { type: 'string' },
                    },
                },
                503: {
                    type: 'object',
                    properties: {
                        status: { type: 'string' },
                        service: { type: 'string' },
                        error: { type: 'string' },
                    },
                },
            },
        },
    }, metricsController.healthCheck.bind(metricsController));
}