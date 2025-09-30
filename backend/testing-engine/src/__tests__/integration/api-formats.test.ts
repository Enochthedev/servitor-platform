import { EndpointDiscoveryService } from '../../services/EndpointDiscoveryService';
import axios from 'axios';
import SwaggerParser from 'swagger-parser';

// Mock axios and SwaggerParser for integration tests
jest.mock('axios');
jest.mock('swagger-parser');

const mockedAxios = axios as jest.Mocked<typeof axios>;
const mockedSwaggerParser = SwaggerParser as jest.Mocked<typeof SwaggerParser>;

describe('API Documentation Format Integration Tests', () => {
    let service: EndpointDiscoveryService;

    beforeEach(() => {
        service = new EndpointDiscoveryService();
        jest.clearAllMocks();
    });

    describe('OpenAPI 3.0 Format', () => {
        it('should parse OpenAPI 3.0 specification correctly', async () => {
            const openApi30Spec = {
                openapi: '3.0.0',
                info: {
                    title: 'Pet Store API',
                    version: '1.0.0',
                    description: 'A sample API that uses a petstore as an example'
                },
                servers: [
                    {
                        url: 'https://petstore.swagger.io/v2',
                        description: 'Production server'
                    }
                ],
                paths: {
                    '/pets': {
                        get: {
                            summary: 'List all pets',
                            operationId: 'listPets',
                            tags: ['pets'],
                            parameters: [
                                {
                                    name: 'limit',
                                    in: 'query',
                                    description: 'How many items to return at one time (max 100)',
                                    required: false,
                                    schema: {
                                        type: 'integer',
                                        format: 'int32'
                                    }
                                }
                            ],
                            responses: {
                                '200': {
                                    description: 'A paged array of pets',
                                    headers: {
                                        'x-next': {
                                            description: 'A link to the next page of responses',
                                            schema: {
                                                type: 'string'
                                            }
                                        }
                                    },
                                    content: {
                                        'application/json': {
                                            schema: {
                                                type: 'array',
                                                items: {
                                                    type: 'object',
                                                    properties: {
                                                        id: { type: 'integer', format: 'int64' },
                                                        name: { type: 'string' },
                                                        tag: { type: 'string' }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                },
                                'default': {
                                    description: 'unexpected error',
                                    content: {
                                        'application/json': {
                                            schema: {
                                                type: 'object',
                                                properties: {
                                                    code: { type: 'integer', format: 'int32' },
                                                    message: { type: 'string' }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        },
                        post: {
                            summary: 'Create a pet',
                            operationId: 'createPets',
                            tags: ['pets'],
                            requestBody: {
                                description: 'Pet to add to the store',
                                required: true,
                                content: {
                                    'application/json': {
                                        schema: {
                                            type: 'object',
                                            properties: {
                                                name: { type: 'string' },
                                                tag: { type: 'string' }
                                            },
                                            required: ['name']
                                        }
                                    }
                                }
                            },
                            responses: {
                                '201': {
                                    description: 'Null response'
                                },
                                'default': {
                                    description: 'unexpected error'
                                }
                            }
                        }
                    },
                    '/pets/{petId}': {
                        get: {
                            summary: 'Info for a specific pet',
                            operationId: 'showPetById',
                            tags: ['pets'],
                            parameters: [
                                {
                                    name: 'petId',
                                    in: 'path',
                                    required: true,
                                    description: 'The id of the pet to retrieve',
                                    schema: {
                                        type: 'string'
                                    }
                                }
                            ],
                            responses: {
                                '200': {
                                    description: 'Expected response to a valid request'
                                },
                                'default': {
                                    description: 'unexpected error'
                                }
                            }
                        }
                    }
                }
            };

            mockedAxios.get.mockResolvedValueOnce({
                status: 200,
                data: openApi30Spec
            });

            mockedSwaggerParser.validate.mockResolvedValueOnce(openApi30Spec);

            const result = await service.discoverFromOpenAPI('https://petstore.swagger.io');

            expect(result.endpoints).toHaveLength(3);
            expect(result.title).toBe('Pet Store API');
            expect(result.version).toBe('1.0.0');
            expect(result.description).toBe('A sample API that uses a petstore as an example');
            expect(result.servers).toHaveLength(1);
            expect(result.servers?.[0].url).toBe('https://petstore.swagger.io/v2');

            // Verify GET /pets endpoint
            const getPetsEndpoint = result.endpoints.find(e => e.path === '/pets' && e.method === 'GET');
            expect(getPetsEndpoint).toBeDefined();
            expect(getPetsEndpoint?.summary).toBe('List all pets');
            expect(getPetsEndpoint?.tags).toEqual(['pets']);
            expect(getPetsEndpoint?.parameters).toHaveLength(1);
            expect(getPetsEndpoint?.parameters?.[0]).toMatchObject({
                name: 'limit',
                in: 'query',
                required: false,
                description: 'How many items to return at one time (max 100)'
            });

            // Verify POST /pets endpoint
            const postPetsEndpoint = result.endpoints.find(e => e.path === '/pets' && e.method === 'POST');
            expect(postPetsEndpoint).toBeDefined();
            expect(postPetsEndpoint?.summary).toBe('Create a pet');
            expect(postPetsEndpoint?.requestBody?.required).toBe(true);

            // Verify GET /pets/{petId} endpoint
            const getPetEndpoint = result.endpoints.find(e => e.path === '/pets/{petId}');
            expect(getPetEndpoint).toBeDefined();
            expect(getPetEndpoint?.parameters).toHaveLength(1);
            expect(getPetEndpoint?.parameters?.[0]).toMatchObject({
                name: 'petId',
                in: 'path',
                required: true
            });
        });
    });

    describe('OpenAPI 3.1 Format', () => {
        it('should parse OpenAPI 3.1 specification correctly', async () => {
            const openApi31Spec = {
                openapi: '3.1.0',
                info: {
                    title: 'Modern API',
                    version: '2.0.0',
                    summary: 'A modern API using OpenAPI 3.1',
                    description: 'This API demonstrates OpenAPI 3.1 features'
                },
                jsonSchemaDialect: 'https://json-schema.org/draft/2020-12/schema',
                servers: [
                    {
                        url: 'https://api.modern.com/{version}',
                        description: 'Production server',
                        variables: {
                            version: {
                                default: 'v1',
                                enum: ['v1', 'v2']
                            }
                        }
                    }
                ],
                paths: {
                    '/users': {
                        get: {
                            summary: 'List users',
                            description: 'Retrieve a list of users with optional filtering',
                            parameters: [
                                {
                                    name: 'filter',
                                    in: 'query',
                                    description: 'Filter criteria',
                                    required: false,
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            name: { type: 'string' },
                                            active: { type: 'boolean' }
                                        }
                                    },
                                    style: 'deepObject',
                                    explode: true
                                }
                            ],
                            responses: {
                                '200': {
                                    description: 'List of users',
                                    content: {
                                        'application/json': {
                                            schema: {
                                                type: 'array',
                                                items: {
                                                    $ref: '#/components/schemas/User'
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                },
                components: {
                    schemas: {
                        User: {
                            type: 'object',
                            properties: {
                                id: { type: 'integer' },
                                name: { type: 'string' },
                                email: { type: 'string', format: 'email' },
                                active: { type: 'boolean', default: true }
                            },
                            required: ['id', 'name', 'email']
                        }
                    }
                }
            };

            mockedAxios.get.mockResolvedValueOnce({
                status: 200,
                data: openApi31Spec
            });

            mockedSwaggerParser.validate.mockResolvedValueOnce(openApi31Spec);

            const result = await service.discoverFromOpenAPI('https://api.modern.com');

            expect(result.endpoints).toHaveLength(1);
            expect(result.title).toBe('Modern API');
            expect(result.version).toBe('2.0.0');
            expect(result.description).toBe('This API demonstrates OpenAPI 3.1 features');

            const endpoint = result.endpoints[0];
            expect(endpoint.path).toBe('/users');
            expect(endpoint.method).toBe('GET');
            expect(endpoint.summary).toBe('List users');
            expect(endpoint.parameters).toHaveLength(1);
            expect(endpoint.parameters?.[0].name).toBe('filter');
        });
    });

    describe('Swagger 2.0 Format', () => {
        it('should parse Swagger 2.0 specification correctly', async () => {
            const swagger20Spec = {
                swagger: '2.0',
                info: {
                    title: 'Legacy API',
                    version: '1.0.0',
                    description: 'A legacy API using Swagger 2.0'
                },
                host: 'api.legacy.com',
                basePath: '/v1',
                schemes: ['https'],
                consumes: ['application/json'],
                produces: ['application/json'],
                paths: {
                    '/products': {
                        get: {
                            summary: 'List products',
                            description: 'Get a list of all products',
                            tags: ['products'],
                            parameters: [
                                {
                                    name: 'category',
                                    in: 'query',
                                    description: 'Filter by category',
                                    required: false,
                                    type: 'string'
                                },
                                {
                                    name: 'limit',
                                    in: 'query',
                                    description: 'Number of items to return',
                                    required: false,
                                    type: 'integer',
                                    minimum: 1,
                                    maximum: 100,
                                    default: 20
                                }
                            ],
                            responses: {
                                '200': {
                                    description: 'List of products',
                                    schema: {
                                        type: 'array',
                                        items: {
                                            $ref: '#/definitions/Product'
                                        }
                                    }
                                },
                                '400': {
                                    description: 'Bad request'
                                }
                            }
                        },
                        post: {
                            summary: 'Create product',
                            description: 'Create a new product',
                            tags: ['products'],
                            parameters: [
                                {
                                    name: 'product',
                                    in: 'body',
                                    description: 'Product to create',
                                    required: true,
                                    schema: {
                                        $ref: '#/definitions/NewProduct'
                                    }
                                }
                            ],
                            responses: {
                                '201': {
                                    description: 'Product created',
                                    schema: {
                                        $ref: '#/definitions/Product'
                                    }
                                }
                            }
                        }
                    },
                    '/products/{id}': {
                        get: {
                            summary: 'Get product',
                            description: 'Get a specific product by ID',
                            tags: ['products'],
                            parameters: [
                                {
                                    name: 'id',
                                    in: 'path',
                                    description: 'Product ID',
                                    required: true,
                                    type: 'integer',
                                    format: 'int64'
                                }
                            ],
                            responses: {
                                '200': {
                                    description: 'Product details',
                                    schema: {
                                        $ref: '#/definitions/Product'
                                    }
                                },
                                '404': {
                                    description: 'Product not found'
                                }
                            }
                        }
                    }
                },
                definitions: {
                    Product: {
                        type: 'object',
                        properties: {
                            id: { type: 'integer', format: 'int64' },
                            name: { type: 'string' },
                            category: { type: 'string' },
                            price: { type: 'number', format: 'double' }
                        },
                        required: ['id', 'name', 'price']
                    },
                    NewProduct: {
                        type: 'object',
                        properties: {
                            name: { type: 'string' },
                            category: { type: 'string' },
                            price: { type: 'number', format: 'double' }
                        },
                        required: ['name', 'price']
                    }
                }
            };

            mockedAxios.get.mockResolvedValueOnce({
                status: 200,
                data: swagger20Spec
            });

            mockedSwaggerParser.validate.mockResolvedValueOnce(swagger20Spec);

            const result = await service.discoverFromOpenAPI('https://api.legacy.com');

            expect(result.endpoints).toHaveLength(3);
            expect(result.title).toBe('Legacy API');
            expect(result.version).toBe('1.0.0');

            // Verify GET /products endpoint
            const getProductsEndpoint = result.endpoints.find(e => e.path === '/products' && e.method === 'GET');
            expect(getProductsEndpoint).toBeDefined();
            expect(getProductsEndpoint?.summary).toBe('List products');
            expect(getProductsEndpoint?.tags).toEqual(['products']);
            expect(getProductsEndpoint?.parameters).toHaveLength(2);

            // Verify POST /products endpoint
            const postProductsEndpoint = result.endpoints.find(e => e.path === '/products' && e.method === 'POST');
            expect(postProductsEndpoint).toBeDefined();
            expect(postProductsEndpoint?.summary).toBe('Create product');

            // Verify GET /products/{id} endpoint
            const getProductEndpoint = result.endpoints.find(e => e.path === '/products/{id}');
            expect(getProductEndpoint).toBeDefined();
            expect(getProductEndpoint?.parameters).toHaveLength(1);
            expect(getProductEndpoint?.parameters?.[0]).toMatchObject({
                name: 'id',
                in: 'path',
                required: true
            });
        });
    });

    describe('Invalid/Malformed Specifications', () => {
        it('should handle invalid JSON gracefully', async () => {
            mockedAxios.get.mockResolvedValueOnce({
                status: 200,
                data: 'invalid json'
            });

            mockedSwaggerParser.validate.mockRejectedValueOnce(new Error('Invalid JSON'));

            const result = await service.discoverFromOpenAPI('https://api.invalid.com');

            expect(result.endpoints).toEqual([]);
            expect(result.baseUrl).toBe('https://api.invalid.com');
        });

        it('should handle missing paths gracefully', async () => {
            const invalidSpec = {
                openapi: '3.0.0',
                info: {
                    title: 'Invalid API',
                    version: '1.0.0'
                }
                // Missing paths
            };

            mockedAxios.get.mockResolvedValueOnce({
                status: 200,
                data: invalidSpec
            });

            mockedSwaggerParser.validate.mockResolvedValueOnce(invalidSpec);

            const result = await service.discoverFromOpenAPI('https://api.invalid.com');

            expect(result.endpoints).toEqual([]);
            expect(result.title).toBe('Invalid API');
        });

        it('should handle empty paths object', async () => {
            const emptyPathsSpec = {
                openapi: '3.0.0',
                info: {
                    title: 'Empty API',
                    version: '1.0.0'
                },
                paths: {}
            };

            mockedAxios.get.mockResolvedValueOnce({
                status: 200,
                data: emptyPathsSpec
            });

            mockedSwaggerParser.validate.mockResolvedValueOnce(emptyPathsSpec);

            const result = await service.discoverFromOpenAPI('https://api.empty.com');

            expect(result.endpoints).toEqual([]);
            expect(result.title).toBe('Empty API');
        });
    });

    describe('Authentication and Headers', () => {
        it('should handle APIs requiring authentication', async () => {
            const authSpec = {
                openapi: '3.0.0',
                info: {
                    title: 'Authenticated API',
                    version: '1.0.0'
                },
                components: {
                    securitySchemes: {
                        bearerAuth: {
                            type: 'http',
                            scheme: 'bearer',
                            bearerFormat: 'JWT'
                        },
                        apiKey: {
                            type: 'apiKey',
                            in: 'header',
                            name: 'X-API-Key'
                        }
                    }
                },
                paths: {
                    '/protected': {
                        get: {
                            summary: 'Protected endpoint',
                            security: [
                                { bearerAuth: [] },
                                { apiKey: [] }
                            ],
                            responses: {
                                '200': {
                                    description: 'Success'
                                },
                                '401': {
                                    description: 'Unauthorized'
                                }
                            }
                        }
                    }
                }
            };

            mockedAxios.get.mockResolvedValueOnce({
                status: 200,
                data: authSpec
            });

            mockedSwaggerParser.validate.mockResolvedValueOnce(authSpec);

            const result = await service.discoverFromOpenAPI('https://api.auth.com', {
                authToken: 'test-token',
                headers: {
                    'X-API-Key': 'test-key'
                }
            });

            expect(result.endpoints).toHaveLength(1);

            const endpoint = result.endpoints[0];
            expect(endpoint.path).toBe('/protected');
            expect(endpoint.security).toEqual([
                { bearerAuth: [] },
                { apiKey: [] }
            ]);

            // Verify that auth headers were used in the request
            expect(mockedAxios.get).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({
                    headers: expect.objectContaining({
                        'Authorization': 'Bearer test-token',
                        'X-API-Key': 'test-key'
                    })
                })
            );
        });
    });
});