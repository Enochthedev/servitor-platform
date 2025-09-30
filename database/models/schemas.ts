import { z } from 'zod';
import {
    UserPlan,
    ScanType,
    ScanStatus,
    TestStatus,
    SecuritySeverity,
    ComparisonOperator
} from './types';

// UUID validation schema
export const UUIDSchema = z.string().uuid();

// Email validation schema
export const EmailSchema = z.string().email();

// URL validation schema
export const URLSchema = z.string().url();

// User-related schemas
export const NotificationPreferencesSchema = z.object({
    email: z.boolean(),
    webhook: z.boolean(),
    sms: z.boolean(),
});

export const PrivacySettingsSchema = z.object({
    publicProfile: z.boolean(),
    shareMetrics: z.boolean(),
});

export const AlertThresholdsSchema = z.object({
    latency: z.number().positive(),
    errorRate: z.number().min(0).max(100),
    availability: z.number().min(0).max(100),
});

export const UserSettingsSchema = z.object({
    notifications: NotificationPreferencesSchema,
    privacy: PrivacySettingsSchema,
    defaultAlertThresholds: AlertThresholdsSchema,
});

export const CreateUserSchema = z.object({
    email: EmailSchema,
    name: z.string().min(1).max(255),
    password: z.string().min(8).max(128),
    plan: z.nativeEnum(UserPlan).optional().default(UserPlan.FREE),
    settings: UserSettingsSchema.optional(),
});

// Internal schema for creating users with hashed passwords
export const CreateUserInternalSchema = z.object({
    email: EmailSchema,
    name: z.string().min(1).max(255),
    passwordHash: z.string(),
    plan: z.nativeEnum(UserPlan).optional().default(UserPlan.FREE),
    settings: UserSettingsSchema.optional(),
});

export const UpdateUserSchema = z.object({
    name: z.string().min(1).max(255).optional(),
    plan: z.nativeEnum(UserPlan).optional(),
    settings: UserSettingsSchema.optional(),
});

export const UserSchema = z.object({
    id: UUIDSchema,
    email: EmailSchema,
    name: z.string(),
    passwordHash: z.string(),
    plan: z.nativeEnum(UserPlan),
    settings: UserSettingsSchema,
    createdAt: z.date(),
    updatedAt: z.date(),
});

// API Project schemas
export const PublicShowcaseSettingsSchema = z.object({
    enabled: z.boolean(),
    title: z.string().max(255).optional(),
    description: z.string().max(1000).optional(),
    visibleMetrics: z.array(z.string()).optional(),
    customBadges: z.boolean().optional(),
});

export const CreateAPIProjectSchema = z.object({
    name: z.string().min(1).max(255),
    description: z.string().max(1000).optional(),
    baseUrl: URLSchema,
    publicShowcase: PublicShowcaseSettingsSchema.optional(),
});

export const UpdateAPIProjectSchema = z.object({
    name: z.string().min(1).max(255).optional(),
    description: z.string().max(1000).optional(),
    baseUrl: URLSchema.optional(),
    publicShowcase: PublicShowcaseSettingsSchema.optional(),
});

export const APIProjectSchema = z.object({
    id: UUIDSchema,
    userId: UUIDSchema,
    name: z.string(),
    description: z.string().nullable(),
    baseUrl: z.string(),
    publicShowcase: PublicShowcaseSettingsSchema,
    createdAt: z.date(),
    updatedAt: z.date(),
});

// Environment schemas
export const AuthConfigurationSchema = z.object({
    type: z.enum(['none', 'basic', 'bearer', 'api_key']).optional(),
    credentials: z.object({
        username: z.string().optional(),
        password: z.string().optional(),
        token: z.string().optional(),
        apiKey: z.string().optional(),
        headerName: z.string().optional(),
    }).optional(),
});

export const CreateEnvironmentSchema = z.object({
    name: z.string().min(1).max(100),
    baseUrl: URLSchema,
    authConfig: AuthConfigurationSchema.optional(),
    isActive: z.boolean().optional().default(true),
});

export const UpdateEnvironmentSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    baseUrl: URLSchema.optional(),
    authConfig: AuthConfigurationSchema.optional(),
    isActive: z.boolean().optional(),
});

export const EnvironmentSchema = z.object({
    id: UUIDSchema,
    projectId: UUIDSchema,
    name: z.string(),
    baseUrl: z.string(),
    authConfig: AuthConfigurationSchema,
    isActive: z.boolean(),
    createdAt: z.date(),
});

// Security scan schemas
export const SecurityFindingSchema = z.object({
    severity: z.nativeEnum(SecuritySeverity),
    category: z.string(),
    description: z.string(),
    endpoint: z.string(),
    recommendation: z.string(),
    cweId: z.string().optional(),
    evidence: z.string().optional(),
});

export const AIAnalysisSchema = z.object({
    summary: z.string(),
    recommendations: z.array(z.string()),
    riskLevel: z.enum(['low', 'medium', 'high', 'critical']).optional(),
    confidence: z.number().min(0).max(1).optional(),
});

export const CreateSecurityScanSchema = z.object({
    projectId: UUIDSchema,
    environmentId: UUIDSchema.optional(),
    scanType: z.nativeEnum(ScanType),
});

export const UpdateSecurityScanSchema = z.object({
    status: z.nativeEnum(ScanStatus).optional(),
    findings: z.array(SecurityFindingSchema).optional(),
    overallScore: z.number().min(0).max(100).optional(),
    aiAnalysis: AIAnalysisSchema.optional(),
    completedAt: z.date().optional(),
});

export const SecurityScanSchema = z.object({
    id: UUIDSchema,
    projectId: UUIDSchema,
    environmentId: UUIDSchema.nullable(),
    scanType: z.nativeEnum(ScanType),
    status: z.nativeEnum(ScanStatus),
    findings: z.array(SecurityFindingSchema),
    overallScore: z.number().nullable(),
    aiAnalysis: AIAnalysisSchema,
    createdAt: z.date(),
    completedAt: z.date().nullable(),
});

// Test result schemas
export const TestConfigurationSchema = z.object({
    duration: z.number().positive(),
    concurrency: z.number().positive(),
    endpoints: z.array(z.string()).optional(),
    rampUpTime: z.number().min(0).optional(),
    thinkTime: z.number().min(0).optional(),
    customHeaders: z.record(z.string(), z.string()).optional(),
});

export const PerformanceSummarySchema = z.object({
    avgLatency: z.number(),
    maxLatency: z.number(),
    minLatency: z.number(),
    throughput: z.number(),
    errorRate: z.number(),
    totalRequests: z.number(),
    successfulRequests: z.number(),
    failedRequests: z.number(),
});

export const CreateTestResultSchema = z.object({
    projectId: UUIDSchema,
    environmentId: UUIDSchema,
    testConfig: TestConfigurationSchema,
    startTime: z.date(),
});

export const UpdateTestResultSchema = z.object({
    endTime: z.date().optional(),
    status: z.nativeEnum(TestStatus).optional(),
    summary: PerformanceSummarySchema.optional(),
    rawResults: z.record(z.string(), z.any()).optional(),
    aiAnalysis: AIAnalysisSchema.optional(),
});

export const TestResultSchema = z.object({
    id: UUIDSchema,
    projectId: UUIDSchema,
    environmentId: UUIDSchema,
    testConfig: TestConfigurationSchema,
    startTime: z.date(),
    endTime: z.date().nullable(),
    status: z.nativeEnum(TestStatus),
    summary: PerformanceSummarySchema,
    rawResults: z.record(z.string(), z.any()),
    aiAnalysis: AIAnalysisSchema,
});

// Alert configuration schemas
export const CreateAlertConfigurationSchema = z.object({
    projectId: UUIDSchema,
    environmentId: UUIDSchema.optional(),
    metricType: z.string().min(1).max(50),
    thresholdValue: z.number(),
    comparisonOperator: z.nativeEnum(ComparisonOperator),
    notificationChannels: z.array(z.string()),
    isActive: z.boolean().optional().default(true),
});

export const UpdateAlertConfigurationSchema = z.object({
    metricType: z.string().min(1).max(50).optional(),
    thresholdValue: z.number().optional(),
    comparisonOperator: z.nativeEnum(ComparisonOperator).optional(),
    notificationChannels: z.array(z.string()).optional(),
    isActive: z.boolean().optional(),
});

export const AlertConfigurationSchema = z.object({
    id: UUIDSchema,
    projectId: UUIDSchema,
    environmentId: UUIDSchema.nullable(),
    metricType: z.string(),
    thresholdValue: z.number(),
    comparisonOperator: z.nativeEnum(ComparisonOperator),
    notificationChannels: z.array(z.string()),
    isActive: z.boolean(),
    createdAt: z.date(),
    updatedAt: z.date(),
});

// Metrics schemas
export const MetricDataSchema = z.object({
    time: z.date(),
    projectId: UUIDSchema,
    environment: z.string(),
    endpoint: z.string(),
    method: z.string(),
    statusCode: z.number().optional(),
    latencyMs: z.number().optional(),
    throughputRps: z.number().optional(),
    errorRate: z.number().optional(),
    cpuUsage: z.number().optional(),
    memoryUsageMb: z.number().optional(),
    responseSizeKb: z.number().optional(),
    userAgent: z.string().optional(),
    ipAddress: z.string().optional(),
    traceId: z.string().optional(),
});

export const CreateMetricDataSchema = z.object({
    projectId: UUIDSchema,
    environment: z.string().min(1),
    endpoint: z.string().min(1),
    method: z.string().min(1),
    statusCode: z.number().int().min(100).max(599).optional(),
    latencyMs: z.number().min(0).optional(),
    throughputRps: z.number().min(0).optional(),
    errorRate: z.number().min(0).max(100).optional(),
    cpuUsage: z.number().min(0).max(100).optional(),
    memoryUsageMb: z.number().min(0).optional(),
    responseSizeKb: z.number().min(0).optional(),
    userAgent: z.string().optional(),
    ipAddress: z.string().optional(),
    traceId: z.string().max(32).optional(),
});

// Query options schema
export const QueryOptionsSchema = z.object({
    limit: z.number().int().min(1).max(1000).optional(),
    offset: z.number().int().min(0).optional(),
    orderBy: z.string().optional(),
    orderDirection: z.enum(['ASC', 'DESC']).optional(),
    filters: z.record(z.string(), z.any()).optional(),
});

// Validation helper functions
export function validateSchema<T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; errors: string[] } {
    const result = schema.safeParse(data);

    if (result.success) {
        return { success: true, data: result.data };
    } else {
        return {
            success: false,
            errors: result.error.issues.map((err: any) => `${err.path.join('.')}: ${err.message}`)
        };
    }
}

export function createValidator<T>(schema: z.ZodSchema<T>) {
    return (data: unknown) => validateSchema(schema, data);
}