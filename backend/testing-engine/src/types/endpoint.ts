export interface Endpoint {
    path: string;
    method: string;
    summary?: string;
    description?: string;
    parameters?: Parameter[];
    requestBody?: RequestBody;
    responses?: Record<string, Response>;
    security?: SecurityRequirement[];
    tags?: string[];
}

export interface Parameter {
    name: string;
    in: 'query' | 'header' | 'path' | 'cookie';
    required?: boolean;
    schema?: Schema;
    description?: string;
    example?: any;
}

export interface RequestBody {
    description?: string;
    required?: boolean;
    content?: Record<string, MediaType>;
}

export interface MediaType {
    schema?: Schema;
    example?: any;
    examples?: Record<string, Example>;
}

export interface Example {
    summary?: string;
    description?: string;
    value?: any;
}

export interface Response {
    description: string;
    content?: Record<string, MediaType>;
    headers?: Record<string, Header>;
}

export interface Header {
    description?: string;
    required?: boolean;
    schema?: Schema;
}

export interface Schema {
    type?: string;
    format?: string;
    items?: Schema;
    properties?: Record<string, Schema>;
    required?: string[];
    enum?: any[];
    example?: any;
    default?: any;
}

export interface SecurityRequirement {
    [key: string]: string[];
}

export interface DiscoveryResult {
    endpoints: Endpoint[];
    baseUrl: string;
    title?: string;
    version?: string;
    description?: string;
    servers?: Server[];
}

export interface Server {
    url: string;
    description?: string;
}

export interface DiscoveryOptions {
    timeout?: number;
    followRedirects?: boolean;
    maxRedirects?: number;
    userAgent?: string;
    headers?: Record<string, string>;
    authToken?: string;
}

export interface CommonEndpointPattern {
    path: string;
    methods: string[];
    description: string;
    priority: number;
}