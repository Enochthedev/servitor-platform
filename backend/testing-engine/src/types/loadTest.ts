export interface LoadTestConfiguration {
    projectId: string;
    environment: string;
    baseUrl: string;
    endpoints: TestEndpoint[];
    duration: number; // in seconds
    concurrency: number; // virtual users
    rampUpDuration?: number; // in seconds
    thresholds?: TestThresholds;
    options?: LoadTestOptions;
}

export interface TestEndpoint {
    path: string;
    method: string;
    headers?: Record<string, string>;
    body?: any;
    weight?: number; // for weighted distribution
    expectedStatus?: number;
}

export interface TestThresholds {
    avgLatency?: number; // ms
    p95Latency?: number; // ms
    p99Latency?: number; // ms
    errorRate?: number; // percentage
    throughput?: number; // requests per second
}

export interface LoadTestOptions {
    userAgent?: string;
    timeout?: number;
    keepAlive?: boolean;
    followRedirects?: boolean;
    maxRedirects?: number;
    authToken?: string;
    customHeaders?: Record<string, string>;
}

export interface LoadTestRun {
    id: string;
    projectId: string;
    environment: string;
    configuration: LoadTestConfiguration;
    status: LoadTestStatus;
    startTime?: Date;
    endTime?: Date;
    results?: LoadTestResults;
    error?: string;
    createdAt: Date;
    updatedAt: Date;
}

export type LoadTestStatus =
    | 'queued'
    | 'running'
    | 'completed'
    | 'failed'
    | 'cancelled';

export interface LoadTestResults {
    summary: TestSummary;
    metrics: TestMetrics;
    endpointResults: EndpointResult[];
    thresholdResults: ThresholdResult[];
    rawResults?: any; // Raw k6 output
}

export interface TestSummary {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    avgLatency: number;
    p95Latency: number;
    p99Latency: number;
    minLatency: number;
    maxLatency: number;
    throughput: number;
    errorRate: number;
    duration: number;
    virtualUsers: number;
}

export interface TestMetrics {
    latencyDistribution: LatencyDistribution;
    throughputOverTime: ThroughputPoint[];
    errorDistribution: ErrorDistribution;
    responseTimePercentiles: PercentileData[];
}

export interface LatencyDistribution {
    '0-10ms': number;
    '10-50ms': number;
    '50-100ms': number;
    '100-500ms': number;
    '500ms-1s': number;
    '1s-5s': number;
    '5s+': number;
}

export interface ThroughputPoint {
    timestamp: Date;
    requestsPerSecond: number;
    virtualUsers: number;
}

export interface ErrorDistribution {
    [statusCode: string]: {
        count: number;
        percentage: number;
        examples: string[];
    };
}

export interface PercentileData {
    percentile: number;
    latency: number;
}

export interface EndpointResult {
    path: string;
    method: string;
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    avgLatency: number;
    p95Latency: number;
    p99Latency: number;
    throughput: number;
    errorRate: number;
    statusCodeDistribution: Record<number, number>;
}

export interface ThresholdResult {
    metric: string;
    threshold: number;
    actual: number;
    passed: boolean;
    description: string;
}

export interface K6Config {
    stages?: K6Stage[];
    thresholds?: Record<string, string[]>;
    options?: K6Options;
}

export interface K6Stage {
    duration: string;
    target: number;
}

export interface K6Options {
    vus?: number;
    duration?: string;
    iterations?: number;
    rps?: number;
    userAgent?: string;
    timeout?: string;
    noConnectionReuse?: boolean;
    noVUConnectionReuse?: boolean;
    minIterationDuration?: string;
    maxRedirects?: number;
    batch?: number;
    batchPerHost?: number;
    httpDebug?: string;
    insecureSkipTLSVerify?: boolean;
    tlsVersion?: string;
    tlsCipherSuites?: string[];
    summaryTrendStats?: string[];
    systemTags?: string[];
}

export interface TestQueueJob {
    testId: string;
    configuration: LoadTestConfiguration;
    priority?: number;
    attempts?: number;
    delay?: number;
}