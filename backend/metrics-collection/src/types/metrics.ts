export interface MetricData {
    time: Date;
    projectId: string;
    environment: string;
    endpoint: string;
    method: string;
    statusCode?: number;
    latencyMs?: number;
    throughputRps?: number;
    errorRate?: number;
    cpuUsage?: number;
    memoryUsageMb?: number;
    responseSizeKb?: number;
    userAgent?: string;
    ipAddress?: string;
    traceId?: string;
}

export interface CreateMetricDataInput {
    projectId: string;
    environment: string;
    endpoint: string;
    method: string;
    statusCode?: number;
    latencyMs?: number;
    throughputRps?: number;
    errorRate?: number;
    cpuUsage?: number;
    memoryUsageMb?: number;
    responseSizeKb?: number;
    userAgent?: string;
    ipAddress?: string;
    traceId?: string;
}

export interface MetricBatch {
    metrics: CreateMetricDataInput[];
    timestamp?: Date;
}

export interface WebSocketMessage {
    type: 'subscribe' | 'unsubscribe' | 'metric_update' | 'error' | 'connected';
    channel?: string;
    projectId?: string;
    environment?: string;
    data?: any;
    error?: string;
}

export interface RateLimitInfo {
    limit: number;
    remaining: number;
    resetTime: Date;
}

export interface MetricValidationError {
    field: string;
    message: string;
    value?: any;
}