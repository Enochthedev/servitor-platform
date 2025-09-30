import { LoadTestService } from '../../services/LoadTestService';
import { LoadTestConfiguration } from '../../types/loadTest';
import { spawn } from 'child_process';
import { promises as fs } from 'fs';

// Mock child_process
jest.mock('child_process');
const mockedSpawn = spawn as jest.MockedFunction<typeof spawn>;

// Mock fs
jest.mock('fs', () => ({
    promises: {
        mkdir: jest.fn(),
        writeFile: jest.fn(),
        readFile: jest.fn(),
        unlink: jest.fn()
    },
    existsSync: jest.fn().mockReturnValue(true),
    mkdirSync: jest.fn()
}));
const mockedFs = fs as jest.Mocked<typeof fs>;

describe('LoadTestService', () => {
    let service: LoadTestService;
    let mockConfiguration: LoadTestConfiguration;

    beforeEach(() => {
        service = new LoadTestService();

        mockConfiguration = {
            projectId: '123e4567-e89b-12d3-a456-426614174000',
            environment: 'staging',
            baseUrl: 'https://api.example.com',
            endpoints: [
                {
                    path: '/users',
                    method: 'GET',
                    expectedStatus: 200,
                    weight: 1
                },
                {
                    path: '/users',
                    method: 'POST',
                    body: { name: 'Test User' },
                    expectedStatus: 201,
                    weight: 2
                }
            ],
            duration: 60,
            concurrency: 10,
            rampUpDuration: 10,
            thresholds: {
                avgLatency: 500,
                p95Latency: 1000,
                errorRate: 5,
                throughput: 100
            },
            options: {
                userAgent: 'LoadTest/1.0',
                timeout: 30,
                keepAlive: true,
                authToken: 'test-token'
            }
        };

        jest.clearAllMocks();
    });

    describe('executeLoadTest', () => {
        it('should execute a load test successfully', async () => {
            // Mock file operations
            mockedFs.mkdir.mockResolvedValue(undefined);
            mockedFs.writeFile.mockResolvedValue(undefined);
            mockedFs.readFile
                .mockResolvedValueOnce(JSON.stringify({
                    metrics: {
                        http_reqs: { count: 1000, rate: 16.67 },
                        http_req_failed: { count: 50 },
                        http_req_duration: {
                            avg: 250,
                            'p(95)': 800,
                            'p(99)': 1200,
                            min: 50,
                            max: 2000
                        }
                    },
                    thresholds: {}
                }))
                .mockResolvedValueOnce(''); // Empty detailed results

            // Mock k6 process
            const mockProcess = {
                stdout: { on: jest.fn() },
                stderr: { on: jest.fn() },
                on: jest.fn()
            };

            mockedSpawn.mockReturnValue(mockProcess as any);

            // Simulate successful process completion
            setTimeout(() => {
                const onClose = mockProcess.on.mock.calls.find(call => call[0] === 'close')?.[1];
                if (onClose) onClose(0);
            }, 10);

            const result = await service.executeLoadTest(mockConfiguration);

            expect(result.status).toBe('completed');
            expect(result.projectId).toBe(mockConfiguration.projectId);
            expect(result.environment).toBe(mockConfiguration.environment);
            expect(result.results).toBeDefined();
            expect(result.results?.summary.totalRequests).toBe(1000);
            expect(result.results?.summary.failedRequests).toBe(50);
            expect(result.results?.summary.avgLatency).toBe(250);
        });

        it('should handle k6 process failure', async () => {
            // Mock file operations
            mockedFs.mkdir.mockResolvedValue(undefined);
            mockedFs.writeFile.mockResolvedValue(undefined);

            // Mock k6 process
            const mockProcess = {
                stdout: { on: jest.fn() },
                stderr: { on: jest.fn() },
                on: jest.fn()
            };

            mockedSpawn.mockReturnValue(mockProcess as any);

            // Simulate process failure
            setTimeout(() => {
                const onClose = mockProcess.on.mock.calls.find(call => call[0] === 'close')?.[1];
                if (onClose) onClose(1);
            }, 10);

            const result = await service.executeLoadTest(mockConfiguration);

            expect(result.status).toBe('failed');
            expect(result.error).toBeDefined();
        });

        it('should handle file system errors', async () => {
            // Mock file system error
            mockedFs.mkdir.mockRejectedValue(new Error('Permission denied'));

            const result = await service.executeLoadTest(mockConfiguration);

            expect(result.status).toBe('failed');
            expect(result.error).toContain('Permission denied');
        });
    });

    describe('buildK6Script', () => {
        it('should generate valid K6 script', async () => {
            // Access private method for testing
            const buildK6Script = (service as any).buildK6Script.bind(service);
            const script = buildK6Script(mockConfiguration);

            expect(script).toContain('import http from \'k6/http\'');
            expect(script).toContain('export const options');
            expect(script).toContain(mockConfiguration.baseUrl);
            expect(script).toContain('Bearer test-token');
            expect(script).toContain('LoadTest/1.0');
        });
    });

    describe('buildK6Config', () => {
        it('should build correct K6 configuration', () => {
            // Access private method for testing
            const buildK6Config = (service as any).buildK6Config.bind(service);
            const config = buildK6Config(mockConfiguration);

            expect(config.stages).toHaveLength(2);
            expect(config.stages?.[0]).toEqual({
                duration: '10s',
                target: 10
            });
            expect(config.stages?.[1]).toEqual({
                duration: '60s',
                target: 10
            });

            expect(config.thresholds).toBeDefined();
            expect(config.thresholds?.['http_req_duration']).toContain('avg<500');
            expect(config.thresholds?.['http_req_duration']).toContain('p(95)<1000');
            expect(config.thresholds?.['errors']).toContain('rate<0.05');
            expect(config.thresholds?.['http_reqs']).toContain('rate>100');
        });

        it('should handle configuration without ramp-up', () => {
            const configWithoutRampUp = { ...mockConfiguration };
            delete configWithoutRampUp.rampUpDuration;

            const buildK6Config = (service as any).buildK6Config.bind(service);
            const config = buildK6Config(configWithoutRampUp);

            expect(config.stages).toHaveLength(1);
            expect(config.stages?.[0]).toEqual({
                duration: '60s',
                target: 10
            });
        });

        it('should handle configuration without thresholds', () => {
            const configWithoutThresholds = { ...mockConfiguration };
            delete configWithoutThresholds.thresholds;

            const buildK6Config = (service as any).buildK6Config.bind(service);
            const config = buildK6Config(configWithoutThresholds);

            expect(config.thresholds).toEqual({});
        });
    });

    describe('transformK6Results', () => {
        it('should transform K6 results correctly', () => {
            const summaryData = {
                metrics: {
                    http_reqs: { count: 1000, rate: 16.67 },
                    http_req_failed: { count: 50 },
                    http_req_duration: {
                        avg: 250,
                        'p(95)': 800,
                        'p(99)': 1200,
                        min: 50,
                        max: 2000,
                        'p(50)': 200,
                        'p(75)': 300,
                        'p(90)': 600,
                        'p(99.9)': 1800
                    }
                },
                thresholds: {
                    'http_req_duration': {
                        thresholds: [
                            { threshold: 500, value: 250, failed: false, source: 'avg<500' }
                        ]
                    }
                }
            };

            const detailedResults = [
                {
                    type: 'Point',
                    metric: 'http_req_duration',
                    data: { value: 100, time: '2023-01-01T00:00:00Z' }
                },
                {
                    type: 'Point',
                    metric: 'http_reqs',
                    data: {
                        value: 1,
                        time: '2023-01-01T00:00:00Z',
                        tags: { status: '200', endpoint: '/users', method: 'GET' }
                    }
                }
            ];

            const transformK6Results = (service as any).transformK6Results.bind(service);
            const results = transformK6Results(summaryData, detailedResults, mockConfiguration);

            expect(results.summary.totalRequests).toBe(1000);
            expect(results.summary.successfulRequests).toBe(950);
            expect(results.summary.failedRequests).toBe(50);
            expect(results.summary.avgLatency).toBe(250);
            expect(results.summary.p95Latency).toBe(800);
            expect(results.summary.p99Latency).toBe(1200);
            expect(results.summary.errorRate).toBe(5);

            expect(results.metrics.responseTimePercentiles).toHaveLength(6);
            expect(results.metrics.responseTimePercentiles[0]).toEqual({
                percentile: 50,
                latency: 200
            });

            expect(results.thresholdResults).toHaveLength(1);
            expect(results.thresholdResults[0]).toEqual({
                metric: 'http_req_duration',
                threshold: 500,
                actual: 250,
                passed: true,
                description: 'avg<500'
            });
        });
    });

    describe('buildLatencyDistribution', () => {
        it('should build latency distribution correctly', () => {
            const detailedResults = [
                { type: 'Point', metric: 'http_req_duration', data: { value: 5 } },
                { type: 'Point', metric: 'http_req_duration', data: { value: 25 } },
                { type: 'Point', metric: 'http_req_duration', data: { value: 75 } },
                { type: 'Point', metric: 'http_req_duration', data: { value: 250 } },
                { type: 'Point', metric: 'http_req_duration', data: { value: 750 } },
                { type: 'Point', metric: 'http_req_duration', data: { value: 2500 } },
                { type: 'Point', metric: 'http_req_duration', data: { value: 7500 } }
            ];

            const buildLatencyDistribution = (service as any).buildLatencyDistribution.bind(service);
            const distribution = buildLatencyDistribution(detailedResults);

            expect(distribution['0-10ms']).toBe(1);
            expect(distribution['10-50ms']).toBe(1);
            expect(distribution['50-100ms']).toBe(1);
            expect(distribution['100-500ms']).toBe(1);
            expect(distribution['500ms-1s']).toBe(1);
            expect(distribution['1s-5s']).toBe(1);
            expect(distribution['5s+']).toBe(1);
        });
    });

    describe('cleanupTestFiles', () => {
        it('should cleanup test files', async () => {
            mockedFs.unlink.mockResolvedValue(undefined);

            await service.cleanupTestFiles('test-123');

            expect(mockedFs.unlink).toHaveBeenCalledTimes(3);
            expect(mockedFs.unlink).toHaveBeenCalledWith(expect.stringContaining('test-123.js'));
            expect(mockedFs.unlink).toHaveBeenCalledWith(expect.stringContaining('test-123.json'));
            expect(mockedFs.unlink).toHaveBeenCalledWith(expect.stringContaining('test-123-summary.json'));
        });

        it('should handle cleanup errors gracefully', async () => {
            mockedFs.unlink.mockRejectedValue(new Error('File not found'));

            // Should not throw
            await expect(service.cleanupTestFiles('test-123')).resolves.toBeUndefined();
        });
    });
});