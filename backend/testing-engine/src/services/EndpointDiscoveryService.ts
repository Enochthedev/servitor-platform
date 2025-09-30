import axios, { AxiosResponse } from 'axios';
import SwaggerParser from 'swagger-parser';
import {
    Endpoint,
    DiscoveryResult,
    DiscoveryOptions,
    CommonEndpointPattern
} from '../types/endpoint';
import { logger } from '../utils/logger';

export class EndpointDiscoveryService {
    private readonly commonPatterns: CommonEndpointPattern[] = [
        { path: '/health', methods: ['GET'], description: 'Health check endpoint', priority: 1 },
        { path: '/status', methods: ['GET'], description: 'Status endpoint', priority: 1 },
        { path: '/api/health', methods: ['GET'], description: 'API health check', priority: 1 },
        { path: '/api/status', methods: ['GET'], description: 'API status', priority: 1 },
        { path: '/api/v1', methods: ['GET'], description: 'API v1 root', priority: 2 },
        { path: '/api/v2', methods: ['GET'], description: 'API v2 root', priority: 2 },
        { path: '/api', methods: ['GET'], description: 'API root', priority: 2 },
        { path: '/users', methods: ['GET', 'POST'], description: 'Users collection', priority: 3 },
        { path: '/api/users', methods: ['GET', 'POST'], description: 'API users collection', priority: 3 },
        { path: '/api/v1/users', methods: ['GET', 'POST'], description: 'API v1 users', priority: 3 },
        { path: '/auth', methods: ['POST'], description: 'Authentication', priority: 3 },
        { path: '/api/auth', methods: ['POST'], description: 'API authentication', priority: 3 },
        { path: '/login', methods: ['POST'], description: 'Login endpoint', priority: 3 },
        { path: '/api/login', methods: ['POST'], description: 'API login', priority: 3 },
        { path: '/register', methods: ['POST'], description: 'Registration endpoint', priority: 3 },
        { path: '/api/register', methods: ['POST'], description: 'API registration', priority: 3 },
        { path: '/products', methods: ['GET', 'POST'], description: 'Products collection', priority: 4 },
        { path: '/api/products', methods: ['GET', 'POST'], description: 'API products', priority: 4 },
        { path: '/orders', methods: ['GET', 'POST'], description: 'Orders collection', priority: 4 },
        { path: '/api/orders', methods: ['GET', 'POST'], description: 'API orders', priority: 4 }
    ];

    private readonly openApiPaths = [
        '/swagger.json',
        '/openapi.json',
        '/api-docs',
        '/docs/swagger.json',
        '/docs/openapi.json',
        '/swagger/v1/swagger.json',
        '/v1/swagger.json',
        '/api/swagger.json',
        '/api/openapi.json',
        '/swagger-ui/swagger.json',
        '/docs',
        '/swagger',
        '/api-docs.json'
    ];

    async discoverEndpoints(
        baseUrl: string,
        options: DiscoveryOptions = {}
    ): Promise<DiscoveryResult> {
        const normalizedBaseUrl = this.normalizeBaseUrl(baseUrl);

        logger.info(`Starting endpoint discovery for ${normalizedBaseUrl}`);

        // Try OpenAPI/Swagger discovery first
        const openApiResult = await this.discoverFromOpenAPI(normalizedBaseUrl, options);
        if (openApiResult.endpoints.length > 0) {
            logger.info(`Found ${openApiResult.endpoints.length} endpoints via OpenAPI`);
            return openApiResult;
        }

        // Fallback to common endpoint discovery
        logger.info('OpenAPI discovery failed, trying common endpoint patterns');
        const commonResult = await this.discoverCommonEndpoints(normalizedBaseUrl, options);

        logger.info(`Found ${commonResult.endpoints.length} endpoints via common patterns`);
        return commonResult;
    }

    async discoverFromOpenAPI(
        baseUrl: string,
        options: DiscoveryOptions = {}
    ): Promise<DiscoveryResult> {
        for (const path of this.openApiPaths) {
            try {
                const specUrl = `${baseUrl}${path}`;
                logger.debug(`Trying OpenAPI spec at ${specUrl}`);

                const response = await this.fetchWithOptions(specUrl, options);

                if (response.status === 200) {
                    const spec = response.data;
                    const parsedSpec = await (SwaggerParser as any).validate(spec);

                    const endpoints = this.parseOpenAPISpec(parsedSpec);

                    return {
                        endpoints,
                        baseUrl,
                        title: parsedSpec.info?.title,
                        version: parsedSpec.info?.version,
                        description: parsedSpec.info?.description,
                        servers: parsedSpec.servers?.map((server: any) => ({
                            url: server.url,
                            description: server.description
                        }))
                    };
                }
            } catch (error) {
                logger.debug(`Failed to fetch OpenAPI spec from ${path}: ${error instanceof Error ? error.message : 'Unknown error'}`);
                continue;
            }
        }

        return {
            endpoints: [],
            baseUrl
        };
    }

    async discoverCommonEndpoints(
        baseUrl: string,
        options: DiscoveryOptions = {}
    ): Promise<DiscoveryResult> {
        const discoveredEndpoints: Endpoint[] = [];

        // Sort patterns by priority (lower number = higher priority)
        const sortedPatterns = [...this.commonPatterns].sort((a, b) => a.priority - b.priority);

        for (const pattern of sortedPatterns) {
            for (const method of pattern.methods) {
                try {
                    const endpoint = await this.testEndpoint(baseUrl, pattern.path, method, options);
                    if (endpoint) {
                        discoveredEndpoints.push({
                            ...endpoint,
                            description: pattern.description
                        });
                    }
                } catch (error) {
                    logger.debug(`Failed to test ${method} ${pattern.path}: ${error instanceof Error ? error.message : 'Unknown error'}`);
                }
            }
        }

        return {
            endpoints: discoveredEndpoints,
            baseUrl
        };
    }

    private async testEndpoint(
        baseUrl: string,
        path: string,
        method: string,
        options: DiscoveryOptions
    ): Promise<Endpoint | null> {
        try {
            const url = `${baseUrl}${path}`;
            const headers: Record<string, string> = {
                'User-Agent': options.userAgent || 'Servitor-EndpointDiscovery/1.0',
                ...options.headers
            };

            if (options.authToken) {
                headers['Authorization'] = `Bearer ${options.authToken}`;
            }

            const axiosOptions = {
                method: method.toLowerCase(),
                url,
                timeout: options.timeout || 5000,
                maxRedirects: options.maxRedirects || 5,
                headers,
                validateStatus: (status: number) => status < 500 // Accept any status < 500
            };

            const response = await axios(axiosOptions);

            // Consider endpoint discovered if we get a response < 500
            if (response.status < 500) {
                return {
                    path,
                    method: method.toUpperCase(),
                    responses: {
                        [response.status]: {
                            description: this.getStatusDescription(response.status)
                        }
                    }
                };
            }
        } catch (error: any) {
            if (error.response && error.response.status < 500) {
                // Even error responses < 500 indicate the endpoint exists
                return {
                    path,
                    method: method.toUpperCase(),
                    responses: {
                        [error.response.status]: {
                            description: this.getStatusDescription(error.response.status)
                        }
                    }
                };
            }
        }

        return null;
    }

    private parseOpenAPISpec(spec: any): Endpoint[] {
        const endpoints: Endpoint[] = [];

        if (!spec.paths) {
            return endpoints;
        }

        for (const [path, pathItem] of Object.entries(spec.paths)) {
            const pathObj = pathItem as any;

            for (const [method, operation] of Object.entries(pathObj)) {
                if (['get', 'post', 'put', 'delete', 'patch', 'head', 'options'].includes(method)) {
                    const operationObj = operation as any;

                    endpoints.push({
                        path,
                        method: method.toUpperCase(),
                        summary: operationObj.summary,
                        description: operationObj.description,
                        parameters: operationObj.parameters?.map(this.parseParameter),
                        requestBody: operationObj.requestBody ? this.parseRequestBody(operationObj.requestBody) : undefined,
                        responses: operationObj.responses ? this.parseResponses(operationObj.responses) : undefined,
                        security: operationObj.security,
                        tags: operationObj.tags
                    });
                }
            }
        }

        return endpoints;
    }

    private parseParameter(param: any) {
        return {
            name: param.name,
            in: param.in,
            required: param.required,
            schema: param.schema,
            description: param.description,
            example: param.example
        };
    }

    private parseRequestBody(requestBody: any) {
        return {
            description: requestBody.description,
            required: requestBody.required,
            content: requestBody.content
        };
    }

    private parseResponses(responses: any) {
        const parsedResponses: Record<string, any> = {};

        for (const [status, response] of Object.entries(responses)) {
            const responseObj = response as any;
            parsedResponses[status] = {
                description: responseObj.description,
                content: responseObj.content,
                headers: responseObj.headers
            };
        }

        return parsedResponses;
    }

    private async fetchWithOptions(url: string, options: DiscoveryOptions): Promise<AxiosResponse> {
        const headers: Record<string, string> = {
            'User-Agent': options.userAgent || 'Servitor-EndpointDiscovery/1.0',
            'Accept': 'application/json, application/yaml, text/yaml',
            ...options.headers
        };

        if (options.authToken) {
            headers['Authorization'] = `Bearer ${options.authToken}`;
        }

        const axiosOptions = {
            timeout: options.timeout || 10000,
            maxRedirects: options.maxRedirects || 5,
            headers
        };

        return axios.get(url, axiosOptions);
    }

    private normalizeBaseUrl(baseUrl: string): string {
        // Remove trailing slash
        let normalized = baseUrl.replace(/\/$/, '');

        // Add protocol if missing
        if (!normalized.startsWith('http://') && !normalized.startsWith('https://')) {
            normalized = `https://${normalized}`;
        }

        return normalized;
    }

    private getStatusDescription(status: number): string {
        const descriptions: Record<number, string> = {
            200: 'OK',
            201: 'Created',
            204: 'No Content',
            400: 'Bad Request',
            401: 'Unauthorized',
            403: 'Forbidden',
            404: 'Not Found',
            405: 'Method Not Allowed',
            422: 'Unprocessable Entity',
            429: 'Too Many Requests',
            500: 'Internal Server Error'
        };

        return descriptions[status] || `HTTP ${status}`;
    }

    // Manual endpoint configuration support
    async validateManualEndpoints(
        baseUrl: string,
        endpoints: Endpoint[],
        options: DiscoveryOptions = {}
    ): Promise<Endpoint[]> {
        const validatedEndpoints: Endpoint[] = [];

        for (const endpoint of endpoints) {
            try {
                const validatedEndpoint = await this.testEndpoint(
                    baseUrl,
                    endpoint.path,
                    endpoint.method,
                    options
                );

                if (validatedEndpoint) {
                    // Merge manual configuration with discovered data
                    validatedEndpoints.push({
                        ...endpoint,
                        responses: {
                            ...endpoint.responses,
                            ...validatedEndpoint.responses
                        }
                    });
                } else {
                    // Include manual endpoint even if validation returns null
                    validatedEndpoints.push(endpoint);
                }
            } catch (error) {
                logger.warn(`Failed to validate manual endpoint ${endpoint.method} ${endpoint.path}: ${error instanceof Error ? error.message : 'Unknown error'}`);
                // Include manual endpoint even if validation fails
                validatedEndpoints.push(endpoint);
            }
        }

        return validatedEndpoints;
    }
}