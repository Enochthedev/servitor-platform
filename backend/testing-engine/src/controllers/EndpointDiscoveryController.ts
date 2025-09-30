import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { EndpointDiscoveryService } from '../services/EndpointDiscoveryService';
import { logger } from '../utils/logger';

const DiscoveryRequestSchema = z.object({
    baseUrl: z.string().url('Invalid URL format'),
    options: z.object({
        timeout: z.number().min(1000).max(30000).optional(),
        followRedirects: z.boolean().optional(),
        maxRedirects: z.number().min(0).max(10).optional(),
        userAgent: z.string().optional(),
        headers: z.record(z.string()).optional(),
        authToken: z.string().optional()
    }).optional()
});

const ManualEndpointSchema = z.object({
    path: z.string(),
    method: z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS']),
    summary: z.string().optional(),
    description: z.string().optional(),
    parameters: z.array(z.object({
        name: z.string(),
        in: z.enum(['query', 'header', 'path', 'cookie']),
        required: z.boolean().optional(),
        description: z.string().optional()
    })).optional(),
    tags: z.array(z.string()).optional()
});

const ValidateEndpointsRequestSchema = z.object({
    baseUrl: z.string().url('Invalid URL format'),
    endpoints: z.array(ManualEndpointSchema),
    options: z.object({
        timeout: z.number().min(1000).max(30000).optional(),
        followRedirects: z.boolean().optional(),
        maxRedirects: z.number().min(0).max(10).optional(),
        userAgent: z.string().optional(),
        headers: z.record(z.string()).optional(),
        authToken: z.string().optional()
    }).optional()
});

export class EndpointDiscoveryController {
    private discoveryService: EndpointDiscoveryService;

    constructor() {
        this.discoveryService = new EndpointDiscoveryService();
    }

    async discoverEndpoints(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { baseUrl, options } = DiscoveryRequestSchema.parse(request.body);

            logger.info(`Discovering endpoints for ${baseUrl}`);

            const result = await this.discoveryService.discoverEndpoints(baseUrl, options);

            return reply.status(200).send({
                success: true,
                data: result,
                meta: {
                    discoveredAt: new Date().toISOString(),
                    endpointCount: result.endpoints.length
                }
            });
        } catch (error) {
            logger.error('Error discovering endpoints:', error);

            if (error instanceof z.ZodError) {
                return reply.status(400).send({
                    success: false,
                    error: 'Validation error',
                    details: error.errors
                });
            }

            return reply.status(500).send({
                success: false,
                error: 'Failed to discover endpoints',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async discoverFromOpenAPI(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { baseUrl, options } = DiscoveryRequestSchema.parse(request.body);

            logger.info(`Discovering endpoints from OpenAPI for ${baseUrl}`);

            const result = await this.discoveryService.discoverFromOpenAPI(baseUrl, options);

            if (result.endpoints.length === 0) {
                return reply.status(404).send({
                    success: false,
                    error: 'No OpenAPI specification found',
                    message: 'Could not find a valid OpenAPI/Swagger specification at the provided URL'
                });
            }

            return reply.status(200).send({
                success: true,
                data: result,
                meta: {
                    discoveredAt: new Date().toISOString(),
                    endpointCount: result.endpoints.length,
                    source: 'openapi'
                }
            });
        } catch (error) {
            logger.error('Error discovering endpoints from OpenAPI:', error);

            if (error instanceof z.ZodError) {
                return reply.status(400).send({
                    success: false,
                    error: 'Validation error',
                    details: error.errors
                });
            }

            return reply.status(500).send({
                success: false,
                error: 'Failed to discover endpoints from OpenAPI',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async discoverCommonEndpoints(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { baseUrl, options } = DiscoveryRequestSchema.parse(request.body);

            logger.info(`Discovering common endpoints for ${baseUrl}`);

            const result = await this.discoveryService.discoverCommonEndpoints(baseUrl, options);

            return reply.status(200).send({
                success: true,
                data: result,
                meta: {
                    discoveredAt: new Date().toISOString(),
                    endpointCount: result.endpoints.length,
                    source: 'common-patterns'
                }
            });
        } catch (error) {
            logger.error('Error discovering common endpoints:', error);

            if (error instanceof z.ZodError) {
                return reply.status(400).send({
                    success: false,
                    error: 'Validation error',
                    details: error.errors
                });
            }

            return reply.status(500).send({
                success: false,
                error: 'Failed to discover common endpoints',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async validateManualEndpoints(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { baseUrl, endpoints, options } = ValidateEndpointsRequestSchema.parse(request.body);

            logger.info(`Validating ${endpoints.length} manual endpoints for ${baseUrl}`);

            const validatedEndpoints = await this.discoveryService.validateManualEndpoints(
                baseUrl,
                endpoints,
                options
            );

            return reply.status(200).send({
                success: true,
                data: {
                    endpoints: validatedEndpoints,
                    baseUrl
                },
                meta: {
                    validatedAt: new Date().toISOString(),
                    originalCount: endpoints.length,
                    validatedCount: validatedEndpoints.length,
                    source: 'manual-validation'
                }
            });
        } catch (error) {
            logger.error('Error validating manual endpoints:', error);

            if (error instanceof z.ZodError) {
                return reply.status(400).send({
                    success: false,
                    error: 'Validation error',
                    details: error.errors
                });
            }

            return reply.status(500).send({
                success: false,
                error: 'Failed to validate manual endpoints',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async getDiscoveryStatus(request: FastifyRequest, reply: FastifyReply) {
        try {
            return reply.status(200).send({
                success: true,
                data: {
                    service: 'endpoint-discovery',
                    status: 'operational',
                    version: '1.0.0',
                    capabilities: [
                        'openapi-discovery',
                        'swagger-discovery',
                        'common-pattern-discovery',
                        'manual-endpoint-validation'
                    ],
                    supportedFormats: [
                        'OpenAPI 3.0',
                        'OpenAPI 3.1',
                        'Swagger 2.0'
                    ]
                }
            });
        } catch (error) {
            logger.error('Error getting discovery status:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to get discovery status',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }
}