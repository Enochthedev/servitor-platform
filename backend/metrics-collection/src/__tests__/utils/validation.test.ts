import {
    validateMetricData,
    validateMetricBatch,
    sanitizeMetricData
} from '../../utils/validation';
import { CreateMetricDataInput } from '../../types/metrics';

describe('Validation Utils', () => {
    describe('validateMetricData', () => {
        it('should validate correct metric data', () => {
            const validData: CreateMetricDataInput = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production',
                endpoint: '/api/users',
                method: 'GET',
                statusCode: 200,
                latencyMs: 150,
                throughputRps: 100,
                errorRate: 0,
                cpuUsage: 50,
                memoryUsageMb: 512,
                responseSizeKb: 2.5,
                userAgent: 'Mozilla/5.0',
                ipAddress: '192.168.1.1',
                traceId: 'abc123def456',
            };

            const result = validateMetricData(validData);

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data).toEqual(validData);
            }
        });

        it('should reject invalid UUID', () => {
            const invalidData = {
                projectId: 'invalid-uuid',
                environment: 'production',
                endpoint: '/api/users',
                method: 'GET',
            };

            const result = validateMetricData(invalidData);

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.errors).toHaveLength(1);
                expect(result.errors[0].field).toBe('projectId');
                expect(result.errors[0].message).toContain('Invalid uuid');
            }
        });

        it('should reject empty required fields', () => {
            const invalidData = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: '',
                endpoint: '',
                method: '',
            };

            const result = validateMetricData(invalidData);

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.errors).toHaveLength(3);
                expect(result.errors.some(e => e.field === 'environment')).toBe(true);
                expect(result.errors.some(e => e.field === 'endpoint')).toBe(true);
                expect(result.errors.some(e => e.field === 'method')).toBe(true);
            }
        });

        it('should reject out-of-range values', () => {
            const invalidData = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production',
                endpoint: '/api/users',
                method: 'GET',
                statusCode: 99, // Below minimum
                latencyMs: -1, // Negative
                errorRate: 101, // Above maximum
                cpuUsage: 150, // Above maximum
            };

            const result = validateMetricData(invalidData);

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.errors).toHaveLength(4);
                expect(result.errors.some(e => e.field === 'statusCode')).toBe(true);
                expect(result.errors.some(e => e.field === 'latencyMs')).toBe(true);
                expect(result.errors.some(e => e.field === 'errorRate')).toBe(true);
                expect(result.errors.some(e => e.field === 'cpuUsage')).toBe(true);
            }
        });

        it('should reject invalid IP address', () => {
            const invalidData = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production',
                endpoint: '/api/users',
                method: 'GET',
                ipAddress: 'invalid-ip',
            };

            const result = validateMetricData(invalidData);

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.errors).toHaveLength(1);
                expect(result.errors[0].field).toBe('ipAddress');
                expect(result.errors[0].message).toContain('Invalid ip');
            }
        });
    });

    describe('validateMetricBatch', () => {
        it('should validate correct batch data', () => {
            const validBatch = {
                metrics: [
                    {
                        projectId: '123e4567-e89b-12d3-a456-426614174000',
                        environment: 'production',
                        endpoint: '/api/users',
                        method: 'GET',
                    },
                    {
                        projectId: '123e4567-e89b-12d3-a456-426614174000',
                        environment: 'staging',
                        endpoint: '/api/posts',
                        method: 'POST',
                    },
                ],
                timestamp: '2023-01-01T00:00:00.000Z',
            };

            const result = validateMetricBatch(validBatch);

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.metrics).toHaveLength(2);
                expect(result.data.timestamp).toBeInstanceOf(Date);
            }
        });

        it('should reject empty metrics array', () => {
            const invalidBatch = {
                metrics: [],
            };

            const result = validateMetricBatch(invalidBatch);

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.errors).toHaveLength(1);
                expect(result.errors[0].field).toBe('metrics');
            }
        });

        it('should reject batch with too many metrics', () => {
            const largeBatch = {
                metrics: Array(1001).fill({
                    projectId: '123e4567-e89b-12d3-a456-426614174000',
                    environment: 'production',
                    endpoint: '/api/test',
                    method: 'GET',
                }),
            };

            const result = validateMetricBatch(largeBatch);

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.errors).toHaveLength(1);
                expect(result.errors[0].field).toBe('metrics');
            }
        });
    });

    describe('sanitizeMetricData', () => {
        it('should sanitize HTML/XML characters', () => {
            const dirtyData: CreateMetricDataInput = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production<script>',
                endpoint: '/api/users"onclick="alert(1)"',
                method: 'get',
                userAgent: 'Mozilla/5.0 <script>alert("xss")</script>',
                traceId: 'trace&lt;script&gt;',
            };

            const sanitized = sanitizeMetricData(dirtyData);

            expect(sanitized.environment).toBe('productionscript');
            expect(sanitized.endpoint).toBe('/api/usersonclick=alert(1)');
            expect(sanitized.method).toBe('GET');
            expect(sanitized.userAgent).toBe('Mozilla/5.0 scriptalert(xss)/script');
            expect(sanitized.traceId).toBe('traceltscriptgt');
        });

        it('should remove control characters', () => {
            const dirtyData: CreateMetricDataInput = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production\x00\x1f',
                endpoint: '/api/users\x7f\x9f',
                method: 'GET\x01',
            };

            const sanitized = sanitizeMetricData(dirtyData);

            expect(sanitized.environment).toBe('production');
            expect(sanitized.endpoint).toBe('/api/users');
            expect(sanitized.method).toBe('GET');
        });

        it('should trim whitespace', () => {
            const dirtyData: CreateMetricDataInput = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: '  production  ',
                endpoint: '  /api/users  ',
                method: '  GET  ',
            };

            const sanitized = sanitizeMetricData(dirtyData);

            expect(sanitized.environment).toBe('production');
            expect(sanitized.endpoint).toBe('/api/users');
            expect(sanitized.method).toBe('GET');
        });

        it('should preserve valid data unchanged', () => {
            const cleanData: CreateMetricDataInput = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production',
                endpoint: '/api/users',
                method: 'GET',
                statusCode: 200,
                latencyMs: 150,
            };

            const sanitized = sanitizeMetricData(cleanData);

            expect(sanitized).toEqual({
                ...cleanData,
                method: 'GET', // Should be uppercase
            });
        });
    });
});