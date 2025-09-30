import { XssScanner } from '../../scanners/XssScanner';
import { Endpoint } from '../../types/security';
import axios from 'axios';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('XssScanner', () => {
    let scanner: XssScanner;

    beforeEach(() => {
        scanner = new XssScanner();
        jest.clearAllMocks();
    });

    describe('scan', () => {
        it('should detect XSS vulnerabilities in HTML responses', async () => {
            const endpoints: Endpoint[] = [
                {
                    path: '/search',
                    method: 'GET',
                    parameters: [
                        { name: 'q', type: 'query', required: false }
                    ]
                }
            ];

            // Mock response with reflected XSS
            mockedAxios.get.mockResolvedValue({
                status: 200,
                data: '<html><body>Search results for: <script>alert("XSS")</script></body></html>',
                headers: { 'content-type': 'text/html' }
            });

            const findings = await scanner.scan('http://example.com', endpoints);

            expect(findings).toHaveLength(1);
            expect(findings[0].severity).toBe('high');
            expect(findings[0].category).toBe('Cross-Site Scripting (XSS)');
            expect(findings[0].cweId).toBe('CWE-79');
        });

        it('should not report XSS for non-HTML responses', async () => {
            const endpoints: Endpoint[] = [
                {
                    path: '/api/search',
                    method: 'GET',
                    parameters: [
                        { name: 'q', type: 'query', required: false }
                    ]
                }
            ];

            // Mock JSON response
            mockedAxios.get.mockResolvedValue({
                status: 200,
                data: '{"results": []}',
                headers: { 'content-type': 'application/json' }
            });

            const findings = await scanner.scan('http://example.com', endpoints);

            expect(findings).toHaveLength(0);
        });

        it('should detect encoded XSS payloads', async () => {
            const endpoints: Endpoint[] = [
                {
                    path: '/search',
                    method: 'GET',
                    parameters: [
                        { name: 'q', type: 'query', required: false }
                    ]
                }
            ];

            // Mock response with HTML-encoded XSS
            mockedAxios.get.mockResolvedValue({
                status: 200,
                data: '<html><body>Search: &lt;script&gt;alert("XSS")&lt;/script&gt;</body></html>',
                headers: { 'content-type': 'text/html' }
            });

            const findings = await scanner.scan('http://example.com', endpoints);

            expect(findings).toHaveLength(1);
            expect(findings[0].category).toBe('Cross-Site Scripting (XSS)');
        });

        it('should test POST endpoints with form data', async () => {
            const endpoints: Endpoint[] = [
                {
                    path: '/comment',
                    method: 'POST',
                    parameters: [
                        { name: 'message', type: 'body', required: true }
                    ]
                }
            ];

            // Mock response with reflected content
            mockedAxios.mockResolvedValue({
                status: 200,
                data: '<html><body><img src=x onerror=alert("XSS")></body></html>',
                headers: { 'content-type': 'text/html' }
            });

            const findings = await scanner.scan('http://example.com', endpoints);

            expect(findings).toHaveLength(1);
            expect(findings[0].severity).toBe('high');
        });

        it('should handle authentication configuration', async () => {
            const endpoints: Endpoint[] = [
                {
                    path: '/protected/search',
                    method: 'GET',
                    parameters: [
                        { name: 'q', type: 'query', required: false }
                    ]
                }
            ];

            const authConfig = {
                type: 'bearer' as const,
                token: 'test-token'
            };

            mockedAxios.get.mockResolvedValue({
                status: 200,
                data: '<html><body>No XSS here</body></html>',
                headers: { 'content-type': 'text/html' }
            });

            await scanner.scan('http://example.com', endpoints, authConfig);

            expect(mockedAxios.get).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({
                    headers: expect.objectContaining({
                        'Authorization': 'Bearer test-token'
                    })
                })
            );
        });
    });
});