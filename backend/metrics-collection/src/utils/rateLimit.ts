import Redis from 'ioredis';
import { RateLimitInfo } from '../types/metrics';

export interface RateLimitConfig {
    windowMs: number; // Time window in milliseconds
    maxRequests: number; // Maximum requests per window
    keyGenerator?: (identifier: string) => string;
}

export class RateLimiter {
    private redis: Redis;
    private config: RateLimitConfig;

    constructor(redis: Redis, config: RateLimitConfig) {
        this.redis = redis;
        this.config = config;
    }

    /**
     * Check if request is within rate limit
     */
    async checkLimit(identifier: string): Promise<{
        allowed: boolean;
        info: RateLimitInfo;
    }> {
        const key = this.config.keyGenerator
            ? this.config.keyGenerator(identifier)
            : `rate_limit:${identifier}`;

        const window = Math.floor(Date.now() / this.config.windowMs);
        const windowKey = `${key}:${window}`;

        try {
            // Use Redis pipeline for atomic operations
            const pipeline = this.redis.pipeline();
            pipeline.incr(windowKey);
            pipeline.expire(windowKey, Math.ceil(this.config.windowMs / 1000));

            const results = await pipeline.exec();

            if (!results || results.length < 2) {
                throw new Error('Redis pipeline failed');
            }

            const count = results[0][1] as number;
            const resetTime = new Date((window + 1) * this.config.windowMs);

            const info: RateLimitInfo = {
                limit: this.config.maxRequests,
                remaining: Math.max(0, this.config.maxRequests - count),
                resetTime,
            };

            return {
                allowed: count <= this.config.maxRequests,
                info,
            };
        } catch (error) {
            console.error('Rate limit check failed:', error);
            // Fail open - allow request if Redis is unavailable
            return {
                allowed: true,
                info: {
                    limit: this.config.maxRequests,
                    remaining: this.config.maxRequests,
                    resetTime: new Date(Date.now() + this.config.windowMs),
                },
            };
        }
    }

    /**
     * Get current rate limit status without incrementing
     */
    async getStatus(identifier: string): Promise<RateLimitInfo> {
        const key = this.config.keyGenerator
            ? this.config.keyGenerator(identifier)
            : `rate_limit:${identifier}`;

        const window = Math.floor(Date.now() / this.config.windowMs);
        const windowKey = `${key}:${window}`;

        try {
            const count = await this.redis.get(windowKey);
            const currentCount = count ? parseInt(count, 10) : 0;

            return {
                limit: this.config.maxRequests,
                remaining: Math.max(0, this.config.maxRequests - currentCount),
                resetTime: new Date((window + 1) * this.config.windowMs),
            };
        } catch (error) {
            console.error('Rate limit status check failed:', error);
            return {
                limit: this.config.maxRequests,
                remaining: this.config.maxRequests,
                resetTime: new Date(Date.now() + this.config.windowMs),
            };
        }
    }
}

// Rate limit configurations
export const RATE_LIMIT_CONFIGS = {
    // Per user rate limits
    USER_METRICS: {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 1000, // 1000 requests per minute per user
        keyGenerator: (userId: string) => `user_metrics:${userId}`,
    },

    // Per IP rate limits (for unauthenticated requests)
    IP_METRICS: {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 100, // 100 requests per minute per IP
        keyGenerator: (ip: string) => `ip_metrics:${ip}`,
    },

    // Per project rate limits
    PROJECT_METRICS: {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 5000, // 5000 requests per minute per project
        keyGenerator: (projectId: string) => `project_metrics:${projectId}`,
    },

    // Batch ingestion rate limits
    BATCH_METRICS: {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 100, // 100 batch requests per minute
        keyGenerator: (identifier: string) => `batch_metrics:${identifier}`,
    },
} as const;