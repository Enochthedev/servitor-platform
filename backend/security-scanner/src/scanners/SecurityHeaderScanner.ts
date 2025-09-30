import axios, { AxiosResponse } from 'axios';
import { SecurityFinding, Endpoint, AuthConfiguration, SecurityHeader } from '../types/security';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';

export class SecurityHeaderScanner {
    private readonly requiredHeaders: SecurityHeader[] = [
        {
            name: 'Content-Security-Policy',
            required: true,
            secure: false,
            recommendation: 'Implement a strict Content Security Policy to prevent XSS attacks'
        },
        {
            name: 'X-Frame-Options',
            required: true,
            secure: false,
            recommendation: 'Set X-Frame-Options to DENY or SAMEORIGIN to prevent clickjacking'
        },
        {
            name: 'X-Content-Type-Options',
            required: true,
            secure: false,
            recommendation: 'Set X-Content-Type-Options to nosniff to prevent MIME type sniffing'
        },
        {
            name: 'Strict-Transport-Security',
            required: true,
            secure: false,
            recommendation: 'Implement HSTS to enforce HTTPS connections'
        },
        {
            name: 'Referrer-Policy',
            required: false,
            secure: false,
            recommendation: 'Set Referrer-Policy to control referrer information'
        },
        {
            name: 'Permissions-Policy',
            required: false,
            secure: false,
            recommendation: 'Use Permissions-Policy to control browser features'
        },
        {
            name: 'X-XSS-Protection',
            required: false,
            secure: false,
            recommendation: 'Set X-XSS-Protection to enable browser XSS filtering (legacy browsers)'
        }
    ];

    private readonly insecureHeaders = [
        'Server',
        'X-Powered-By',
        'X-AspNet-Version',
        'X-AspNetMvc-Version'
    ];

    private readonly secureValues = {
        'Content-Security-Policy': [
            /default-src\s+'self'/i,
            /script-src\s+'self'/i,
            /object-src\s+'none'/i
        ],
        'X-Frame-Options': [
            /^DENY$/i,
            /^SAMEORIGIN$/i
        ],
        'X-Content-Type-Options': [
            /^nosniff$/i
        ],
        'Strict-Transport-Security': [
            /max-age=\d+/i,
            /includeSubDomains/i
        ],
        'Referrer-Policy': [
            /^strict-origin-when-cross-origin$/i,
            /^no-referrer$/i,
            /^same-origin$/i
        ],
        'X-XSS-Protection': [
            /^1;\s*mode=block$/i
        ]
    };

    async scan(baseUrl: string, endpoints: Endpoint[], authConfig?: AuthConfiguration): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];

        logger.info(`Starting security header scan for ${endpoints.length} endpoints`);

        // Test a representative sample of endpoints
        const testEndpoints = this.selectTestEndpoints(endpoints);

        for (const endpoint of testEndpoints) {
            try {
                const endpointFindings = await this.scanEndpoint(baseUrl, endpoint, authConfig);
                findings.push(...endpointFindings);
            } catch (error) {
                logger.error(`Error scanning headers for endpoint ${endpoint.path}:`, error);
            }
        }

        logger.info(`Security header scan completed. Found ${findings.length} issues`);
        return findings;
    }

    private selectTestEndpoints(endpoints: Endpoint[]): Endpoint[] {
        // Test up to 5 representative endpoints
        const selected: Endpoint[] = [];

        // Prioritize different types of endpoints
        const getEndpoints = endpoints.filter(e => e.method === 'GET');
        const postEndpoints = endpoints.filter(e => e.method === 'POST');
        const otherEndpoints = endpoints.filter(e => !['GET', 'POST'].includes(e.method));

        // Add at least one GET endpoint
        if (getEndpoints.length > 0) {
            selected.push(getEndpoints[0]);
        }

        // Add at least one POST endpoint
        if (postEndpoints.length > 0) {
            selected.push(postEndpoints[0]);
        }

        // Add other endpoints up to limit
        for (const endpoint of otherEndpoints) {
            if (selected.length < 5) {
                selected.push(endpoint);
            }
        }

        // Fill remaining slots with GET endpoints
        for (const endpoint of getEndpoints.slice(1)) {
            if (selected.length < 5) {
                selected.push(endpoint);
            }
        }

        return selected.length > 0 ? selected : endpoints.slice(0, 5);
    }

    private async scanEndpoint(
        baseUrl: string,
        endpoint: Endpoint,
        authConfig?: AuthConfiguration
    ): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];
        const headers = this.buildHeaders(authConfig, endpoint.headers);

        try {
            const response = await axios({
                method: endpoint.method.toLowerCase() as any,
                url: `${baseUrl}${endpoint.path}`,
                headers,
                timeout: 10000,
                validateStatus: () => true,
                maxRedirects: 0 // Don't follow redirects to test original response
            });

            const headerFindings = this.analyzeHeaders(response, endpoint);
            findings.push(...headerFindings);

        } catch (error) {
            if (error.response) {
                // Still analyze headers even if request failed
                const headerFindings = this.analyzeHeaders(error.response, endpoint);
                findings.push(...headerFindings);
            }
        }

        return findings;
    }

    private analyzeHeaders(response: AxiosResponse, endpoint: Endpoint): SecurityFinding[] {
        const findings: SecurityFinding[] = [];
        const responseHeaders = response.headers;

        // Check for missing required headers
        for (const requiredHeader of this.requiredHeaders) {
            const headerValue = this.getHeaderValue(responseHeaders, requiredHeader.name);

            if (!headerValue) {
                if (requiredHeader.required) {
                    findings.push({
                        id: uuidv4(),
                        severity: 'medium',
                        category: 'Security Headers',
                        title: `Missing Security Header: ${requiredHeader.name}`,
                        description: `The ${requiredHeader.name} security header is missing from the response`,
                        endpoint: endpoint.path,
                        method: endpoint.method,
                        recommendation: requiredHeader.recommendation,
                        cweId: this.getCweForHeader(requiredHeader.name),
                        evidence: `Response headers: ${JSON.stringify(responseHeaders)}`,
                        confidence: 0.9,
                        timestamp: new Date()
                    });
                } else {
                    findings.push({
                        id: uuidv4(),
                        severity: 'low',
                        category: 'Security Headers',
                        title: `Recommended Security Header Missing: ${requiredHeader.name}`,
                        description: `The recommended ${requiredHeader.name} security header is missing`,
                        endpoint: endpoint.path,
                        method: endpoint.method,
                        recommendation: requiredHeader.recommendation,
                        evidence: `Response headers: ${JSON.stringify(responseHeaders)}`,
                        confidence: 0.8,
                        timestamp: new Date()
                    });
                }
            } else {
                // Check if header value is secure
                const insecureValue = this.checkHeaderSecurity(requiredHeader.name, headerValue);
                if (insecureValue) {
                    findings.push({
                        id: uuidv4(),
                        severity: 'medium',
                        category: 'Security Headers',
                        title: `Insecure ${requiredHeader.name} Configuration`,
                        description: `The ${requiredHeader.name} header is present but configured insecurely`,
                        endpoint: endpoint.path,
                        method: endpoint.method,
                        recommendation: `${requiredHeader.recommendation}. Current value: ${headerValue}`,
                        cweId: this.getCweForHeader(requiredHeader.name),
                        evidence: `Header value: ${headerValue}`,
                        confidence: 0.8,
                        timestamp: new Date()
                    });
                }
            }
        }

        // Check for information disclosure headers
        for (const insecureHeader of this.insecureHeaders) {
            const headerValue = this.getHeaderValue(responseHeaders, insecureHeader);
            if (headerValue) {
                findings.push({
                    id: uuidv4(),
                    severity: 'low',
                    category: 'Information Disclosure',
                    title: `Information Disclosure Header: ${insecureHeader}`,
                    description: `The ${insecureHeader} header reveals server information that could aid attackers`,
                    endpoint: endpoint.path,
                    method: endpoint.method,
                    recommendation: `Remove or obfuscate the ${insecureHeader} header to prevent information disclosure`,
                    cweId: 'CWE-200',
                    evidence: `${insecureHeader}: ${headerValue}`,
                    confidence: 0.9,
                    timestamp: new Date()
                });
            }
        }

        // Check for HTTPS-specific headers on HTTP
        const protocol = endpoint.path.startsWith('https://') ? 'https' : 'http';
        if (protocol === 'http') {
            const hstsHeader = this.getHeaderValue(responseHeaders, 'Strict-Transport-Security');
            if (hstsHeader) {
                findings.push({
                    id: uuidv4(),
                    severity: 'low',
                    category: 'Security Headers',
                    title: 'HSTS Header on HTTP Connection',
                    description: 'Strict-Transport-Security header is present on an HTTP connection where it has no effect',
                    endpoint: endpoint.path,
                    method: endpoint.method,
                    recommendation: 'Remove HSTS header from HTTP responses or implement HTTPS',
                    evidence: `HSTS header on HTTP: ${hstsHeader}`,
                    confidence: 0.8,
                    timestamp: new Date()
                });
            }
        }

        return findings;
    }

    private getHeaderValue(headers: any, headerName: string): string | null {
        // Case-insensitive header lookup
        const lowerHeaderName = headerName.toLowerCase();
        for (const [key, value] of Object.entries(headers)) {
            if (key.toLowerCase() === lowerHeaderName) {
                return value as string;
            }
        }
        return null;
    }

    private checkHeaderSecurity(headerName: string, headerValue: string): boolean {
        const securePatterns = this.secureValues[headerName];
        if (!securePatterns) {
            return false; // No specific patterns defined, assume it's okay
        }

        // Check if the header value matches any secure pattern
        for (const pattern of securePatterns) {
            if (pattern.test(headerValue)) {
                return false; // Found a secure pattern, header is okay
            }
        }

        return true; // No secure patterns matched, header is insecure
    }

    private getCweForHeader(headerName: string): string {
        const cweMappings: Record<string, string> = {
            'Content-Security-Policy': 'CWE-79',
            'X-Frame-Options': 'CWE-1021',
            'X-Content-Type-Options': 'CWE-79',
            'Strict-Transport-Security': 'CWE-319',
            'Referrer-Policy': 'CWE-200',
            'X-XSS-Protection': 'CWE-79'
        };

        return cweMappings[headerName] || 'CWE-200';
    }

    private buildHeaders(authConfig?: AuthConfiguration, endpointHeaders?: Record<string, string>): Record<string, string> {
        const headers: Record<string, string> = {
            'User-Agent': 'Servitor Security Scanner 1.0',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            ...endpointHeaders
        };

        if (authConfig) {
            switch (authConfig.type) {
                case 'bearer':
                    if (authConfig.token) {
                        headers['Authorization'] = `Bearer ${authConfig.token}`;
                    }
                    break;
                case 'basic':
                    if (authConfig.username && authConfig.password) {
                        const credentials = Buffer.from(`${authConfig.username}:${authConfig.password}`).toString('base64');
                        headers['Authorization'] = `Basic ${credentials}`;
                    }
                    break;
                case 'apikey':
                    if (authConfig.apiKey && authConfig.headerName) {
                        headers[authConfig.headerName] = authConfig.apiKey;
                    }
                    break;
            }
        }

        return headers;
    }
}