export interface SecurityFinding {
    id: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    category: string;
    title: string;
    description: string;
    endpoint: string;
    method: string;
    recommendation: string;
    cweId?: string;
    evidence?: string;
    confidence: number;
    timestamp: Date;
}

export interface SecurityScan {
    id: string;
    projectId: string;
    environment: string;
    scanType: 'automated' | 'professional';
    status: 'pending' | 'running' | 'completed' | 'failed';
    findings: SecurityFinding[];
    overallScore: number;
    createdAt: Date;
    completedAt?: Date;
    errorMessage?: string;
}

export interface ScanConfiguration {
    projectId: string;
    environment: string;
    baseUrl: string;
    endpoints?: Endpoint[];
    authConfig?: AuthConfiguration;
    scanDepth: 'basic' | 'comprehensive';
    timeout: number;
}

export interface Endpoint {
    path: string;
    method: string;
    parameters?: Parameter[];
    headers?: Record<string, string>;
    expectedStatus?: number;
}

export interface Parameter {
    name: string;
    type: 'query' | 'body' | 'header' | 'path';
    required: boolean;
    example?: string;
}

export interface AuthConfiguration {
    type: 'none' | 'bearer' | 'basic' | 'apikey';
    token?: string;
    username?: string;
    password?: string;
    apiKey?: string;
    headerName?: string;
}

export interface ScanResult {
    findings: SecurityFinding[];
    overallScore: number;
    scanDuration: number;
    endpointsScanned: number;
    summary: ScanSummary;
}

export interface ScanSummary {
    criticalCount: number;
    highCount: number;
    mediumCount: number;
    lowCount: number;
    totalFindings: number;
    complianceStatus: ComplianceStatus;
}

export interface ComplianceStatus {
    owasp: {
        score: number;
        compliant: boolean;
        failedChecks: string[];
    };
    headers: {
        score: number;
        missing: string[];
        insecure: string[];
    };
}

export interface SecurityHeader {
    name: string;
    value?: string;
    required: boolean;
    secure: boolean;
    recommendation?: string;
}