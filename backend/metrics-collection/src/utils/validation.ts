import { z } from 'zod';
import { CreateMetricDataInput, MetricValidationError } from '../types/metrics';

// UUID validation schema
const UUIDSchema = z.string().uuid();

// Metric data validation schema
export const CreateMetricDataSchema = z.object({
    projectId: UUIDSchema,
    environment: z.string().min(1).max(50),
    endpoint: z.string().min(1).max(500),
    method: z.string().min(1).max(10),
    statusCode: z.number().int().min(100).max(599).optional(),
    latencyMs: z.number().min(0).max(300000).optional(), // Max 5 minutes
    throughputRps: z.number().min(0).max(1000000).optional(),
    errorRate: z.number().min(0).max(100).optional(),
    cpuUsage: z.number().min(0).max(100).optional(),
    memoryUsageMb: z.number().min(0).max(1000000).optional(), // Max 1TB
    responseSizeKb: z.number().min(0).max(1000000).optional(), // Max 1GB
    userAgent: z.string().max(500).optional(),
    ipAddress: z.string().ip().optional(),
    traceId: z.string().max(32).optional(),
});

// Batch validation schema
export const MetricBatchSchema = z.object({
    metrics: z.array(CreateMetricDataSchema).min(1).max(1000), // Max 1000 metrics per batch
    timestamp: z.string().datetime().optional(),
});

/**
 * Validate a single metric data point
 */
export function validateMetricData(data: unknown): {
    success: true;
    data: CreateMetricDataInput;
} | {
    success: false;
    errors: MetricValidationError[];
} {
    const result = CreateMetricDataSchema.safeParse(data);

    if (result.success) {
        return { success: true, data: result.data };
    }

    const errors: MetricValidationError[] = result.error.issues.map(issue => ({
        field: issue.path.join('.'),
        message: issue.message,
        value: issue.path.reduce((obj: any, key) => obj?.[key], data),
    }));

    return { success: false, errors };
}

/**
 * Validate a batch of metrics
 */
export function validateMetricBatch(data: unknown): {
    success: true;
    data: { metrics: CreateMetricDataInput[]; timestamp?: Date };
} | {
    success: false;
    errors: MetricValidationError[];
} {
    const result = MetricBatchSchema.safeParse(data);

    if (result.success) {
        return {
            success: true,
            data: {
                metrics: result.data.metrics,
                timestamp: result.data.timestamp ? new Date(result.data.timestamp) : undefined,
            },
        };
    }

    const errors: MetricValidationError[] = result.error.issues.map(issue => ({
        field: issue.path.join('.'),
        message: issue.message,
        value: issue.path.reduce((obj: any, key) => obj?.[key], data),
    }));

    return { success: false, errors };
}

/**
 * Sanitize metric data by removing potentially harmful content
 */
export function sanitizeMetricData(data: CreateMetricDataInput): CreateMetricDataInput {
    return {
        ...data,
        endpoint: sanitizeString(data.endpoint),
        method: sanitizeString(data.method).toUpperCase(),
        environment: sanitizeString(data.environment),
        userAgent: data.userAgent ? sanitizeString(data.userAgent) : undefined,
        traceId: data.traceId ? sanitizeString(data.traceId) : undefined,
    };
}

/**
 * Sanitize string by removing potentially harmful characters
 */
function sanitizeString(str: string): string {
    return str
        .replace(/[<>\"'&]/g, '') // Remove HTML/XML characters
        .replace(/[\x00-\x1f\x7f-\x9f]/g, '') // Remove control characters
        .trim();
}

/**
 * Validate project access (placeholder for actual authorization)
 */
export function validateProjectAccess(projectId: string, userId?: string): boolean {
    // TODO: Implement actual project access validation
    // This should check if the user has access to the project
    return true;
}