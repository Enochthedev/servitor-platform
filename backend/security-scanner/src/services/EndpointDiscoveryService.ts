import axios from 'axios';
import { Endpoint, Parameter } from '../types/security';
import { logger } from '../utils/logger';

export class EndpointDiscoveryService {
    private readonly commonPaths = [
        '/api/health',
        '/health',
        '/status',
        '/ping',
        '/api/v1',
        '/api/v2',
        '/api/users',
        '/users',
        '/api/auth',
        '/auth',
        '/login',
        '/register',
        '/api/projects',
        '/projects',
        '/api/admin',
        '/admin',
        '/api/config',
        '/config',
        '/api/settings',
        '/settings'
    ];

    private readonly documentationPaths = [
        '/swagger.json',
        '/openapi.json',
        '/api-docs',
        '/docs/swagger.json',
        '/docs/openapi.json',
        '/v1/swagger.json',
        '/v2/swagger.json',
        '/swagger/v1/swagger.json',
        '/swagger-ui.html',
        '/docs',
        '/redoc'
    ];

    async discoverEndpoints(baseUrl: string): Promise<Endpoint[]> {
        const endpoints: Endpoint[] = [];

        logger.info(`Starting endpoint discovery for ${baseUrl}`);

        // Try to find API documentation first
        const docEndpoints = await this.discoverFromDocumentation(baseUrl);
        if (docEndpoints.length > 0) {
            logger.info(`Found ${docEndpoints.length} endpoints from API documentation`);
            endpoints.push(...docEndpoints);
        }

        // Fallback to common endpoint discovery
        if (endpoints.length === 0) {
            logger.info('No documentation found, trying common endpoint discovery');
            const commonEndpoints = await this.discoverCommonEndpoints(baseUrl);
            endpoints.push(...commonEndpoints);
        }

        // Remove duplicates
        const uniqueEndpoints = this.deduplicateEndpoints(endpoints);

        logger.info(`Endpoint discovery completed. Found ${uniqueEndpoints.length} unique endpoints`);
        return uniqueEndpoints;
    }

    private async discoverFromDocumentation(baseUrl: string): Promise<Endpoint[]> {
        const endpoints: Endpoint[] = [];

        for (const docPath of this.documentationPaths) {
            try {
                const response = await axios.get(`${baseUrl}${docPath}`, {
                    timeout: 10000,
                    headers: {
                        'Accept': 'application/json, text/plain, */*',
                        'User-Agent': 'Servitor Security Scanner 1.0'
                    }
                });

                if (response.status === 200 && response.data) {
                    const docEndpoints = this.parseApiDocumentation(response.data, docPath);
                    if (docEndpoints.length > 0) {
                        endpoints.push(...docEndpoints);
                        logger.info(`Found API documentation at ${docPath} with ${docEndpoints.length} endpoints`);
                        break; // Use the first successful documentation found
                    }
                }
            } catch (error) {
                // Continue to next documentation path
                logger.debug(`No documentation found at ${docPath}`);
            }
        }

        return endpoints;
    }

    private parseApiDocumentation(data: any, docPath: string): Endpoint[] {
        const endpoints: Endpoint[] = [];

        try {
            // Handle OpenAPI/Swagger format
            if (data.openapi || data.swagger) {
                return this.parseOpenApiSpec(data);
            }

            // Handle other potential formats
            if (data.paths) {
                return this.parseOpenApiSpec(data);
            }

            // Handle Postman collection format
            if (data.info && data.item) {
                return this.parsePostmanCollection(data);
            }

        } catch (error) {
            logger.error(`Error parsing API documentation from ${docPath}:`, error);
        }

        return endpoints;
    }

    private parseOpenApiSpec(spec: any): Endpoint[] {
        const endpoints: Endpoint[] = [];

        if (!spec.paths) {
            return endpoints;
        }

        for (const [path, pathItem] of Object.entries(spec.paths as any)) {
            for (const [method, operation] of Object.entries(pathItem as any)) {
                if (!['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].includes(method.toLowerCase())) {
                    continue;
                }

                const endpoint: Endpoint = {
                    path,
                    method: method.toUpperCase(),
                    parameters: this.extractParameters(operation, pathItem),
                    expectedStatus: 200
                };

                endpoints.push(endpoint);
            }
        }

        return endpoints;
    }

    private extractParameters(operation: any, pathItem: any): Parameter[] {
        const parameters: Parameter[] = [];

        // Extract parameters from operation
        if (operation.parameters) {
            for (const param of operation.parameters) {
                parameters.push({
                    name: param.name,
                    type: this.mapParameterType(param.in),
                    required: param.required || false,
                    example: param.example || this.generateExampleValue(param.schema?.type)
                });
            }
        }

        // Extract parameters from path item
        if (pathItem.parameters) {
            for (const param of pathItem.parameters) {
                parameters.push({
                    name: param.name,
                    type: this.mapParameterType(param.in),
                    required: param.required || false,
                    example: param.example || this.generateExampleValue(param.schema?.type)
                });
            }
        }

        // Extract request body parameters
        if (operation.requestBody?.content) {
            const content = operation.requestBody.content;
            if (content['application/json']?.schema?.properties) {
                for (const [propName, propSchema] of Object.entries(content['application/json'].schema.properties)) {
                    parameters.push({
                        name: propName,
                        type: 'body',
                        required: operation.requestBody.required || false,
                        example: this.generateExampleValue((propSchema as any).type)
                    });
                }
            }
        }

        return parameters;
    }

    private mapParameterType(paramIn: string): 'query' | 'body' | 'header' | 'path' {
        switch (paramIn) {
            case 'query': return 'query';
            case 'header': return 'header';
            case 'path': return 'path';
            case 'formData':
            case 'body':
            default:
                return 'body';
        }
    }

    private generateExampleValue(type?: string): string {
        switch (type) {
            case 'string': return 'test';
            case 'integer':
            case 'number': return '123';
            case 'boolean': return 'true';
            case 'array': return '[]';
            case 'object': return '{}';
            default: return 'test';
        }
    }

    private parsePostmanCollection(collection: any): Endpoint[] {
        const endpoints: Endpoint[] = [];

        const extractFromItems = (items: any[]) => {
            for (const item of items) {
                if (item.request) {
                    const endpoint: Endpoint = {
                        path: this.extractPathFromUrl(item.request.url),
                        method: item.request.method || 'GET',
                        parameters: this.extractPostmanParameters(item.request),
                        expectedStatus: 200
                    };
                    endpoints.push(endpoint);
                }

                // Handle nested items (folders)
                if (item.item) {
                    extractFromItems(item.item);
                }
            }
        };

        if (collection.item) {
            extractFromItems(collection.item);
        }

        return endpoints;
    }

    private extractPathFromUrl(url: any): string {
        if (typeof url === 'string') {
            try {
                const urlObj = new URL(url);
                return urlObj.pathname;
            } catch {
                return url;
            }
        }

        if (url.raw) {
            try {
                const urlObj = new URL(url.raw);
                return urlObj.pathname;
            } catch {
                return url.raw;
            }
        }

        if (url.path) {
            return '/' + (Array.isArray(url.path) ? url.path.join('/') : url.path);
        }

        return '/';
    }

    private extractPostmanParameters(request: any): Parameter[] {
        const parameters: Parameter[] = [];

        // Query parameters
        if (request.url?.query) {
            for (const query of request.url.query) {
                parameters.push({
                    name: query.key,
                    type: 'query',
                    required: false,
                    example: query.value || 'test'
                });
            }
        }

        // Headers
        if (request.header) {
            for (const header of request.header) {
                if (!['Authorization', 'Content-Type', 'Accept'].includes(header.key)) {
                    parameters.push({
                        name: header.key,
                        type: 'header',
                        required: false,
                        example: header.value || 'test'
                    });
                }
            }
        }

        // Body parameters
        if (request.body) {
            if (request.body.mode === 'raw' && request.body.raw) {
                try {
                    const bodyObj = JSON.parse(request.body.raw);
                    for (const [key, value] of Object.entries(bodyObj)) {
                        parameters.push({
                            name: key,
                            type: 'body',
                            required: false,
                            example: String(value)
                        });
                    }
                } catch {
                    // Not valid JSON, skip
                }
            }

            if (request.body.mode === 'formdata' && request.body.formdata) {
                for (const param of request.body.formdata) {
                    parameters.push({
                        name: param.key,
                        type: 'body',
                        required: false,
                        example: param.value || 'test'
                    });
                }
            }
        }

        return parameters;
    }

    private async discoverCommonEndpoints(baseUrl: string): Promise<Endpoint[]> {
        const endpoints: Endpoint[] = [];

        for (const path of this.commonPaths) {
            try {
                const response = await axios.head(`${baseUrl}${path}`, {
                    timeout: 5000,
                    validateStatus: () => true
                });

                if (response.status < 500) { // Include 4xx responses as valid endpoints
                    endpoints.push({
                        path,
                        method: 'GET',
                        expectedStatus: response.status,
                        parameters: []
                    });

                    logger.debug(`Found endpoint: ${path} (${response.status})`);
                }

                // Add delay to avoid overwhelming the target
                await this.delay(100);

            } catch (error) {
                // Endpoint not available, continue
            }
        }

        return endpoints;
    }

    private deduplicateEndpoints(endpoints: Endpoint[]): Endpoint[] {
        const seen = new Set<string>();
        const unique: Endpoint[] = [];

        for (const endpoint of endpoints) {
            const key = `${endpoint.method}:${endpoint.path}`;
            if (!seen.has(key)) {
                seen.add(key);
                unique.push(endpoint);
            }
        }

        return unique;
    }

    private delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}