import { EndpointDiscoveryService } from '../../services/EndpointDiscoveryService';
import axios from 'axios';
import SwaggerParser from 'swagger-parser';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock SwaggerParser
jest.mock('swagger-parser');
const mockedSwaggerParser = SwaggerParser as jest.Mocked<typeof SwaggerParser>;

describe('EndpointDiscoveryService', () => {
    let service: EndpointDiscoveryService;

    beforeEach(() => {
        service = new EndpointDiscoveryService();
        jest.clearAllMocks();
    });

    describe('discoverEndpoints', () => {
        it('should discover endpoints from OpenAPI when available', async () => {
            const mockOpenAPISpec = {
                openapi: '3.0.0',
                info: {
                    title: 'Test API',
                    version: '1.0.0',
                    description: 'Test API Description'
                },
                servers: [
                    { url: 'https://api.example.com', description: 'Production server' }
                ],
                paths: {
                    '/users': {
                        get: {
                            summary: 'Get users',
                            description: 'Retrieve all users',
                            responses: {
                                '200': {
                                    description: 'Success'
                                }
                            }
                        },
                        post: {
                            summary: 'Create user',
                            description: 'Create a new user',
                            responses: {
                                '201': {
                                    description: 'Created'
                                }
                            }
                        }
                    },
                    '/users/{id}': {
                        get: {
                            summary: 'Get user by ID',
                            parameters: [
                                {
                                    name: 'id',
                                    in: 'path',
                                    required: true,
                                    schema: { type: 'string' }
                                }
                            ],
                            responses: {
                                '200': {
                                    description: 'Success'
                                }
                            }
                        }
                    }
                }
            };

            mockedAxios.get.mockResolvedValueOnce({
                status: 200,
                data: mockOpenAPISpec
            });

            mockedSwaggerParser.validate.mockResolvedValueOnce(mockOpenAPISpec);

            const result = await service.discoverEndpoints('https://api.example.com');

            expect(result.endpoints).toHaveLength(3);
            expect(result.endpoints[0]).toMatchObject({
                path: '/users',
                method: 'GET',
                summary: 'Get users',
                description: 'Retrieve all users'
            });
            expect(result.endpoints[1]).toMatchObject({
                path: '/users',
                method: 'POST',
                summary: 'Create user',
                description: 'Create a new user'
            });
            expect(result.endpoints[2]).toMatchObject({
                path: '/users/{id}',
                method: 'GET',
                summary: 'Get user by ID'
            });
            expect(result.title).toBe('Test API');
            expect(result.version).toBe('1.0.0');
            expect(result.description).toBe('Test API Description');
        });

        it('should fallback to common endpoint discovery when OpenAPI is not available', async () => {
            // Mock OpenAPI discovery failure
            mockedAxios.get.mockRejectedValue(new Error('Not found'));

            // Mock common endpoint discovery
            mockedAxios.mockImplementation((config: any) => {
                const url = config.url || config;
                if (url.includes('/health')) {
                    return Promise.resolve({ status: 200 });
                }
                if (url.includes('/api/users')) {
                    return Promise.resolve({ status: 200 });
                }
                return Promise.reject(new Error('Not found'));
            });

            const result = await service.discoverEndpoints('https://api.example.com');

            expect(result.endpoints.length).toBeGreaterThan(0);
            expect(result.endpoints.some(e => e.path === '/health')).toBe(true);
        });

        it('should normalize base URL correctly', async () => {
            mockedAxios.get.mockRejectedValue(new Error('Not found'));
            mockedAxios.mockRejectedValue(new Error('Not found'));

            // Test URL without protocol
            await service.discoverEndpoints('api.example.com');

            // Test URL with trailing slash
            await service.discoverEndpoints('https://api.example.com/');

            // Verify that axios was called with normalized URLs
            expect(mockedAxios.get).toHaveBeenCalledWith(
                expect.stringContaining('https://api.example.com/swagger.json'),
                expect.any(Object)
            );
        });
    });

    describe('discoverFromOpenAPI', () => {
        it('should try multiple OpenAPI paths', async () => {
            mockedAxios.get
                .mockRejectedValueOnce(new Error('Not found'))
                .mockRejectedValueOnce(new Error('Not found'))
                .mockResolvedValueOnce({
                    status: 200,
                    data: {
                        openapi: '3.0.0',
                        info: { title: 'Test API', version: '1.0.0' },
                        paths: {}
                    }
                });

            mockedSwaggerParser.validate.mockResolvedValueOnce({
                openapi: '3.0.0',
                info: { title: 'Test API', version: '1.0.0' },
                paths: {}
            });

            const result = await service.discoverFromOpenAPI('https://api.example.com');

            expect(mockedAxios.get).toHaveBeenCalledTimes(3);
            expect(result.endpoints).toEqual([]);
            expect(result.title).toBe('Test API');
        });

        it('should handle Swagger 2.0 specifications', async () => {
            const mockSwaggerSpec = {
                swagger: '2.0',
                info: {
                    title: 'Swagger API',
                    version: '2.0.0'
                },
                paths: {
                    '/pets': {
                        get: {
                            summary: 'List pets',
                            responses: {
                                '200': {
                                    description: 'Success'
                                }
                            }
                        }
                    }
                }
            };

            mockedAxios.get.mockResolvedValueOnce({
                status: 200,
                data: mockSwaggerSpec
            });

            mockedSwaggerParser.validate.mockResolvedValueOnce(mockSwaggerSpec);

            const result = await service.discoverFromOpenAPI('https://api.example.com');

            expect(result.endpoints).toHaveLength(1);
            expect(result.endpoints[0]).toMatchObject({
                path: '/pets',
                method: 'GET',
                summary: 'List pets'
            });
        });

        it('should return empty result when no OpenAPI spec is found', async () => {
            mockedAxios.get.mockRejectedValue(new Error('Not found'));

            const result = await service.discoverFromOpenAPI('https://api.example.com');

            expect(result.endpoints).toEqual([]);
            expect(result.baseUrl).toBe('https://api.example.com');
        });
    });

    describe('discoverCommonEndpoints', () => {
        it('should discover common endpoints that respond successfully', async () => {
            mockedAxios.mockImplementation((config: any) => {
                const url = config.url || config;
                if (url.includes('/health')) {
                    return Promise.resolve({ status: 200 });
                }
                if (url.includes('/api/users')) {
                    return Promise.resolve({ status: 200 });
                }
                if (url.includes('/login')) {
                    return Promise.resolve({ status: 405 }); // Method not allowed but endpoint exists
                }
                return Promise.reject(new Error('Not found'));
            });

            const result = await service.discoverCommonEndpoints('https://api.example.com');

            expect(result.endpoints.length).toBeGreaterThan(0);

            const healthEndpoint = result.endpoints.find(e => e.path === '/health');
            expect(healthEndpoint).toBeDefined();
            expect(healthEndpoint?.method).toBe('GET');
            expect(healthEndpoint?.description).toBe('Health check endpoint');

            const loginEndpoint = result.endpoints.find(e => e.path === '/login');
            expect(loginEndpoint).toBeDefined();
            expect(loginEndpoint?.responses?.['405']).toBeDefined();
        });

        it('should handle authentication tokens in options', async () => {
            mockedAxios.mockResolvedValue({ status: 200 });

            await service.discoverCommonEndpoints('https://api.example.com', {
                authToken: 'test-token'
            });

            expect(mockedAxios).toHaveBeenCalledWith(
                expect.objectContaining({
                    headers: expect.objectContaining({
                        'Authorization': 'Bearer test-token'
                    })
                })
            );
        });

        it('should respect timeout and other options', async () => {
            mockedAxios.mockResolvedValue({ status: 200 });

            await service.discoverCommonEndpoints('https://api.example.com', {
                timeout: 10000,
                userAgent: 'Custom-Agent',
                headers: { 'X-Custom': 'value' }
            });

            expect(mockedAxios).toHaveBeenCalledWith(
                expect.objectContaining({
                    timeout: 10000,
                    headers: expect.objectContaining({
                        'User-Agent': 'Custom-Agent',
                        'X-Custom': 'value'
                    })
                })
            );
        });
    });

    describe('validateManualEndpoints', () => {
        it('should validate manual endpoints and merge with discovered data', async () => {
            const manualEndpoints = [
                {
                    path: '/custom',
                    method: 'GET',
                    summary: 'Custom endpoint',
                    description: 'Custom description'
                },
                {
                    path: '/invalid',
                    method: 'POST',
                    summary: 'Invalid endpoint'
                }
            ];

            mockedAxios.mockImplementation((config: any) => {
                const url = config.url || config;
                if (url.includes('/custom')) {
                    return Promise.resolve({ status: 200 });
                }
                return Promise.reject(new Error('Not found'));
            });

            const result = await service.validateManualEndpoints(
                'https://api.example.com',
                manualEndpoints
            );

            expect(result).toHaveLength(2);

            const validEndpoint = result.find(e => e.path === '/custom');
            expect(validEndpoint).toMatchObject({
                path: '/custom',
                method: 'GET',
                summary: 'Custom endpoint',
                description: 'Custom description',
                responses: {
                    '200': {
                        description: 'OK'
                    }
                }
            });

            // Invalid endpoint should still be included
            const invalidEndpoint = result.find(e => e.path === '/invalid');
            expect(invalidEndpoint).toMatchObject({
                path: '/invalid',
                method: 'POST',
                summary: 'Invalid endpoint'
            });
        });
    });

    describe('parseOpenAPISpec', () => {
        it('should handle complex OpenAPI specifications', async () => {
            const complexSpec = {
                openapi: '3.0.0',
                info: { title: 'Complex API', version: '1.0.0' },
                paths: {
                    '/users/{id}': {
                        get: {
                            summary: 'Get user',
                            parameters: [
                                {
                                    name: 'id',
                                    in: 'path',
                                    required: true,
                                    schema: { type: 'string' },
                                    description: 'User ID'
                                },
                                {
                                    name: 'include',
                                    in: 'query',
                                    required: false,
                                    schema: { type: 'array', items: { type: 'string' } },
                                    description: 'Fields to include'
                                }
                            ],
                            responses: {
                                '200': {
                                    description: 'User found',
                                    content: {
                                        'application/json': {
                                            schema: {
                                                type: 'object',
                                                properties: {
                                                    id: { type: 'string' },
                                                    name: { type: 'string' }
                                                }
                                            }
                                        }
                                    }
                                },
                                '404': {
                                    description: 'User not found'
                                }
                            },
                            tags: ['users'],
                            security: [{ bearerAuth: [] }]
                        },
                        put: {
                            summary: 'Update user',
                            requestBody: {
                                required: true,
                                content: {
                                    'application/json': {
                                        schema: {
                                            type: 'object',
                                            properties: {
                                                name: { type: 'string' }
                                            }
                                        }
                                    }
                                }
                            },
                            responses: {
                                '200': {
                                    description: 'User updated'
                                }
                            }
                        }
                    }
                }
            };

            mockedAxios.get.mockResolvedValueOnce({
                status: 200,
                data: complexSpec
            });

            mockedSwaggerParser.validate.mockResolvedValueOnce(complexSpec);

            const result = await service.discoverFromOpenAPI('https://api.example.com');

            expect(result.endpoints).toHaveLength(2);

            const getEndpoint = result.endpoints.find(e => e.method === 'GET');
            expect(getEndpoint).toMatchObject({
                path: '/users/{id}',
                method: 'GET',
                summary: 'Get user',
                parameters: expect.arrayContaining([
                    expect.objectContaining({
                        name: 'id',
                        in: 'path',
                        required: true,
                        description: 'User ID'
                    }),
                    expect.objectContaining({
                        name: 'include',
                        in: 'query',
                        required: false,
                        description: 'Fields to include'
                    })
                ]),
                tags: ['users'],
                security: [{ bearerAuth: [] }]
            });

            const putEndpoint = result.endpoints.find(e => e.method === 'PUT');
            expect(putEndpoint).toMatchObject({
                path: '/users/{id}',
                method: 'PUT',
                summary: 'Update user',
                requestBody: expect.objectContaining({
                    required: true,
                    content: expect.any(Object)
                })
            });
        });
    });
});