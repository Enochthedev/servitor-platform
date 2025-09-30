import { FastifyRequest, FastifyReply } from 'fastify';
import { MetricsService } from '../services/MetricsService';
import { RateLimiter, RATE_LIMIT_CONFIGS } from '../utils/rateLimit';
import { redis } from '../utils/redis';
import { logger } from '../utils/logger';

export class MetricsController {
    private metricsService: MetricsService;
    private userRateLimiter: RateLimiter;
    private ipRateLimiter: RateLimiter;
    private projectRateLimiter: RateLimiter;
    private batchRateLimiter: RateLimiter;

    constructor() {
        this.metricsService = new MetricsService();

        // Initialize rate limiters
        const redisClient = redis.getClient();
        this.userRateLimiter = new RateLimiter(redisClient, RATE_LIMIT_CONFIGS.USER_METRICS);
        this.ipRateLimiter = new RateLimiter(redisClient, RATE_LIMIT_CONFIGS.IP_METRICS);
        this.projectRateLimiter = new RateLimiter(redisClient, RATE_LIMIT_CONFIGS.PROJECT_METRICS);
        this.batchRateLimiter = new RateLimiter(redisClient, RATE_LIMIT_CONFIGS.BATCH_METRICS);
    }

    /**
     * Submit a single metric data point
     */
    async submitMetric(request: FastifyRequest, reply: FastifyReply) {
        try {
            const userId = (request as any).user?.id;
            const clientIp = request.ip;

            // Apply rate limiting
            const rateLimitResult = await this.checkRateLimit(userId, clientIp, 'single');
            if (!rateLimitResult.allowed) {
                return reply.status(429).send({
                    error: 'Rate limit exceeded',
                    retryAfter: rateLimitResult.info.resetTime,
                    limit: rateLimitResult.info.limit,
                    remaining: rateLimitResult.info.remaining,
                });
            }

            // Set rate limit headers
            reply.headers({
                'X-RateLimit-Limit': rateLimitResult.info.limit.toString(),
                'X-RateLimit-Remaining': rateLimitResult.info.remaining.toString(),
                'X-RateLimit-Reset': rateLimitResult.info.resetTime.toISOString(),
            });

            // Process the metric
            const result = await this.metricsService.ingestMetric(request.body, userId);

            if (!result.success) {
                return reply.status(400).send({
                    error: 'Validation failed',
                    details: result.errors,
                });
            }

            // Check project-specific rate limits
            const projectRateLimit = await this.projectRateLimiter.checkLimit(result.data.projectId);
            if (!projectRateLimit.allowed) {
                logger.warn('Project rate limit exceeded', {
                    projectId: result.data.projectId,
                    userId,
                });
            }

            return reply.status(201).send({
                success: true,
                data: {
                    id: result.data.time.toISOString(),
                    projectId: result.data.projectId,
                    environment: result.data.environment,
                    endpoint: result.data.endpoint,
                    timestamp: result.data.time,
                },
            });
        } catch (error) {
            logger.error('Error submitting metric:', error);
            return reply.status(500).send({
                error: 'Internal server error',
            });
        }
    }

    /**
     * Submit a batch of metrics
     */
    async submitMetricBatch(request: FastifyRequest, reply: FastifyReply) {
        try {
            const userId = (request as any).user?.id;
            const clientIp = request.ip;

            // Apply batch rate limiting
            const rateLimitResult = await this.checkRateLimit(userId, clientIp, 'batch');
            if (!rateLimitResult.allowed) {
                return reply.status(429).send({
                    error: 'Rate limit exceeded',
                    retryAfter: rateLimitResult.info.resetTime,
                    limit: rateLimitResult.info.limit,
                    remaining: rateLimitResult.info.remaining,
                });
            }

            // Set rate limit headers
            reply.headers({
                'X-RateLimit-Limit': rateLimitResult.info.limit.toString(),
                'X-RateLimit-Remaining': rateLimitResult.info.remaining.toString(),
                'X-RateLimit-Reset': rateLimitResult.info.resetTime.toISOString(),
            });

            // Process the batch
            const result = await this.metricsService.ingestMetricBatch(request.body, userId);

            if (!result.success) {
                return reply.status(400).send({
                    error: 'Batch validation failed',
                    details: result.errors,
                });
            }

            return reply.status(201).send({
                success: true,
                data: {
                    processed: result.processed,
                    failed: result.failed,
                    timestamp: new Date().toISOString(),
                },
            });
        } catch (error) {
            logger.error('Error submitting metric batch:', error);
            return reply.status(500).send({
                error: 'Internal server error',
            });
        }
    }

    /**
     * Get latest metrics for a project
     */
    async getLatestMetrics(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { projectId } = request.params as { projectId: string };
            const { environment, limit } = request.query as { environment?: string; limit?: string };
            const userId = (request as any).user?.id;

            // Validate project access
            const hasAccess = await this.metricsService.validateProjectAccess(projectId, userId);
            if (!hasAccess) {
                return reply.status(403).send({
                    error: 'Access denied to project',
                });
            }

            const limitNum = limit ? parseInt(limit, 10) : 100;
            if (limitNum > 1000) {
                return reply.status(400).send({
                    error: 'Limit cannot exceed 1000',
                });
            }

            const metrics = await this.metricsService.getLatestMetrics(projectId, environment, limitNum);

            return reply.send({
                success: true,
                data: metrics,
                count: metrics.length,
            });
        } catch (error) {
            logger.error('Error getting latest metrics:', error);
            return reply.status(500).send({
                error: 'Internal server error',
            });
        }
    }

    /**
     * Get metrics summary for a project
     */
    async getMetricsSummary(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { projectId } = request.params as { projectId: string };
            const { startTime, endTime } = request.query as { startTime?: string; endTime?: string };
            const userId = (request as any).user?.id;

            // Validate project access
            const hasAccess = await this.metricsService.validateProjectAccess(projectId, userId);
            if (!hasAccess) {
                return reply.status(403).send({
                    error: 'Access denied to project',
                });
            }

            const start = startTime ? new Date(startTime) : undefined;
            const end = endTime ? new Date(endTime) : undefined;

            const summary = await this.metricsService.getMetricsSummary(projectId, start, end);

            return reply.send({
                success: true,
                data: summary,
            });
        } catch (error) {
            logger.error('Error getting metrics summary:', error);
            return reply.status(500).send({
                error: 'Internal server error',
            });
        }
    }

    /**
     * Health check endpoint
     */
    async healthCheck(request: FastifyRequest, reply: FastifyReply) {
        try {
            // Check Redis connection
            await redis.getClient().ping();

            return reply.send({
                status: 'healthy',
                service: 'metrics-collection',
                timestamp: new Date().toISOString(),
                version: '1.0.0',
            });
        } catch (error) {
            logger.error('Health check failed:', error);
            return reply.status(503).send({
                status: 'unhealthy',
                service: 'metrics-collection',
                error: 'Service dependencies unavailable',
            });
        }
    }

    /**
     * Check rate limits for different types of requests
     */
    private async checkRateLimit(userId?: string, clientIp?: string, type: 'single' | 'batch' = 'single') {
        const identifier = userId || clientIp || 'anonymous';

        if (type === 'batch') {
            return await this.batchRateLimiter.checkLimit(identifier);
        }

        if (userId) {
            return await this.userRateLimiter.checkLimit(userId);
        } else {
            return await this.ipRateLimiter.checkLimit(clientIp || 'unknown');
        }
    }
}