import { Request, Response, NextFunction } from 'express';
import { createClient } from 'redis';
import config from '../config';
import { logger } from '../utils/logger';

class RateLimiter {
    private redisClient: any;
    private connected: boolean = false;

    constructor() {
        this.initRedis();
    }

    private async initRedis() {
        try {
            this.redisClient = createClient({
                url: config.redis.url,
                password: config.redis.password
            });

            this.redisClient.on('error', (err: Error) => {
                logger.error('Redis client error', { error: err.message });
                this.connected = false;
            });

            this.redisClient.on('connect', () => {
                logger.info('Redis client connected for rate limiting');
                this.connected = true;
            });

            await this.redisClient.connect();
        } catch (error: any) {
            logger.error('Failed to initialize Redis for rate limiting', { error: error.message });
            this.connected = false;
        }
    }

    async checkRateLimit(
        identifier: string,
        windowMs: number = config.rateLimit.windowMs,
        maxRequests: number = config.rateLimit.maxRequests
    ): Promise<{
        allowed: boolean;
        remaining: number;
        resetTime: number;
        totalRequests: number;
    }> {
        if (!this.connected) {
            // If Redis is not available, allow the request but log the issue
            logger.warn('Rate limiting unavailable - Redis not connected');
            return {
                allowed: true,
                remaining: maxRequests - 1,
                resetTime: Date.now() + windowMs,
                totalRequests: 1
            };
        }

        const now = Date.now();
        const windowStart = now - windowMs;
        const key = `rate_limit:${identifier}`;

        try {
            // Use Redis sorted set to track requests in the time window
            const pipeline = this.redisClient.multi();

            // Remove expired entries
            pipeline.zRemRangeByScore(key, 0, windowStart);

            // Count current requests in window
            pipeline.zCard(key);

            // Add current request
            pipeline.zAdd(key, { score: now, value: `${now}-${Math.random()}` });

            // Set expiration
            pipeline.expire(key, Math.ceil(windowMs / 1000));

            const results = await pipeline.exec();
            const currentRequests = results[1][1] as number;

            const allowed = currentRequests < maxRequests;
            const remaining = Math.max(0, maxRequests - currentRequests - 1);
            const resetTime = now + windowMs;

            return {
                allowed,
                remaining,
                resetTime,
                totalRequests: currentRequests + 1
            };

        } catch (error: any) {
            logger.error('Rate limit check failed', {
                error: error.message,
                identifier
            });

            // On error, allow the request
            return {
                allowed: true,
                remaining: maxRequests - 1,
                resetTime: now + windowMs,
                totalRequests: 1
            };
        }
    }
}

const rateLimiter = new RateLimiter();

export const createRateLimitMiddleware = (
    options: {
        windowMs?: number;
        maxRequests?: number;
        keyGenerator?: (req: Request) => string;
        skipSuccessfulRequests?: boolean;
        skipFailedRequests?: boolean;
    } = {}
) => {
    const {
        windowMs = config.rateLimit.windowMs,
        maxRequests = config.rateLimit.maxRequests,
        keyGenerator = (req: Request) => req.ip || 'unknown',
        skipSuccessfulRequests = false,
        skipFailedRequests = false
    } = options;

    return async (req: Request, res: Response, next: NextFunction) => {
        const identifier = keyGenerator(req);

        try {
            const result = await rateLimiter.checkRateLimit(identifier, windowMs, maxRequests);

            // Set rate limit headers
            res.set({
                'X-RateLimit-Limit': maxRequests.toString(),
                'X-RateLimit-Remaining': result.remaining.toString(),
                'X-RateLimit-Reset': new Date(result.resetTime).toISOString()
            });

            if (!result.allowed) {
                logger.warn('Rate limit exceeded', {
                    identifier,
                    totalRequests: result.totalRequests,
                    maxRequests,
                    windowMs
                });

                return res.status(429).json({
                    error: 'Too many requests',
                    code: 'RATE_LIMIT_EXCEEDED',
                    details: {
                        limit: maxRequests,
                        windowMs,
                        resetTime: result.resetTime
                    }
                });
            }

            // Track the response to potentially skip counting
            if (skipSuccessfulRequests || skipFailedRequests) {
                const originalSend = res.send;
                res.send = function (body) {
                    const statusCode = res.statusCode;
                    const shouldSkip =
                        (skipSuccessfulRequests && statusCode < 400) ||
                        (skipFailedRequests && statusCode >= 400);

                    if (shouldSkip) {
                        // Would need to implement request removal logic here
                        logger.debug('Skipping rate limit count for request', {
                            statusCode,
                            identifier
                        });
                    }

                    return originalSend.call(this, body);
                };
            }

            next();

        } catch (error: any) {
            logger.error('Rate limiting middleware error', {
                error: error.message,
                identifier
            });

            // On error, allow the request to proceed
            next();
        }
    };
};

// Default rate limit middleware
export const rateLimitMiddleware = createRateLimitMiddleware();

// AI-specific rate limiting (more restrictive)
export const aiRateLimitMiddleware = createRateLimitMiddleware({
    windowMs: 60000, // 1 minute
    maxRequests: 10,  // 10 AI requests per minute
    keyGenerator: (req: any) => {
        // Rate limit by user ID if authenticated, otherwise by IP
        return req.user?.id || req.ip || 'unknown';
    }
});