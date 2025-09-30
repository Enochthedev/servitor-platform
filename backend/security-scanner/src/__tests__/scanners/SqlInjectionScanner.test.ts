import { SqlInjectionScanner } from '../../scanners/SqlInjectionScanner';
import { Endpoint } from '../../types/security';
import axios from 'axios';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('SqlInjectionScanner', () => {
    let scanner: SqlInjectionScanner;

    beforeEach(() => {
        scanner = new SqlInjectionScanner();
        jest.clearAllMocks();
    });

    describe('scan', () => {
        it('should detect SQL injection vulnerabilities', async () => {
            const endpoints: Endpoint[] = [
                {
                    path: '/api/users',
                    method: 'GET',
                    parameters: [
                        { name: 'id', type: 'query', required: false }
                    ]
                }
            ];

            // Mock response with SQL error
            mockedAxios.get.mockResolvedValue({
                status: 500,
                data: 'You have an error in your SQL syntax',
                headers: {}
            });

            const findings = await scanner.scan('http://example.com', endpoints);

            expect(findings).toHaveLength(1);
            expect(findings[0].severity).toBe('high');
            expect(findings[0].category).toBe('SQL Injection');
            expect(findings[0].cweId).toBe('CWE-89');
        });

        it('should not report false positives for normal responses', async () => {
            const endpoints: Endpoint[] = [
                {
                    path: '/api/users',
                    method: 'GET',
                    parameters: [
                        { name: 'id', type: 'query', required: false }
                    ]
                }
            ];

            // Mock normal response
            mockedAxios.get.mockResolvedValue({
                status: 200,
                data: '{"users": []}',
                headers: {}
            });

            const findings = await scanner.scan('http://example.com', endpoints);

            expect(findings).toHaveLength(0);
        });

        it('should handle network errors gracefully', async () => {
            const endpoints: Endpoint[] = [
                {
                    path: '/api/users',
                    method: 'GET',
                    parameters: [
                        { name: 'id', type: 'query', required: false }
                    ]
                }
            ];

            // Mock network error
            mockedAxios.get.mockRejectedValue(new Error('Network error'));

            const findings = await scanner.scan('http://example.com', endpoints);

            expect(findings).toHaveLength(0);
        });

        it('should detect time-based SQL injection', async () => {
            const endpoints: Endpoint[] = [
                {
                    path: '/api/users',
                    method: 'GET',
                    parameters: [
                        { name: 'id', type: 'query', required: false }
                    ]
                }
            ];

            // Mock timeout error
            const timeoutError = new Error('timeout');
            (timeoutError as any).code = 'ECONNABORTED';
            mockedAxios.get.mockRejectedValue(timeoutError);

            const findings = await scanner.scan('http://example.com', endpoints);

            expect(findings.length).toBeGreaterThan(0);
            expect(findings[0].title).toContain('Time-based');
        });

        it('should test POST endpoints with body parameters', async () => {
            const endpoints: Endpoint[] = [
                {
                    path: '/api/users',
                    method: 'POST',
                    parameters: [
                        { name: 'username', type: 'body', required: true }
                    ]
                }
            ];

            // Mock response with SQL error
            mockedAxios.mockResolvedValue({
                status: 500,
                data: 'PostgreSQL query failed',
                headers: {}
            });

            const findings = await scanner.scan('http://example.com', endpoints);

            expect(findings).toHaveLength(1);
            expect(findings[0].severity).toBe('high');
        });
    });
});