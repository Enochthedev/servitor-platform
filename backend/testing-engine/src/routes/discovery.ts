import { FastifyInstance } from 'fastify';
import { EndpointDiscoveryController } from '../controllers/EndpointDiscoveryController';

export async function discoveryRoutes(fastify: FastifyInstance) {
    const controller = new EndpointDiscoveryController();

    // Discover endpoints (tries OpenAPI first, falls back to common patterns)
    fastify.post('/discover', {
        schema: {
            description: 'Discover API endpoints from a base URL',
            tags: ['Discovery'],
            body: {
                type: 'object',
                required: ['baseUrl'],
                properties: {
                    baseUrl: {
                        type: 'string',
                        format: 'uri',
                        description: 'Base URL of the API to discover'
                    },
                    options: {
                        type: 'object',
                        properties: {
                            timeout: {
                                type: 'number',
                                minimum: 1000,
                                maximum: 30000,
                                description: 'Request timeout in milliseconds'
                            },
                            followRedirects: {
                                type: 'boolean',
                                description: 'Whether to follow HTTP redirects'
                            },
                            maxRedirects: {
                                type: 'number',
                                minimum: 0,
                                maximum: 10,
                                description: 'Maximum number of redirects to follow'
                            },
                            userAgent: {
                                type: 'string',
                                description: 'Custom User-Agent header'
                            },
                            headers: {
                                type: 'object',
                                description: 'Additional HTTP headers'
                            },
                            authToken: {
                                type: 'string',
                                description: 'Bearer token for authentication'
                            }
                        }
                    }
                }
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                endpoints: { type: 'array' },
                                baseUrl: { type: 'string' },
                                title: { type: 'string' },
                                version: { type: 'string' },
                                description: { type: 'string' }
                            }
                        },
                        meta: {
                            type: 'object',
                            properties: {
                                discoveredAt: { type: 'string' },
                                endpointCount: { type: 'number' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.discoverEndpoints.bind(controller));

    // Discover endpoints specifically from OpenAPI/Swagger
    fastify.post('/discover/openapi', {
        schema: {
            description: 'Discover API endpoints from OpenAPI/Swagger specification',
            tags: ['Discovery'],
            body: {
                type: 'object',
                required: ['baseUrl'],
                properties: {
                    baseUrl: {
                        type: 'string',
                        format: 'uri',
                        description: 'Base URL of the API with OpenAPI specification'
                    },
                    options: {
                        type: 'object',
                        properties: {
                            timeout: { type: 'number', minimum: 1000, maximum: 30000 },
                            followRedirects: { type: 'boolean' },
                            maxRedirects: { type: 'number', minimum: 0, maximum: 10 },
                            userAgent: { type: 'string' },
                            headers: { type: 'object' },
                            authToken: { type: 'string' }
                        }
                    }
                }
            }
        }
    }, controller.discoverFromOpenAPI.bind(controller));

    // Discover endpoints using common patterns
    fastify.post('/discover/common', {
        schema: {
            description: 'Discover API endpoints using common endpoint patterns',
            tags: ['Discovery'],
            body: {
                type: 'object',
                required: ['baseUrl'],
                properties: {
                    baseUrl: {
                        type: 'string',
                        format: 'uri',
                        description: 'Base URL of the API to scan for common endpoints'
                    },
                    options: {
                        type: 'object',
                        properties: {
                            timeout: { type: 'number', minimum: 1000, maximum: 30000 },
                            followRedirects: { type: 'boolean' },
                            maxRedirects: { type: 'number', minimum: 0, maximum: 10 },
                            userAgent: { type: 'string' },
                            headers: { type: 'object' },
                            authToken: { type: 'string' }
                        }
                    }
                }
            }
        }
    }, controller.discoverCommonEndpoints.bind(controller));

    // Validate manually configured endpoints
    fastify.post('/validate', {
        schema: {
            description: 'Validate manually configured endpoints',
            tags: ['Discovery'],
            body: {
                type: 'object',
                required: ['baseUrl', 'endpoints'],
                properties: {
                    baseUrl: {
                        type: 'string',
                        format: 'uri',
                        description: 'Base URL of the API'
                    },
                    endpoints: {
                        type: 'array',
                        items: {
                            type: 'object',
                            required: ['path', 'method'],
                            properties: {
                                path: { type: 'string' },
                                method: {
                                    type: 'string',
                                    enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS']
                                },
                                summary: { type: 'string' },
                                description: { type: 'string' },
                                parameters: {
                                    type: 'array',
                                    items: {
                                        type: 'object',
                                        properties: {
                                            name: { type: 'string' },
                                            in: {
                                                type: 'string',
                                                enum: ['query', 'header', 'path', 'cookie']
                                            },
                                            required: { type: 'boolean' },
                                            description: { type: 'string' }
                                        }
                                    }
                                },
                                tags: {
                                    type: 'array',
                                    items: { type: 'string' }
                                }
                            }
                        }
                    },
                    options: {
                        type: 'object',
                        properties: {
                            timeout: { type: 'number', minimum: 1000, maximum: 30000 },
                            followRedirects: { type: 'boolean' },
                            maxRedirects: { type: 'number', minimum: 0, maximum: 10 },
                            userAgent: { type: 'string' },
                            headers: { type: 'object' },
                            authToken: { type: 'string' }
                        }
                    }
                }
            }
        }
    }, controller.validateManualEndpoints.bind(controller));

    // Get discovery service status
    fastify.get('/status', {
        schema: {
            description: 'Get endpoint discovery service status',
            tags: ['Discovery'],
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                service: { type: 'string' },
                                status: { type: 'string' },
                                version: { type: 'string' },
                                capabilities: {
                                    type: 'array',
                                    items: { type: 'string' }
                                },
                                supportedFormats: {
                                    type: 'array',
                                    items: { type: 'string' }
                                }
                            }
                        }
                    }
                }
            }
        }
    }, controller.getDiscoveryStatus.bind(controller));
}