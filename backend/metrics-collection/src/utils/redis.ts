import Redis from 'ioredis';
import { logger } from './logger';

class RedisConnection {
    private client: Redis | null = null;
    private subscriber: Redis | null = null;
    private publisher: Redis | null = null;

    /**
     * Initialize Redis connection
     */
    async initialize(): Promise<void> {
        const redisConfig = {
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT || '6379'),
            password: process.env.REDIS_PASSWORD,
            db: parseInt(process.env.REDIS_DB || '0'),
            retryDelayOnFailover: 100,
            maxRetriesPerRequest: 3,
            lazyConnect: true,
        };

        try {
            // Main Redis client
            this.client = new Redis(redisConfig);

            // Subscriber client (separate connection for pub/sub)
            this.subscriber = new Redis(redisConfig);

            // Publisher client (separate connection for pub/sub)
            this.publisher = new Redis(redisConfig);

            // Set up error handlers
            this.client.on('error', (error) => {
                logger.error('Redis client error:', error);
            });

            this.subscriber.on('error', (error) => {
                logger.error('Redis subscriber error:', error);
            });

            this.publisher.on('error', (error) => {
                logger.error('Redis publisher error:', error);
            });

            // Test connections
            await Promise.all([
                this.client.ping(),
                this.subscriber.ping(),
                this.publisher.ping(),
            ]);

            logger.info('Redis connections initialized successfully');
        } catch (error) {
            logger.error('Failed to initialize Redis connections:', error);
            throw error;
        }
    }

    /**
     * Get the main Redis client
     */
    getClient(): Redis {
        if (!this.client) {
            throw new Error('Redis client not initialized');
        }
        return this.client;
    }

    /**
     * Get the subscriber client
     */
    getSubscriber(): Redis {
        if (!this.subscriber) {
            throw new Error('Redis subscriber not initialized');
        }
        return this.subscriber;
    }

    /**
     * Get the publisher client
     */
    getPublisher(): Redis {
        if (!this.publisher) {
            throw new Error('Redis publisher not initialized');
        }
        return this.publisher;
    }

    /**
     * Publish real-time metric update
     */
    async publishMetricUpdate(projectId: string, environment: string, metric: any): Promise<void> {
        if (!this.publisher) {
            return;
        }

        try {
            const channel = `metrics:${projectId}:${environment}`;
            const message = JSON.stringify({
                type: 'metric_update',
                projectId,
                environment,
                data: metric,
                timestamp: new Date().toISOString(),
            });

            await this.publisher.publish(channel, message);
        } catch (error) {
            logger.error('Failed to publish metric update:', error);
        }
    }

    /**
     * Subscribe to metric updates for a project
     */
    async subscribeToMetrics(
        projectId: string,
        environment: string,
        callback: (message: any) => void
    ): Promise<void> {
        if (!this.subscriber) {
            return;
        }

        try {
            const channel = `metrics:${projectId}:${environment}`;

            this.subscriber.on('message', (receivedChannel, message) => {
                if (receivedChannel === channel) {
                    try {
                        const parsedMessage = JSON.parse(message);
                        callback(parsedMessage);
                    } catch (error) {
                        logger.error('Failed to parse Redis message:', error);
                    }
                }
            });

            await this.subscriber.subscribe(channel);
            logger.debug(`Subscribed to metrics channel: ${channel}`);
        } catch (error) {
            logger.error('Failed to subscribe to metrics:', error);
        }
    }

    /**
     * Unsubscribe from metric updates
     */
    async unsubscribeFromMetrics(projectId: string, environment: string): Promise<void> {
        if (!this.subscriber) {
            return;
        }

        try {
            const channel = `metrics:${projectId}:${environment}`;
            await this.subscriber.unsubscribe(channel);
            logger.debug(`Unsubscribed from metrics channel: ${channel}`);
        } catch (error) {
            logger.error('Failed to unsubscribe from metrics:', error);
        }
    }

    /**
     * Cache latest metrics for quick access
     */
    async cacheLatestMetrics(projectId: string, environment: string, metrics: any[]): Promise<void> {
        if (!this.client) {
            return;
        }

        try {
            const key = `latest_metrics:${projectId}:${environment}`;
            const value = JSON.stringify({
                metrics,
                timestamp: new Date().toISOString(),
            });

            await this.client.setex(key, 300, value); // Cache for 5 minutes
        } catch (error) {
            logger.error('Failed to cache latest metrics:', error);
        }
    }

    /**
     * Get cached latest metrics
     */
    async getCachedMetrics(projectId: string, environment: string): Promise<any[] | null> {
        if (!this.client) {
            return null;
        }

        try {
            const key = `latest_metrics:${projectId}:${environment}`;
            const cached = await this.client.get(key);

            if (cached) {
                const parsed = JSON.parse(cached);
                return parsed.metrics;
            }

            return null;
        } catch (error) {
            logger.error('Failed to get cached metrics:', error);
            return null;
        }
    }

    /**
     * Close all Redis connections
     */
    async close(): Promise<void> {
        const promises: Promise<void>[] = [];

        if (this.client) {
            promises.push(this.client.quit());
        }

        if (this.subscriber) {
            promises.push(this.subscriber.quit());
        }

        if (this.publisher) {
            promises.push(this.publisher.quit());
        }

        await Promise.all(promises);

        this.client = null;
        this.subscriber = null;
        this.publisher = null;

        logger.info('Redis connections closed');
    }
}

// Create singleton instance
export const redis = new RedisConnection();

// Initialize on module load
export async function initializeRedis(): Promise<void> {
    await redis.initialize();
}

// Graceful shutdown
process.on('SIGINT', async () => {
    await redis.close();
});

process.on('SIGTERM', async () => {
    await redis.close();
});

export default redis;