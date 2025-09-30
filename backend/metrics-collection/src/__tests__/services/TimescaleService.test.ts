import { TimescaleService, TimescaleConfig } from '../../services/TimescaleService';
import { CreateMetricDataInput } from '../../types/metrics';

// Mock pg module
jest.mock('pg', () => ({
    Pool: jest.fn().mockImplementation(() => ({
        connect: jest.fn().mockResolvedValue({
            query: jest.fn().mockResolvedValue({ rows: [{ exists: false }] }),
            release: jest.fn(),
        }),
        query: jest.fn().mockResolvedValue({
            rows: [{
                time: new Date(),
                project_id: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'test',
                endpoint: '/api/test',
                method: 'GET',
            }],
            rowCount: 1,
        }),
        on: jest.fn(),
        end: jest.fn(),
        totalCount: 0,
        idleCount: 0,
        waitingCount: 0,
    })),
}));

// Mock logger
jest.mock('../../utils/logger', () => ({
    logger: {
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
        debug: jest.fn(),
    },
}));

describe('TimescaleService', () => {
    let timescaleService: TimescaleService;
    let mockConfig: TimescaleConfig;

    beforeEach(() => {
        mockConfig = {
            host: 'localhost',
            port: 5433,
            database: 'test_db',
            user: 'test_user',
            password: 'test_password',
            ssl: false,
            maxConnections: 10,
        };

        timescaleService = new TimescaleService(mockConfig);
        jest.clearAllMocks();
    });

    describe('initialize', () => {
        it('should initialize successfully without TimescaleDB extension', async () => {
            await expect(timescaleService.initialize()).resolves.not.toThrow();
        });

        it('should handle initialization errors gracefully', async () => {
            const { Pool } = require('pg');
            Pool.mockImplementationOnce(() => ({
                connect: jest.fn().mockRejectedValue(new Error('Connection failed')),
                on: jest.fn(),
            }));

            const failingService = new TimescaleService(mockConfig);
            await expect(failingService.initialize()).rejects.toThrow('Connection failed');
        });
    });

    describe('insertMetric', () => {
        beforeEach(async () => {
            await timescaleService.initialize();
        });

        it('should insert a metric successfully', async () => {
            const metricData: CreateMetricDataInput = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production',
                endpoint: '/api/users',
                method: 'GET',
                statusCode: 200,
                latencyMs: 150,
                throughputRps: 100,
                errorRate: 0,
            };

            const result = await timescaleService.insertMetric(metricData);

            expect(result).toBeDefined();
            expect(result.projectId).toBe(metricData.projectId);
            expect(result.environment).toBe(metricData.environment);
            expect(result.endpoint).toBe(metricData.endpoint);
            expect(result.method).toBe(metricData.method);
        });

        it('should handle insert errors', async () => {
            const { Pool } = require('pg');
            const mockPool = Pool.mock.results[0].value;
            mockPool.query.mockRejectedValueOnce(new Error('Insert failed'));

            const metricData: CreateMetricDataInput = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production',
                endpoint: '/api/users',
                method: 'GET',
            };

            await expect(timescaleService.insertMetric(metricData)).rejects.toThrow('Insert failed');
        });
    });

    describe('bulkInsertMetrics', () => {
        beforeEach(async () => {
            await timescaleService.initialize();
        });

        it('should return 0 for empty array', async () => {
            const result = await timescaleService.bulkInsertMetrics([]);
            expect(result).toBe(0);
        });

        it('should bulk insert metrics successfully', async () => {
            const metrics: CreateMetricDataInput[] = [
                {
                    projectId: '123e4567-e89b-12d3-a456-426614174000',
                    environment: 'production',
                    endpoint: '/api/users',
                    method: 'GET',
                },
                {
                    projectId: '123e4567-e89b-12d3-a456-426614174000',
                    environment: 'production',
                    endpoint: '/api/posts',
                    method: 'POST',
                },
            ];

            const { Pool } = require('pg');
            const mockPool = Pool.mock.results[0].value;
            const mockClient = {
                query: jest.fn()
                    .mockResolvedValueOnce({ rows: [] }) // BEGIN
                    .mockResolvedValueOnce({ rowCount: 2 }) // INSERT
                    .mockResolvedValueOnce({ rows: [] }), // COMMIT
                release: jest.fn(),
            };
            mockPool.connect.mockResolvedValueOnce(mockClient);

            const result = await timescaleService.bulkInsertMetrics(metrics);

            expect(result).toBe(2);
            expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
            expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
        });

        it('should handle bulk insert errors with rollback', async () => {
            const metrics: CreateMetricDataInput[] = [
                {
                    projectId: '123e4567-e89b-12d3-a456-426614174000',
                    environment: 'production',
                    endpoint: '/api/users',
                    method: 'GET',
                },
            ];

            const { Pool } = require('pg');
            const mockPool = Pool.mock.results[0].value;
            const mockClient = {
                query: jest.fn()
                    .mockResolvedValueOnce({ rows: [] }) // BEGIN
                    .mockRejectedValueOnce(new Error('Insert failed')) // INSERT fails
                    .mockResolvedValueOnce({ rows: [] }), // ROLLBACK
                release: jest.fn(),
            };
            mockPool.connect.mockResolvedValueOnce(mockClient);

            await expect(timescaleService.bulkInsertMetrics(metrics)).rejects.toThrow('Insert failed');
            expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
        });
    });

    describe('queryMetrics', () => {
        beforeEach(async () => {
            await timescaleService.initialize();
        });

        it('should query raw metrics successfully', async () => {
            const projectId = '123e4567-e89b-12d3-a456-426614174000';

            const { Pool } = require('pg');
            const mockPool = Pool.mock.results[0].value;
            mockPool.query
                .mockResolvedValueOnce({ rows: [{ total: '10' }] }) // Count query
                .mockResolvedValueOnce({ // Data query
                    rows: [
                        {
                            time: new Date(),
                            project_id: projectId,
                            environment: 'production',
                            endpoint: '/api/users',
                            method: 'GET',
                            latency_ms: 150,
                        },
                    ],
                });

            const result = await timescaleService.queryMetrics(projectId, {
                aggregation: 'raw',
                limit: 10,
            });

            expect(result.total).toBe(10);
            expect(result.data).toHaveLength(1);
            expect(result.data[0]).toHaveProperty('projectId', projectId);
        });

        it('should query aggregated metrics successfully', async () => {
            const projectId = '123e4567-e89b-12d3-a456-426614174000';

            const { Pool } = require('pg');
            const mockPool = Pool.mock.results[0].value;
            mockPool.query
                .mockResolvedValueOnce({ rows: [{ total: '5' }] }) // Count query
                .mockResolvedValueOnce({ // Data query
                    rows: [
                        {
                            time: new Date(),
                            project_id: projectId,
                            environment: 'production',
                            endpoint: '/api/users',
                            method: 'GET',
                            avg_latency_ms: '150.5',
                            max_latency_ms: '200',
                            min_latency_ms: '100',
                            sample_count: '10',
                        },
                    ],
                });

            const result = await timescaleService.queryMetrics(projectId, {
                aggregation: 'hourly',
                limit: 10,
            });

            expect(result.total).toBe(5);
            expect(result.data).toHaveLength(1);
            expect(result.data[0]).toHaveProperty('avgLatencyMs', 150.5);
            expect(result.data[0]).toHaveProperty('sampleCount', 10);
        });

        it('should handle query errors', async () => {
            const projectId = '123e4567-e89b-12d3-a456-426614174000';

            const { Pool } = require('pg');
            const mockPool = Pool.mock.results[0].value;
            mockPool.query.mockRejectedValueOnce(new Error('Query failed'));

            await expect(timescaleService.queryMetrics(projectId)).rejects.toThrow('Query failed');
        });
    });

    describe('getMetricsSummary', () => {
        beforeEach(async () => {
            await timescaleService.initialize();
        });

        it('should get metrics summary successfully', async () => {
            const projectId = '123e4567-e89b-12d3-a456-426614174000';

            const { Pool } = require('pg');
            const mockPool = Pool.mock.results[0].value;
            mockPool.query.mockResolvedValueOnce({
                rows: [
                    {
                        total_requests: '100',
                        avg_latency: '150.5',
                        max_latency: '500',
                        avg_throughput: '50.2',
                        avg_error_rate: '2.5',
                        unique_endpoints: '5',
                    },
                ],
            });

            const result = await timescaleService.getMetricsSummary(projectId);

            expect(result.totalRequests).toBe(100);
            expect(result.avgLatency).toBe(150.5);
            expect(result.maxLatency).toBe(500);
            expect(result.avgThroughput).toBe(50.2);
            expect(result.avgErrorRate).toBe(2.5);
            expect(result.uniqueEndpoints).toBe(5);
        });
    });

    describe('getPoolStatus', () => {
        beforeEach(async () => {
            await timescaleService.initialize();
        });

        it('should return pool status', () => {
            const status = timescaleService.getPoolStatus();

            expect(status).toBeDefined();
            expect(status).toHaveProperty('totalCount');
            expect(status).toHaveProperty('idleCount');
            expect(status).toHaveProperty('waitingCount');
            expect(status).toHaveProperty('isTimescaleEnabled');
        });
    });

    describe('close', () => {
        it('should close the connection pool', async () => {
            await timescaleService.initialize();

            const { Pool } = require('pg');
            const mockPool = Pool.mock.results[0].value;

            await timescaleService.close();

            expect(mockPool.end).toHaveBeenCalled();
        });
    });
});