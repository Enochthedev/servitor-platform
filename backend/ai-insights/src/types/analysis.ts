export interface AIAnalysisRequest {
    projectId: string;
    dataType: 'performance' | 'security' | 'combined';
    timeRange: {
        start: Date;
        end: Date;
    };
    context?: {
        previousAnalysis?: string;
        userPreferences?: Record<string, any>;
    };
}

export interface AIAnalysisResponse {
    analysisId: string;
    projectId: string;
    dataType: string;
    insights: {
        summary: string;
        recommendations: Recommendation[];
        trends: TrendAnalysis[];
        anomalies: Anomaly[];
    };
    confidence: number;
    generatedAt: Date;
    metadata: {
        modelUsed: string;
        tokensUsed: number;
        processingTimeMs: number;
    };
}

export interface Recommendation {
    id: string;
    title: string;
    description: string;
    category: 'performance' | 'security' | 'optimization' | 'best-practice';
    priority: 'low' | 'medium' | 'high' | 'critical';
    impact: {
        description: string;
        estimatedImprovement: string;
        metrics: string[];
    };
    implementation: {
        difficulty: 1 | 2 | 3 | 4 | 5;
        estimatedTimeHours: number;
        steps: string[];
        codeExamples?: string[];
    };
    tags: string[];
}

export interface TrendAnalysis {
    metric: string;
    trend: 'improving' | 'degrading' | 'stable' | 'volatile';
    direction: 'up' | 'down' | 'flat';
    confidence: number;
    timeframe: string;
    description: string;
    significance: 'low' | 'medium' | 'high';
}

export interface Anomaly {
    id: string;
    type: 'latency' | 'throughput' | 'error_rate' | 'security' | 'resource_usage';
    timestamp: Date;
    value: number;
    expectedRange: {
        min: number;
        max: number;
    };
    severity: 'low' | 'medium' | 'high' | 'critical';
    description: string;
    possibleCauses: string[];
    suggestedActions: string[];
}

export interface PerformanceMetrics {
    timestamp: Date;
    endpoint: string;
    method: string;
    latency: number;
    throughput: number;
    errorRate: number;
    statusCode: number;
    responseSize: number;
    cpuUsage?: number;
    memoryUsage?: number;
}

export interface SecurityFinding {
    id: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    category: string;
    title: string;
    description: string;
    endpoint: string;
    method: string;
    evidence: string;
    cweId?: string;
    owaspCategory?: string;
    recommendation: string;
    detectedAt: Date;
}

export interface ProcessedMetrics {
    projectId: string;
    timeRange: {
        start: Date;
        end: Date;
    };
    summary: {
        totalRequests: number;
        avgLatency: number;
        p95Latency: number;
        p99Latency: number;
        avgThroughput: number;
        peakThroughput: number;
        errorRate: number;
        uptime: number;
    };
    endpointMetrics: EndpointMetrics[];
    timeSeries: {
        timestamps: Date[];
        latency: number[];
        throughput: number[];
        errorRate: number[];
    };
    resourceUsage?: {
        avgCpuUsage: number;
        peakCpuUsage: number;
        avgMemoryUsage: number;
        peakMemoryUsage: number;
    };
}

export interface EndpointMetrics {
    endpoint: string;
    method: string;
    requestCount: number;
    avgLatency: number;
    p95Latency: number;
    errorRate: number;
    throughput: number;
    statusCodeDistribution: Record<number, number>;
}

export interface AIPromptTemplate {
    id: string;
    name: string;
    category: 'performance' | 'security' | 'optimization';
    template: string;
    variables: string[];
    description: string;
    version: string;
}

export interface AIServiceConfig {
    provider: 'openai' | 'claude';
    model: string;
    maxTokens: number;
    temperature: number;
    timeout: number;
    retryAttempts: number;
    fallbackModel?: string;
}

export interface AIServiceResponse {
    success: boolean;
    data?: any;
    error?: {
        code: string;
        message: string;
        details?: any;
    };
    metadata: {
        tokensUsed: number;
        processingTimeMs: number;
        modelUsed: string;
        retryCount: number;
    };
}