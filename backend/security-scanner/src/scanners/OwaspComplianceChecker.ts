import axios, { AxiosResponse } from 'axios';
import { SecurityFinding, Endpoint, AuthConfiguration, ComplianceStatus } from '../types/security';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';

export class OwaspComplianceChecker {
    private readonly owaspTop10Checks = [
        {
            id: 'A01_2021',
            name: 'Broken Access Control',
            description: 'Check for proper access controls and authorization',
            severity: 'high' as const
        },
        {
            id: 'A02_2021',
            name: 'Cryptographic Failures',
            description: 'Check for proper encryption and data protection',
            severity: 'high' as const
        },
        {
            id: 'A03_2021',
            name: 'Injection',
            description: 'Check for injection vulnerabilities (SQL, NoSQL, OS, LDAP)',
            severity: 'high' as const
        },
        {
            id: 'A04_2021',
            name: 'Insecure Design',
            description: 'Check for secure design patterns and architecture',
            severity: 'medium' as const
        },
        {
            id: 'A05_2021',
            name: 'Security Misconfiguration',
            description: 'Check for proper security configuration',
            severity: 'medium' as const
        },
        {
            id: 'A06_2021',
            name: 'Vulnerable and Outdated Components',
            description: 'Check for known vulnerable components',
            severity: 'medium' as const
        },
        {
            id: 'A07_2021',
            name: 'Identification and Authentication Failures',
            description: 'Check for proper authentication and session management',
            severity: 'high' as const
        },
        {
            id: 'A08_2021',
            name: 'Software and Data Integrity Failures',
            description: 'Check for integrity verification and secure updates',
            severity: 'medium' as const
        },
        {
            id: 'A09_2021',
            name: 'Security Logging and Monitoring Failures',
            description: 'Check for proper logging and monitoring',
            severity: 'low' as const
        },
        {
            id: 'A10_2021',
            name: 'Server-Side Request Forgery (SSRF)',
            description: 'Check for SSRF vulnerabilities',
            severity: 'medium' as const
        }
    ];

    async scan(baseUrl: string, endpoints: Endpoint[], authConfig?: AuthConfiguration): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];

        logger.info(`Starting OWASP compliance scan for ${endpoints.length} endpoints`);

        // Run each OWASP Top 10 check
        const accessControlFindings = await this.checkAccessControl(baseUrl, endpoints, authConfig);
        findings.push(...accessControlFindings);

        const cryptoFindings = await this.checkCryptographicFailures(baseUrl, endpoints, authConfig);
        findings.push(...cryptoFindings);

        const configFindings = await this.checkSecurityMisconfiguration(baseUrl, endpoints, authConfig);
        findings.push(...configFindings);

        const authFindings = await this.checkAuthenticationFailures(baseUrl, endpoints, authConfig);
        findings.push(...authFindings);

        const ssrfFindings = await this.checkSSRF(baseUrl, endpoints, authConfig);
        findings.push(...ssrfFindings);

        const loggingFindings = await this.checkLoggingAndMonitoring(baseUrl, endpoints, authConfig);
        findings.push(...loggingFindings);

        logger.info(`OWASP compliance scan completed. Found ${findings.length} compliance issues`);
        return findings;
    }

    private async checkAccessControl(
        baseUrl: string,
        endpoints: Endpoint[],
        authConfig?: AuthConfiguration
    ): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];

        // Test for broken access control
        for (const endpoint of endpoints) {
            try {
                // Test without authentication
                const unauthResponse = await axios({
                    method: endpoint.method.toLowerCase() as any,
                    url: `${baseUrl}${endpoint.path}`,
                    timeout: 10000,
                    validateStatus: () => true
                });

                // Test with authentication if available
                let authResponse: AxiosResponse | null = null;
                if (authConfig) {
                    const headers = this.buildHeaders(authConfig);
                    authResponse = await axios({
                        method: endpoint.method.toLowerCase() as any,
                        url: `${baseUrl}${endpoint.path}`,
                        headers,
                        timeout: 10000,
                        validateStatus: () => true
                    });
                }

                // Analyze access control
                const accessControlIssue = this.analyzeAccessControl(endpoint, unauthResponse, authResponse);
                if (accessControlIssue) {
                    findings.push(accessControlIssue);
                }

                await this.delay(100);

            } catch (error) {
                logger.debug(`Access control check failed for ${endpoint.path}:`, error.message);
            }
        }

        return findings;
    }

    private analyzeAccessControl(
        endpoint: Endpoint,
        unauthResponse: AxiosResponse,
        authResponse?: AxiosResponse | null
    ): SecurityFinding | null {
        // Check if sensitive endpoints are accessible without authentication
        const sensitivePatterns = [
            /\/admin/i,
            /\/dashboard/i,
            /\/profile/i,
            /\/user/i,
            /\/account/i,
            /\/settings/i,
            /\/config/i
        ];

        const isSensitiveEndpoint = sensitivePatterns.some(pattern => pattern.test(endpoint.path));

        if (isSensitiveEndpoint && unauthResponse.status === 200) {
            return {
                id: uuidv4(),
                severity: 'high',
                category: 'Broken Access Control',
                title: 'Sensitive Endpoint Accessible Without Authentication',
                description: `Sensitive endpoint ${endpoint.path} is accessible without authentication`,
                endpoint: endpoint.path,
                method: endpoint.method,
                recommendation: 'Implement proper authentication and authorization checks for sensitive endpoints',
                cweId: 'CWE-284',
                evidence: `Unauthenticated request returned status ${unauthResponse.status}`,
                confidence: 0.8,
                timestamp: new Date()
            };
        }

        // Check for privilege escalation
        if (authResponse && unauthResponse.status !== authResponse.status) {
            if (unauthResponse.status === 200 && authResponse.status !== 200) {
                return {
                    id: uuidv4(),
                    severity: 'medium',
                    category: 'Broken Access Control',
                    title: 'Inconsistent Access Control Behavior',
                    description: `Endpoint ${endpoint.path} shows inconsistent behavior between authenticated and unauthenticated requests`,
                    endpoint: endpoint.path,
                    method: endpoint.method,
                    recommendation: 'Review access control logic to ensure consistent behavior',
                    cweId: 'CWE-284',
                    evidence: `Unauthenticated: ${unauthResponse.status}, Authenticated: ${authResponse.status}`,
                    confidence: 0.6,
                    timestamp: new Date()
                };
            }
        }

        return null;
    }

    private async checkCryptographicFailures(
        baseUrl: string,
        endpoints: Endpoint[],
        authConfig?: AuthConfiguration
    ): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];

        // Check if API is served over HTTPS
        if (baseUrl.startsWith('http://')) {
            findings.push({
                id: uuidv4(),
                severity: 'high',
                category: 'Cryptographic Failures',
                title: 'API Not Served Over HTTPS',
                description: 'The API is served over HTTP instead of HTTPS, exposing data in transit',
                endpoint: 'All endpoints',
                method: 'ALL',
                recommendation: 'Implement HTTPS with proper TLS configuration and redirect HTTP to HTTPS',
                cweId: 'CWE-319',
                evidence: `Base URL: ${baseUrl}`,
                confidence: 1.0,
                timestamp: new Date()
            });
        }

        // Test for weak TLS configuration (if HTTPS)
        if (baseUrl.startsWith('https://')) {
            try {
                const response = await axios.get(baseUrl, {
                    timeout: 10000,
                    validateStatus: () => true
                });

                // Check for security headers related to HTTPS
                const hstsHeader = response.headers['strict-transport-security'];
                if (!hstsHeader) {
                    findings.push({
                        id: uuidv4(),
                        severity: 'medium',
                        category: 'Cryptographic Failures',
                        title: 'Missing HSTS Header',
                        description: 'The Strict-Transport-Security header is missing, allowing potential downgrade attacks',
                        endpoint: baseUrl,
                        method: 'GET',
                        recommendation: 'Implement HSTS header with appropriate max-age and includeSubDomains directive',
                        cweId: 'CWE-319',
                        evidence: 'No Strict-Transport-Security header found',
                        confidence: 0.9,
                        timestamp: new Date()
                    });
                }
            } catch (error) {
                logger.debug('HTTPS configuration check failed:', error.message);
            }
        }

        return findings;
    }

    private async checkSecurityMisconfiguration(
        baseUrl: string,
        endpoints: Endpoint[],
        authConfig?: AuthConfiguration
    ): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];

        // Check for common misconfigurations
        const testPaths = [
            '/.env',
            '/config.json',
            '/swagger.json',
            '/api-docs',
            '/debug',
            '/test',
            '/admin',
            '/phpmyadmin',
            '/wp-admin',
            '/.git/config',
            '/robots.txt',
            '/sitemap.xml'
        ];

        for (const path of testPaths) {
            try {
                const response = await axios.get(`${baseUrl}${path}`, {
                    timeout: 5000,
                    validateStatus: () => true
                });

                if (response.status === 200) {
                    const severity = this.getMisconfigurationSeverity(path, response);

                    findings.push({
                        id: uuidv4(),
                        severity,
                        category: 'Security Misconfiguration',
                        title: `Exposed Configuration File: ${path}`,
                        description: `Configuration file or sensitive path ${path} is publicly accessible`,
                        endpoint: path,
                        method: 'GET',
                        recommendation: 'Restrict access to configuration files and sensitive paths',
                        cweId: 'CWE-200',
                        evidence: `Status: ${response.status}, Content-Length: ${response.headers['content-length'] || 'unknown'}`,
                        confidence: 0.9,
                        timestamp: new Date()
                    });
                }

                await this.delay(100);

            } catch (error) {
                // Expected for most paths
            }
        }

        return findings;
    }

    private getMisconfigurationSeverity(path: string, response: AxiosResponse): 'low' | 'medium' | 'high' | 'critical' {
        const highRiskPaths = ['.env', 'config.json', '.git/config'];
        const mediumRiskPaths = ['swagger.json', 'api-docs', 'debug'];

        if (highRiskPaths.some(p => path.includes(p))) {
            return 'high';
        }

        if (mediumRiskPaths.some(p => path.includes(p))) {
            return 'medium';
        }

        return 'low';
    }

    private async checkAuthenticationFailures(
        baseUrl: string,
        endpoints: Endpoint[],
        authConfig?: AuthConfiguration
    ): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];

        // Test for weak authentication mechanisms
        const authEndpoints = endpoints.filter(e =>
            e.path.includes('login') ||
            e.path.includes('auth') ||
            e.path.includes('signin')
        );

        for (const endpoint of authEndpoints) {
            try {
                // Test for common authentication bypasses
                const bypassTests = [
                    { username: 'admin', password: 'admin' },
                    { username: 'admin', password: 'password' },
                    { username: 'admin', password: '123456' },
                    { username: 'test', password: 'test' },
                    { username: '', password: '' }
                ];

                for (const creds of bypassTests) {
                    const response = await axios.post(`${baseUrl}${endpoint.path}`, creds, {
                        timeout: 10000,
                        validateStatus: () => true
                    });

                    if (response.status === 200 || response.status === 201) {
                        findings.push({
                            id: uuidv4(),
                            severity: 'critical',
                            category: 'Authentication Failures',
                            title: 'Weak Default Credentials',
                            description: `Authentication endpoint accepts weak default credentials`,
                            endpoint: endpoint.path,
                            method: endpoint.method,
                            recommendation: 'Implement strong password policies and remove default credentials',
                            cweId: 'CWE-521',
                            evidence: `Successful login with credentials: ${JSON.stringify(creds)}`,
                            confidence: 0.9,
                            timestamp: new Date()
                        });
                        break; // Don't test more credentials for this endpoint
                    }

                    await this.delay(200);
                }

            } catch (error) {
                logger.debug(`Authentication test failed for ${endpoint.path}:`, error.message);
            }
        }

        return findings;
    }

    private async checkSSRF(
        baseUrl: string,
        endpoints: Endpoint[],
        authConfig?: AuthConfiguration
    ): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];

        // SSRF test payloads
        const ssrfPayloads = [
            'http://localhost:22',
            'http://127.0.0.1:22',
            'http://169.254.169.254/latest/meta-data/',
            'file:///etc/passwd',
            'http://internal.example.com',
            'gopher://127.0.0.1:22'
        ];

        for (const endpoint of endpoints) {
            if (!endpoint.parameters) continue;

            const urlParams = endpoint.parameters.filter(p =>
                p.name.toLowerCase().includes('url') ||
                p.name.toLowerCase().includes('uri') ||
                p.name.toLowerCase().includes('link') ||
                p.name.toLowerCase().includes('callback')
            );

            for (const param of urlParams) {
                for (const payload of ssrfPayloads) {
                    try {
                        const headers = this.buildHeaders(authConfig);
                        let response: AxiosResponse;

                        if (param.type === 'query') {
                            response = await axios.get(`${baseUrl}${endpoint.path}?${param.name}=${encodeURIComponent(payload)}`, {
                                headers,
                                timeout: 15000, // Longer timeout for SSRF detection
                                validateStatus: () => true
                            });
                        } else {
                            response = await axios({
                                method: endpoint.method.toLowerCase() as any,
                                url: `${baseUrl}${endpoint.path}`,
                                data: { [param.name]: payload },
                                headers: { ...headers, 'Content-Type': 'application/json' },
                                timeout: 15000,
                                validateStatus: () => true
                            });
                        }

                        // Check for SSRF indicators
                        if (this.detectSSRF(response, payload)) {
                            findings.push({
                                id: uuidv4(),
                                severity: 'high',
                                category: 'Server-Side Request Forgery',
                                title: 'Possible SSRF Vulnerability',
                                description: `Possible SSRF vulnerability detected in parameter '${param.name}' of endpoint ${endpoint.path}`,
                                endpoint: endpoint.path,
                                method: endpoint.method,
                                recommendation: 'Implement URL validation, use allowlists for external requests, and restrict internal network access',
                                cweId: 'CWE-918',
                                evidence: `Payload: ${payload}, Response status: ${response.status}`,
                                confidence: 0.7,
                                timestamp: new Date()
                            });
                        }

                        await this.delay(200);

                    } catch (error) {
                        // Timeouts might indicate successful SSRF
                        if (error.code === 'ECONNABORTED') {
                            findings.push({
                                id: uuidv4(),
                                severity: 'medium',
                                category: 'Server-Side Request Forgery',
                                title: 'Possible SSRF - Request Timeout',
                                description: `Request timeout when testing SSRF payload in parameter '${param.name}' of endpoint ${endpoint.path}`,
                                endpoint: endpoint.path,
                                method: endpoint.method,
                                recommendation: 'Investigate the timeout behavior and implement proper URL validation',
                                cweId: 'CWE-918',
                                evidence: `Payload: ${payload}, Request timed out`,
                                confidence: 0.5,
                                timestamp: new Date()
                            });
                        }
                    }
                }
            }
        }

        return findings;
    }

    private detectSSRF(response: AxiosResponse, payload: string): boolean {
        // Check for successful internal requests
        if (payload.includes('localhost') || payload.includes('127.0.0.1')) {
            if (response.status === 200 && response.data) {
                return true;
            }
        }

        // Check for AWS metadata service response
        if (payload.includes('169.254.169.254')) {
            if (response.status === 200 || response.data?.toString().includes('ami-')) {
                return true;
            }
        }

        // Check for file protocol success
        if (payload.includes('file://')) {
            if (response.status === 200 && response.data?.toString().includes('root:')) {
                return true;
            }
        }

        return false;
    }

    private async checkLoggingAndMonitoring(
        baseUrl: string,
        endpoints: Endpoint[],
        authConfig?: AuthConfiguration
    ): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];

        // This is a basic check - in a real implementation, this would require
        // access to application logs and monitoring systems

        // Check for verbose error messages that might indicate poor logging practices
        for (const endpoint of endpoints.slice(0, 3)) { // Test a few endpoints
            try {
                // Send malformed request to trigger error
                const response = await axios({
                    method: endpoint.method.toLowerCase() as any,
                    url: `${baseUrl}${endpoint.path}`,
                    data: { malformed: 'data', invalid: true },
                    headers: { 'Content-Type': 'application/json' },
                    timeout: 10000,
                    validateStatus: () => true
                });

                if (response.status >= 400) {
                    const responseText = response.data?.toString() || '';

                    // Check for verbose error messages
                    if (this.hasVerboseErrors(responseText)) {
                        findings.push({
                            id: uuidv4(),
                            severity: 'low',
                            category: 'Security Logging and Monitoring Failures',
                            title: 'Verbose Error Messages',
                            description: `Endpoint ${endpoint.path} returns verbose error messages that may aid attackers`,
                            endpoint: endpoint.path,
                            method: endpoint.method,
                            recommendation: 'Implement generic error messages for users and detailed logging for administrators',
                            cweId: 'CWE-209',
                            evidence: `Error response contains detailed information`,
                            confidence: 0.6,
                            timestamp: new Date()
                        });
                    }
                }

                await this.delay(100);

            } catch (error) {
                // Expected for malformed requests
            }
        }

        return findings;
    }

    private hasVerboseErrors(responseText: string): boolean {
        const verbosePatterns = [
            /stack trace/i,
            /at line \d+/i,
            /file not found.*\/.*\//i,
            /database error/i,
            /sql.*error/i,
            /exception.*at/i,
            /internal server error.*details/i
        ];

        return verbosePatterns.some(pattern => pattern.test(responseText));
    }

    private buildHeaders(authConfig?: AuthConfiguration): Record<string, string> {
        const headers: Record<string, string> = {
            'User-Agent': 'Servitor Security Scanner 1.0'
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

    private delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    generateComplianceReport(findings: SecurityFinding[]): ComplianceStatus {
        const owaspFindings = findings.filter(f =>
            f.category.includes('Access Control') ||
            f.category.includes('Cryptographic') ||
            f.category.includes('Injection') ||
            f.category.includes('Authentication') ||
            f.category.includes('SSRF') ||
            f.category.includes('Logging')
        );

        const failedChecks = [...new Set(owaspFindings.map(f => f.category))];
        const totalChecks = this.owaspTop10Checks.length;
        const passedChecks = totalChecks - failedChecks.length;
        const score = Math.round((passedChecks / totalChecks) * 100);

        const headerFindings = findings.filter(f => f.category.includes('Security Headers'));
        const missingHeaders = headerFindings.filter(f => f.title.includes('Missing')).map(f => f.title);
        const insecureHeaders = headerFindings.filter(f => f.title.includes('Insecure')).map(f => f.title);
        const headerScore = Math.max(0, 100 - (missingHeaders.length * 15) - (insecureHeaders.length * 10));

        return {
            owasp: {
                score,
                compliant: score >= 80,
                failedChecks
            },
            headers: {
                score: headerScore,
                missing: missingHeaders,
                insecure: insecureHeaders
            }
        };
    }
}