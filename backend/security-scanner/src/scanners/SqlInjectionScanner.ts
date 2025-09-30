import axios, { AxiosResponse } from 'axios';
import { SecurityFinding, Endpoint, AuthConfiguration } from '../types/security';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';

export class SqlInjectionScanner {
    private readonly payloads = [
        // Basic SQL injection payloads
        "' OR '1'='1",
        "' OR 1=1 --",
        "'; DROP TABLE users; --",
        "' UNION SELECT * FROM users --",
        "1' AND 1=1 --",
        "1' AND 1=2 --",
        "admin'--",
        "admin' #",
        "admin'/*",
        "' or 1=1#",
        "' or 1=1--",
        "' or 1=1/*",
        "') or '1'='1--",
        "') or ('1'='1--",

        // Time-based blind SQL injection
        "'; WAITFOR DELAY '00:00:05' --",
        "' OR SLEEP(5) --",
        "1'; SELECT pg_sleep(5); --",

        // Union-based payloads
        "' UNION SELECT null, version(), null --",
        "' UNION SELECT 1,2,3,4,5 --",

        // Boolean-based blind
        "' AND (SELECT COUNT(*) FROM users) > 0 --",
        "' AND (SELECT SUBSTRING(@@version,1,1)) = '5' --"
    ];

    private readonly errorPatterns = [
        // MySQL errors
        /mysql_fetch_array/i,
        /mysql_num_rows/i,
        /mysql_query/i,
        /you have an error in your sql syntax/i,
        /warning.*mysql_/i,

        // PostgreSQL errors
        /postgresql query failed/i,
        /pg_query/i,
        /pg_exec/i,
        /warning.*pg_/i,

        // SQL Server errors
        /microsoft ole db provider/i,
        /odbc sql server driver/i,
        /sql server/i,
        /unclosed quotation mark after the character string/i,

        // Oracle errors
        /ora-01756/i,
        /ora-00933/i,
        /oracle error/i,

        // SQLite errors
        /sqlite_exec/i,
        /sqlite error/i,
        /sql error or missing database/i,

        // Generic SQL errors
        /sql syntax.*error/i,
        /syntax error.*unexpected/i,
        /quoted string not properly terminated/i,
        /invalid query/i
    ];

    async scan(baseUrl: string, endpoints: Endpoint[], authConfig?: AuthConfiguration): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];

        logger.info(`Starting SQL injection scan for ${endpoints.length} endpoints`);

        for (const endpoint of endpoints) {
            try {
                const endpointFindings = await this.scanEndpoint(baseUrl, endpoint, authConfig);
                findings.push(...endpointFindings);
            } catch (error) {
                logger.error(`Error scanning endpoint ${endpoint.path}:`, error);
            }
        }

        logger.info(`SQL injection scan completed. Found ${findings.length} potential vulnerabilities`);
        return findings;
    }

    private async scanEndpoint(
        baseUrl: string,
        endpoint: Endpoint,
        authConfig?: AuthConfiguration
    ): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];
        const headers = this.buildHeaders(authConfig, endpoint.headers);

        // Test query parameters for GET requests
        if (endpoint.method === 'GET' && endpoint.parameters) {
            const queryFindings = await this.testQueryParameters(baseUrl, endpoint, headers);
            findings.push(...queryFindings);
        }

        // Test body parameters for POST/PUT requests
        if (['POST', 'PUT', 'PATCH'].includes(endpoint.method) && endpoint.parameters) {
            const bodyFindings = await this.testBodyParameters(baseUrl, endpoint, headers);
            findings.push(...bodyFindings);
        }

        // Test path parameters
        const pathFindings = await this.testPathParameters(baseUrl, endpoint, headers);
        findings.push(...pathFindings);

        return findings;
    }

    private async testQueryParameters(
        baseUrl: string,
        endpoint: Endpoint,
        headers: Record<string, string>
    ): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];
        const queryParams = endpoint.parameters?.filter(p => p.type === 'query') || [];

        for (const param of queryParams) {
            for (const payload of this.payloads) {
                try {
                    const url = `${baseUrl}${endpoint.path}?${param.name}=${encodeURIComponent(payload)}`;
                    const response = await axios.get(url, {
                        headers,
                        timeout: 10000,
                        validateStatus: () => true // Don't throw on error status codes
                    });

                    const finding = this.analyzeResponse(response, endpoint, payload, param.name, 'query');
                    if (finding) {
                        findings.push(finding);
                    }

                    // Add delay to avoid overwhelming the target
                    await this.delay(100);

                } catch (error) {
                    // Network errors might indicate successful injection
                    if (this.isTimeoutError(error)) {
                        findings.push(this.createTimeBasedFinding(endpoint, payload, param.name, 'query'));
                    }
                }
            }
        }

        return findings;
    }

    private async testBodyParameters(
        baseUrl: string,
        endpoint: Endpoint,
        headers: Record<string, string>
    ): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];
        const bodyParams = endpoint.parameters?.filter(p => p.type === 'body') || [];

        for (const param of bodyParams) {
            for (const payload of this.payloads) {
                try {
                    const body = { [param.name]: payload };
                    const url = `${baseUrl}${endpoint.path}`;

                    const response = await axios({
                        method: endpoint.method.toLowerCase() as any,
                        url,
                        data: body,
                        headers: { ...headers, 'Content-Type': 'application/json' },
                        timeout: 10000,
                        validateStatus: () => true
                    });

                    const finding = this.analyzeResponse(response, endpoint, payload, param.name, 'body');
                    if (finding) {
                        findings.push(finding);
                    }

                    await this.delay(100);

                } catch (error) {
                    if (this.isTimeoutError(error)) {
                        findings.push(this.createTimeBasedFinding(endpoint, payload, param.name, 'body'));
                    }
                }
            }
        }

        return findings;
    }

    private async testPathParameters(
        baseUrl: string,
        endpoint: Endpoint,
        headers: Record<string, string>
    ): Promise<SecurityFinding[]> {
        const findings: SecurityFinding[] = [];

        // Test common path parameter patterns
        const pathPatterns = [
            endpoint.path.replace(/\/\d+/, '/PAYLOAD'),
            endpoint.path.replace(/\/[^\/]+$/, '/PAYLOAD'),
            endpoint.path + '/PAYLOAD'
        ];

        for (const pattern of pathPatterns) {
            for (const payload of this.payloads.slice(0, 5)) { // Use fewer payloads for path testing
                try {
                    const url = `${baseUrl}${pattern.replace('PAYLOAD', encodeURIComponent(payload))}`;
                    const response = await axios.get(url, {
                        headers,
                        timeout: 10000,
                        validateStatus: () => true
                    });

                    const finding = this.analyzeResponse(response, endpoint, payload, 'path', 'path');
                    if (finding) {
                        findings.push(finding);
                    }

                    await this.delay(100);

                } catch (error) {
                    if (this.isTimeoutError(error)) {
                        findings.push(this.createTimeBasedFinding(endpoint, payload, 'path', 'path'));
                    }
                }
            }
        }

        return findings;
    }

    private analyzeResponse(
        response: AxiosResponse,
        endpoint: Endpoint,
        payload: string,
        paramName: string,
        paramType: string
    ): SecurityFinding | null {
        const responseText = response.data?.toString() || '';

        // Check for SQL error patterns
        for (const pattern of this.errorPatterns) {
            if (pattern.test(responseText)) {
                return {
                    id: uuidv4(),
                    severity: 'high',
                    category: 'SQL Injection',
                    title: 'SQL Injection Vulnerability Detected',
                    description: `Potential SQL injection vulnerability detected in ${paramType} parameter '${paramName}' of endpoint ${endpoint.path}`,
                    endpoint: endpoint.path,
                    method: endpoint.method,
                    recommendation: 'Use parameterized queries, prepared statements, and input validation. Implement proper error handling to avoid exposing database errors.',
                    cweId: 'CWE-89',
                    evidence: `Payload: ${payload}, Response contained SQL error pattern: ${pattern.source}`,
                    confidence: 0.9,
                    timestamp: new Date()
                };
            }
        }

        // Check for unusual response patterns that might indicate injection
        if (this.detectUnusualResponse(response, payload)) {
            return {
                id: uuidv4(),
                severity: 'medium',
                category: 'SQL Injection',
                title: 'Possible SQL Injection Vulnerability',
                description: `Unusual response pattern detected when testing ${paramType} parameter '${paramName}' of endpoint ${endpoint.path}`,
                endpoint: endpoint.path,
                method: endpoint.method,
                recommendation: 'Investigate the unusual response pattern and implement proper input validation and parameterized queries.',
                cweId: 'CWE-89',
                evidence: `Payload: ${payload}, Response status: ${response.status}, Response length: ${responseText.length}`,
                confidence: 0.6,
                timestamp: new Date()
            };
        }

        return null;
    }

    private detectUnusualResponse(response: AxiosResponse, payload: string): boolean {
        // Check for responses that might indicate successful injection
        const responseText = response.data?.toString() || '';

        // Boolean-based detection
        if (payload.includes("1=1") && response.status === 200 && responseText.length > 1000) {
            return true;
        }

        if (payload.includes("1=2") && (response.status >= 400 || responseText.length < 100)) {
            return true;
        }

        // Union-based detection
        if (payload.includes("UNION") && responseText.includes("version")) {
            return true;
        }

        return false;
    }

    private createTimeBasedFinding(
        endpoint: Endpoint,
        payload: string,
        paramName: string,
        paramType: string
    ): SecurityFinding {
        return {
            id: uuidv4(),
            severity: 'high',
            category: 'SQL Injection',
            title: 'Time-based SQL Injection Vulnerability',
            description: `Time-based SQL injection vulnerability detected in ${paramType} parameter '${paramName}' of endpoint ${endpoint.path}`,
            endpoint: endpoint.path,
            method: endpoint.method,
            recommendation: 'Use parameterized queries and implement proper input validation. The application appears to be vulnerable to time-based blind SQL injection.',
            cweId: 'CWE-89',
            evidence: `Payload: ${payload}, Request timed out indicating possible time-based injection`,
            confidence: 0.8,
            timestamp: new Date()
        };
    }

    private buildHeaders(authConfig?: AuthConfiguration, endpointHeaders?: Record<string, string>): Record<string, string> {
        const headers: Record<string, string> = {
            'User-Agent': 'Servitor Security Scanner 1.0',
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

    private isTimeoutError(error: any): boolean {
        return error.code === 'ECONNABORTED' || error.message?.includes('timeout');
    }

    private delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}