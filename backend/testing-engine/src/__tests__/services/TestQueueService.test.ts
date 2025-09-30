import { TestQueueService } from '../../services/TestQueueService';
import { LoadTestConfiguration } from '../../types/loadTest';
import Queue from 'bull';
import Redis from 'ioredis';

// Mock Bull queue
jest.mock('bull');
const MockedQueue = Queue as jest.MockedClass<typeof Queue>;

// Mock Redis
jest.mock('ioredis');
const MockedRedis = Redis as jest.MockedClass<typeof Redis>;

// Mock LoadTestService
jest.mock('../../services/LoadTestService', () => ({
    LoadTestService: jest.fn().mockImplementation(() => ({
        executeLoadTest: jest.fn(),
        cancelLoadTest: jest.fn().mockResolvedValue(true)
    }))
}));

describe('TestQueueService', () => {
    let service: TestQueueService;
    let mockQueue: jest.Mocked<Queue.Queue>;
    let mockRedis: jest.Mocked<Redis>;
    let mockConfiguration: LoadTestConfiguration;

    beforeEach(() => {
        // Setup mocks
        mockQueue = {
            process: jest.fn(),
            add: jest.fn(),
            getJob: jest.fn(),
            getWaiting: jest.fn(),
            getActive: jest.fn(),
            getCompleted: jest.fn(),
            getFailed: jest.fn(),
            getDelayed: jest.fn(),
            close: jest.fn(),
            on: jest.fn()
        } as any;

        mockRedis = {
            get: jest.fn(),
            setex: jest.fn(),
            keys: jest.fn(),
            pipeline: jest.fn(),
            ping: jest.fn(),
            quit: jest.fn()
        } as any;

        MockedQueue.mockImplementation(() => mockQueue);
        MockedRedis.mockImplementation(() => mockRedis);

        service = new TestQueueService();

        mockConfiguration = {
            projectId: '123e4567-e89b-12d3-a456-426614174000',
            environment: 'staging',
            baseUrl: 'https://api.example.com',
            endpoints: [
                {
                    path: '/users',
                    method: 'GET',
                    expectedStatus: 200
                }
            ],
            duration: 60,
            concurrency: 10
        };

        jest.clearAllMocks();
    });

    describe('queueLoadTest', () => {
        it('should queue a load test successfully', async () => {
            const mockJob = {
                id: 'job-123',
                data: { testId: 'test-123' }
            };

            mockQueue.add.mockResolvedValue(mockJob as any);
            mockRedis.setex.mockResolvedValue('OK');

            const testId = await service.queueLoadTest(mockConfiguration);

            expect(testId).toMatch(/^test_\d+_[a-z0-9]+$/);
            expect(mockQueue.add).toHaveBeenCalledWith(
                'execute-load-test',
                expect.objectContaining({
                    testId,
                    configuration: mockConfiguration
                }),
                expect.objectContaining({
                    priority: 0,
                    delay: 0,
                    attempts: 3
                })
            );
            expect(mockRedis.setex).toHaveBeenCalledWith(
                `test:status:${testId}`,
                3600,
                expect.stringContaining('"status":"queued"')
            );
        });

        it('should queue a load test with custom options', async () => {
            const mockJob = {
                id: 'job-123',
                data: { testId: 'test-123' }
            };

            mockQueue.add.mockResolvedValue(mockJob as any);
            mockRedis.setex.mockResolvedValue('OK');

            const options = {
                priority: 5,
                delay: 1000,
                attempts: 2
            };

            const testId = await service.queueLoadTest(mockConfiguration, options);

            expect(mockQueue.add).toHaveBeenCalledWith(
                'execute-load-test',
                expect.objectContaining({
                    testId,
                    configuration: mockConfiguration,
                    priority: 5,
                    attempts: 2
                }),
                expect.objectContaining({
                    priority: 5,
                    delay: 1000,
                    attempts: 2
                })
            );
        });

        it('should handle queue errors', async () => {
            mockQueue.add.mockRejectedValue(new Error('Queue is full'));

            await expect(service.queueLoadTest(mockConfiguration))
                .rejects.toThrow('Failed to queue load test: Queue is full');
        });
    });

    describe('getTestStatus', () => {
        it('should return test status when found', async () => {
            const testStatus = {
                id: 'test-123',
                projectId: mockConfiguration.projectId,
                environment: mockConfiguration.environment,
                configuration: mockConfiguration,
                status: 'running',
                createdAt: '2023-01-01T00:00:00.000Z',
                updatedAt: '2023-01-01T00:01:00.000Z',
                startTime: '2023-01-01T00:00:30.000Z'
            };

            mockRedis.get.mockResolvedValue(JSON.stringify(testStatus));

            const result = await service.getTestStatus('test-123');

            expect(result).toBeDefined();
            expect(result?.id).toBe('test-123');
            expect(result?.status).toBe('running');
            expect(result?.createdAt).toBeInstanceOf(Date);
            expect(result?.updatedAt).toBeInstanceOf(Date);
            expect(result?.startTime).toBeInstanceOf(Date);
        });

        it('should return null when test not found', async () => {
            mockRedis.get.mockResolvedValue(null);

            const result = await service.getTestStatus('nonexistent-test');

            expect(result).toBeNull();
        });

        it('should handle Redis errors', async () => {
            mockRedis.get.mockRejectedValue(new Error('Redis connection failed'));

            const result = await service.getTestStatus('test-123');

            expect(result).toBeNull();
        });
    });

    describe('getTestResult', () => {
        it('should return test result when found', async () => {
            const testResult = {
                id: 'test-123',
                projectId: mockConfiguration.projectId,
                environment: mockConfiguration.environment,
                configuration: mockConfiguration,
                status: 'completed',
                results: {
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
                    }
                },
                createdAt: '2023-01-01T00:00:00.000Z',
                updatedAt: '2023-01-01T00:02:00.000Z',
                startTime: '2023-01-01T00:00:30.000Z',
                endTime: '2023-01-01T00:01:30.000Z'
            };

            mockRedis.get.mockResolvedValue(JSON.stringify(testResult));

            const result = await service.getTestResult('test-123');

            expect(result).toBeDefined();
            expect(result?.id).toBe('test-123');
            expect(result?.status).toBe('completed');
            expect(result?.results?.summary.totalRequests).toBe(1000);
            expect(result?.createdAt).toBeInstanceOf(Date);
            expect(result?.endTime).toBeInstanceOf(Date);
        });

        it('should return null when result not found', async () => {
            mockRedis.get.mockResolvedValue(null);

            const result = await service.getTestResult('nonexistent-test');

            expect(result).toBeNull();
        });
    });

    describe('cancelTest', () => {
        it('should cancel a queued test', async () => {
            const mockJob = {
                remove: jest.fn().mockResolvedValue(undefined)
            };

            mockQueue.getJob.mockResolvedValue(mockJob as any);
            mockRedis.get.mockResolvedValue(JSON.stringify({
                id: 'test-123',
                status: 'queued',
                createdAt: '2023-01-01T00:00:00.000Z',
                updatedAt: '2023-01-01T00:00:00.000Z'
            }));
            mockRedis.setex.mockResolvedValue('OK');

            const result = await service.cancelTest('test-123');

            expect(result).toBe(true);
            expect(mockJob.remove).toHaveBeenCalled();
            expect(mockRedis.setex).toHaveBeenCalledWith(
                'test:status:test-123',
                3600,
                expect.stringContaining('"status":"cancelled"')
            );
        });

        it('should handle cancellation when job not found', async () => {
            mockQueue.getJob.mockResolvedValue(null);

            const result = await service.cancelTest('nonexistent-test');

            expect(result).toBe(true); // LoadTestService.cancelLoadTest returns true by default
        });

        it('should handle cancellation errors', async () => {
            mockQueue.getJob.mockRejectedValue(new Error('Queue error'));

            const result = await service.cancelTest('test-123');

            expect(result).toBe(false);
        });
    });

    describe('getQueueStats', () => {
        it('should return queue statistics', async () => {
            mockQueue.getWaiting.mockResolvedValue([1, 2, 3] as any);
            mockQueue.getActive.mockResolvedValue([1] as any);
            mockQueue.getCompleted.mockResolvedValue([1, 2, 3, 4, 5] as any);
            mockQueue.getFailed.mockResolvedValue([1, 2] as any);
            mockQueue.getDelayed.mockResolvedValue([] as any);

            const stats = await service.getQueueStats();

            expect(stats).toEqual({
                waiting: 3,
                active: 1,
                completed: 5,
                failed: 2,
                delayed: 0
            });
        });

        it('should handle queue stats errors', async () => {
            mockQueue.getWaiting.mockRejectedValue(new Error('Queue error'));

            const stats = await service.getQueueStats();

            expect(stats).toEqual({
                waiting: 0,
                active: 0,
                completed: 0,
                failed: 0,
                delayed: 0
            });
        });
    });

    describe('getActiveTests', () => {
        it('should return active tests', async () => {
            const mockJobs = [
                { data: { testId: 'test-1' } },
                { data: { testId: 'test-2' } }
            ];

            mockQueue.getActive.mockResolvedValue(mockJobs as any);

            mockRedis.get
                .mockResolvedValueOnce(JSON.stringify({
                    id: 'test-1',
                    status: 'running',
                    createdAt: '2023-01-01T00:00:00.000Z',
                    updatedAt: '2023-01-01T00:01:00.000Z'
                }))
                .mockResolvedValueOnce(JSON.stringify({
                    id: 'test-2',
                    status: 'running',
                    createdAt: '2023-01-01T00:00:00.000Z',
                    updatedAt: '2023-01-01T00:01:00.000Z'
                }));

            const activeTests = await service.getActiveTests();

            expect(activeTests).toHaveLength(2);
            expect(activeTests[0].id).toBe('test-1');
            expect(activeTests[1].id).toBe('test-2');
        });

        it('should handle errors getting active tests', async () => {
            mockQueue.getActive.mockRejectedValue(new Error('Queue error'));

            const activeTests = await service.getActiveTests();

            expect(activeTests).toEqual([]);
        });
    });

    describe('getTestHistory', () => {
        it('should return test history for a project', async () => {
            const mockKeys = ['test:result:test-1', 'test:result:test-2', 'test:result:test-3'];
            const mockPipeline = {
                get: jest.fn().mockReturnThis(),
                exec: jest.fn().mockResolvedValue([
                    [null, JSON.stringify({
                        id: 'test-1',
                        projectId: mockConfiguration.projectId,
                        status: 'completed',
                        createdAt: '2023-01-01T00:00:00.000Z',
                        updatedAt: '2023-01-01T00:02:00.000Z'
                    })],
                    [null, JSON.stringify({
                        id: 'test-2',
                        projectId: 'different-project',
                        status: 'completed',
                        createdAt: '2023-01-01T01:00:00.000Z',
                        updatedAt: '2023-01-01T01:02:00.000Z'
                    })],
                    [null, JSON.stringify({
                        id: 'test-3',
                        projectId: mockConfiguration.projectId,
                        status: 'failed',
                        createdAt: '2023-01-01T02:00:00.000Z',
                        updatedAt: '2023-01-01T02:01:00.000Z'
                    })]
                ])
            };

            mockRedis.keys.mockResolvedValue(mockKeys);
            mockRedis.pipeline.mockReturnValue(mockPipeline as any);

            const history = await service.getTestHistory(mockConfiguration.projectId, 10);

            expect(history).toHaveLength(2); // Only tests for the specified project
            expect(history[0].id).toBe('test-3'); // Newest first
            expect(history[1].id).toBe('test-1');
            expect(mockPipeline.get).toHaveBeenCalledTimes(3);
        });

        it('should handle test history errors', async () => {
            mockRedis.keys.mockRejectedValue(new Error('Redis error'));

            const history = await service.getTestHistory(mockConfiguration.projectId);

            expect(history).toEqual([]);
        });
    });

    describe('isHealthy', () => {
        it('should return true when Redis is healthy', async () => {
            mockRedis.ping.mockResolvedValue('PONG');

            const isHealthy = await service.isHealthy();

            expect(isHealthy).toBe(true);
        });

        it('should return false when Redis is unhealthy', async () => {
            mockRedis.ping.mockRejectedValue(new Error('Connection failed'));

            const isHealthy = await service.isHealthy();

            expect(isHealthy).toBe(false);
        });
    });

    describe('cleanup', () => {
        it('should cleanup resources', async () => {
            mockQueue.close.mockResolvedValue(undefined);
            mockRedis.quit.mockResolvedValue('OK');

            await service.cleanup();

            expect(mockQueue.close).toHaveBeenCalled();
            expect(mockRedis.quit).toHaveBeenCalled();
        });

        it('should handle cleanup errors', async () => {
            mockQueue.close.mockRejectedValue(new Error('Close failed'));
            mockRedis.quit.mockRejectedValue(new Error('Quit failed'));

            // Should not throw
            await expect(service.cleanup()).resolves.toBeUndefined();
        });
    });
});