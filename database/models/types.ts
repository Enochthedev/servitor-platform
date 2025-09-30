// Base types and enums used across all models

export type UUID = string;

export enum UserPlan {
    FREE = 'free',
    PRO = 'pro',
    ENTERPRISE = 'enterprise',
}

export enum ScanType {
    AUTOMATED = 'automated',
    PROFESSIONAL = 'professional',
}

export enum ScanStatus {
    PENDING = 'pending',
    RUNNING = 'running',
    COMPLETED = 'completed',
    FAILED = 'failed',
}

export enum TestStatus {
    QUEUED = 'queued',
    RUNNING = 'running',
    COMPLETED = 'completed',
    FAILED = 'failed',
}

export enum SecuritySeverity {
    LOW = 'low',
    MEDIUM = 'medium',
    HIGH = 'high',
    CRITICAL = 'critical',
}

export enum ComparisonOperator {
    GREATER_THAN = '>',
    LESS_THAN = '<',
    GREATER_THAN_OR_EQUAL = '>=',
    LESS_THAN_OR_EQUAL = '<=',
    EQUAL = '=',
}

export interface NotificationPreferences {
    email: boolean;
    webhook: boolean;
    sms: boolean;
}

export interface PrivacySettings {
    publicProfile: boolean;
    shareMetrics: boolean;
}

export interface AlertThresholds {
    latency: number;
    errorRate: number;
    availability: number;
}

export interface UserSettings {
    notifications: NotificationPreferences;
    privacy: PrivacySettings;
    defaultAlertThresholds: AlertThresholds;
}

export interface PublicShowcaseSettings {
    enabled: boolean;
    title?: string;
    description?: string;
    visibleMetrics?: string[];
    customBadges?: boolean;
}

export interface AuthConfiguration {
    type?: 'none' | 'basic' | 'bearer' | 'api_key';
    credentials?: {
        username?: string;
        password?: string;
        token?: string;
        apiKey?: string;
        headerName?: string;
    };
}

export interface SecurityFinding {
    severity: SecuritySeverity;
    category: string;
    description: string;
    endpoint: string;
    recommendation: string;
    cweId?: string;
    evidence?: string;
}

export interface AIAnalysis {
    summary: string;
    recommendations: string[];
    riskLevel?: 'low' | 'medium' | 'high' | 'critical';
    confidence?: number;
}

export interface TestConfiguration {
    duration: number;
    concurrency: number;
    endpoints?: string[];
    rampUpTime?: number;
    thinkTime?: number;
    customHeaders?: Record<string, string>;
}

export interface PerformanceSummary {
    avgLatency: number;
    maxLatency: number;
    minLatency: number;
    throughput: number;
    errorRate: number;
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
}

export interface MetricData {
    time: Date;
    projectId: UUID;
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

// Base model interface that all models extend
export interface BaseModel {
    id: UUID;
    createdAt: Date;
    updatedAt?: Date;
}

// Validation result interface
export interface ValidationResult {
    isValid: boolean;
    errors: string[];
}

// Database query options
export interface QueryOptions {
    limit?: number;
    offset?: number;
    orderBy?: string;
    orderDirection?: 'ASC' | 'DESC';
    filters?: Record<string, any>;
}

// Pagination result
export interface PaginatedResult<T> {
    data: T[];
    total: number;
    page: number;
    pageSize: number;
    hasNext: boolean;
    hasPrevious: boolean;
}