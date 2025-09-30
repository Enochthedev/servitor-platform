import Queue from 'bull';
import Redis from 'ioredis';
import { LoadTestConfiguration, TestQueueJob, LoadTestRun } from '../types/loadTest';
import { LoadTestService } from './LoadTestService';
import { logger } from '../utils/logger';

export class TestQueueService {
    private redis: Redis;
    private testQueue: Queue.Queue<TestQueueJob>;
    private loadTestService: LoadTestService;

    constructor() {
        // Initialize Redis connection
        this.redis = new Redis({
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT || '6379'),
            password: process.env.REDIS_PASSWORD,
            db: parseInt(process.env.REDIS_DB || '0'),
            retryDelayOnFailover: 100,
            maxRetriesPerRequest: 3,
            lazyConnect: true
        });

        // Initialize Bull queue
        this.testQueue = new Queue('load-test-queue', {
            redis: {
                host: process.env.REDIS_HOST || 'localhost',
                port: parseInt(process.env.REDIS_PORT || '6379'),
                password: process.env.REDIS_PASSWORD,
                db: parseInt(process.env.REDIS_DB || '0')
            },
            defaultJobOptions: {
                removeOnComplete: 10, // Keep last 10 completed jobs
                removeOnFail: 50,     // Keep last 50 failed jobs
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 2000
                }
            }
        });

        this.loadTestService = new LoadTestService();
        this.setupQueueProcessors();
        this.setupQueueEventHandlers();
    }

    private setupQueueProcessors(): void {
        // Process load test jobs
        this.testQueue.process('execute-load-test', 1, async (job) => {
            const { testId, configuration } = job.data;

            logger.info(`Processing load test job ${testId}`);

            try {
                // Update job progress
                await job.progress(10);

                // Execute the load test
                const result = await this.loadTestService.executeLoadTest(configuration);

                await job.progress(100);

                // Store result in Redis for retrieval
                await this.storeTestResult(testId, result);

                logger.info(`Load test job ${testId} completed successfully`);
                return result;

            } catch (error) {
                logger.error(`Load test job ${testId} failed:`, error);
                throw error;
            }
        });
    }

    private setupQueueEventHandlers(): void {
        this.testQueue.on('completed', (job, result) => {
            logger.info(`Job ${job.id} completed with result:`, result.id);
        });

        this.testQueue.on('failed', (job, err) => {
            logger.error(`Job ${job.id} failed:`, err.message);
        });

        this.testQueue.on('stalled', (job) => {
            logger.warn(`Job ${job.id} stalled`);
        });

        this.testQueue.on('progress', (job, progress) => {
            logger.debug(`Job ${job.id} progress: ${progress}%`);
        });
    }

    async queueLoadTest(configuration: LoadTestConfiguration, options?: {
        priority?: number;
        delay?: number;
        attempts?: number;
    }): Promise<string> {
        const testId = `test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

        const jobData: TestQueueJob = {
            testId,
            configuration,
            priority: options?.priority || 0,
            attempts: options?.attempts || 3
        };

        const jobOptions: Queue.JobOptions = {
            priority: options?.priority || 0,
            delay: options?.delay || 0,
            attempts: options?.attempts || 3,
            jobId: testId
        };

        try {
            const job = await this.testQueue.add('execute-load-test', jobData, jobOptions);

            logger.info(`Queued load test ${testId} with job ID ${job.id}`);

            // Store initial test status
            await this.storeTestStatus(testId, {
                id: testId,
                projectId: configuration.projectId,
                environment: configuration.environment,
                configuration,
                status: 'queued',
                createdAt: new Date(),
                updatedAt: new Date()
            });

            return testId;

        } catch (error) {
            logger.error('Failed to queue load test:', error);
            throw new Error(`Failed to queue load test: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    async getTestStatus(testId: string): Promise<LoadTestRun | null> {
        try {
            const statusKey = `test:status:${testId}`;
            const statusData = await this.redis.get(statusKey);

            if (!statusData) {
                return null;
            }

            const testRun = JSON.parse(statusData);

            // Convert date strings back to Date objects
            testRun.createdAt = new Date(testRun.createdAt);
            testRun.updatedAt = new Date(testRun.updatedAt);
            if (testRun.startTime) testRun.startTime = new Date(testRun.startTime);
            if (testRun.endTime) testRun.endTime = new Date(testRun.endTime);

            return testRun;

        } catch (error) {
            logger.error(`Failed to get test status for ${testId}:`, error);
            return null;
        }
    }

    async getTestResult(testId: string): Promise<LoadTestRun | null> {
        try {
            const resultKey = `test:result:${testId}`;
            const resultData = await this.redis.get(resultKey);

            if (!resultData) {
                return null;
            }

            const testRun = JSON.parse(resultData);

            // Convert date strings back to Date objects
            testRun.createdAt = new Date(testRun.createdAt);
            testRun.updatedAt = new Date(testRun.updatedAt);
            if (testRun.startTime) testRun.startTime = new Date(testRun.startTime);
            if (testRun.endTime) testRun.endTime = new Date(testRun.endTime);

            return testRun;

        } catch (error) {
            logger.error(`Failed to get test result for ${testId}:`, error);
            return null;
        }
    }

    async cancelTest(testId: string): Promise<boolean> {
        try {
            // Find and remove the job from the queue
            const job = await this.testQueue.getJob(testId);

            if (job) {
                await job.remove();
                logger.info(`Removed queued job ${testId}`);
            }

            // Try to cancel running test
            const cancelled = await this.loadTestService.cancelLoadTest(testId);

            if (cancelled) {
                // Update test status
                const testStatus = await this.getTestStatus(testId);
                if (testStatus) {
                    testStatus.status = 'cancelled';
                    testStatus.endTime = new Date();
                    testStatus.updatedAt = new Date();
                    await this.storeTestStatus(testId, testStatus);
                }
            }

            return cancelled;

        } catch (error) {
            logger.error(`Failed to cancel test ${testId}:`, error);
            return false;
        }
    }

    async getQueueStats(): Promise<{
        waiting: number;
        active: number;
        completed: number;
        failed: number;
        delayed: number;
    }> {
        try {
            const [waiting, active, completed, failed, delayed] = await Promise.all([
                this.testQueue.getWaiting(),
                this.testQueue.getActive(),
                this.testQueue.getCompleted(),
                this.testQueue.getFailed(),
                this.testQueue.getDelayed()
            ]);

            return {
                waiting: waiting.length,
                active: active.length,
                completed: completed.length,
                failed: failed.length,
                delayed: delayed.length
            };

        } catch (error) {
            logger.error('Failed to get queue stats:', error);
            return {
                waiting: 0,
                active: 0,
                completed: 0,
                failed: 0,
                delayed: 0
            };
        }
    }

    async getActiveTests(): Promise<LoadTestRun[]> {
        try {
            const activeJobs = await this.testQueue.getActive();
            const activeTests: LoadTestRun[] = [];

            for (const job of activeJobs) {
                const testStatus = await this.getTestStatus(job.data.testId);
                if (testStatus) {
                    activeTests.push(testStatus);
                }
            }

            return activeTests;

        } catch (error) {
            logger.error('Failed to get active tests:', error);
            return [];
        }
    }

    async getTestHistory(projectId: string, limit: number = 50): Promise<LoadTestRun[]> {
        try {
            const pattern = `test:result:*`;
            const keys = await this.redis.keys(pattern);
            const results: LoadTestRun[] = [];

            // Get all test results
            const pipeline = this.redis.pipeline();
            keys.forEach(key => pipeline.get(key));
            const responses = await pipeline.exec();

            if (responses) {
                for (const [error, result] of responses) {
                    if (!error && result) {
                        try {
                            const testRun = JSON.parse(result as string);
                            if (testRun.projectId === projectId) {
                                // Convert date strings back to Date objects
                                testRun.createdAt = new Date(testRun.createdAt);
                                testRun.updatedAt = new Date(testRun.updatedAt);
                                if (testRun.startTime) testRun.startTime = new Date(testRun.startTime);
                                if (testRun.endTime) testRun.endTime = new Date(testRun.endTime);

                                results.push(testRun);
                            }
                        } catch (parseError) {
                            logger.warn('Failed to parse test result:', parseError);
                        }
                    }
                }
            }

            // Sort by creation date (newest first) and limit
            return results
                .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
                .slice(0, limit);

        } catch (error) {
            logger.error(`Failed to get test history for project ${projectId}:`, error);
            return [];
        }
    }

    private async storeTestStatus(testId: string, testRun: LoadTestRun): Promise<void> {
        try {
            const statusKey = `test:status:${testId}`;
            await this.redis.setex(statusKey, 3600, JSON.stringify(testRun)); // Expire after 1 hour
        } catch (error) {
            logger.error(`Failed to store test status for ${testId}:`, error);
        }
    }

    private async storeTestResult(testId: string, testRun: LoadTestRun): Promise<void> {
        try {
            const resultKey = `test:result:${testId}`;
            await this.redis.setex(resultKey, 86400 * 7, JSON.stringify(testRun)); // Expire after 7 days
        } catch (error) {
            logger.error(`Failed to store test result for ${testId}:`, error);
        }
    }

    async cleanup(): Promise<void> {
        try {
            await this.testQueue.close();
            await this.redis.quit();
            logger.info('Test queue service cleaned up');
        } catch (error) {
            logger.error('Failed to cleanup test queue service:', error);
        }
    }

    // Health check method
    async isHealthy(): Promise<boolean> {
        try {
            await this.redis.ping();
            return true;
        } catch (error) {
            logger.error('Test queue service health check failed:', error);
            return false;
        }
    }
}