import { SecurityScannerService } from '../../services/SecurityScannerService';
import { ScanConfiguration } from '../../types/security';

// Mock all the scanner dependencies
jest.mock('../../scanners/SqlInjectionScanner');
jest.mock('../../scanners/XssScanner');
jest.mock('../../scanners/SecurityHeaderScanner');
jest.mock('../../scanners/OwaspComplianceChecker');
jest.mock('../../services/EndpointDiscoveryService');

describe('SecurityScannerService', () => {
    let service: SecurityScannerService;

    beforeEach(() => {
        service = new SecurityScannerService();
        jest.clearAllMocks();
    });

    describe('runScan', () => {
        it('should run a complete security scan', async () => {
            const config: ScanConfiguration = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production',
                baseUrl: 'https://api.example.com',
                endpoints: [
                    {
                        path: '/api/users',
                        method: 'GET',
                        parameters: []
                    }
                ],
                scanDepth: 'basic',
                timeout: 30000
            };

            const result = await service.runScan(config);

            expect(result).toBeDefined();
            expect(result.findings).toBeDefined();
            expect(result.overallScore).toBeGreaterThanOrEqual(0);
            expect(result.overallScore).toBeLessThanOrEqual(100);
            expect(result.endpointsScanned).toBe(1);
            expect(result.summary).toBeDefined();
        });

        it('should discover endpoints when none provided', async () => {
            const config: ScanConfiguration = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production',
                baseUrl: 'https://api.example.com',
                scanDepth: 'basic',
                timeout: 30000
            };

            const result = await service.runScan(config);

            expect(result).toBeDefined();
            expect(result.endpointsScanned).toBeGreaterThanOrEqual(0);
        });

        it('should throw error when no endpoints found', async () => {
            const config: ScanConfiguration = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production',
                baseUrl: 'https://api.example.com',
                endpoints: [],
                scanDepth: 'basic',
                timeout: 30000
            };

            // Mock endpoint discovery to return empty array
            const mockEndpointDiscovery = require('../../services/EndpointDiscoveryService').EndpointDiscoveryService;
            mockEndpointDiscovery.prototype.discoverEndpoints = jest.fn().mockResolvedValue([]);

            await expect(service.runScan(config)).rejects.toThrow('No endpoints found to scan');
        });
    });

    describe('calculateOverallScore', () => {
        it('should return 100 for no findings', () => {
            const result = service['calculateOverallScore']([]);
            expect(result).toBe(100);
        });

        it('should calculate score based on severity and confidence', () => {
            const findings = [
                {
                    id: '1',
                    severity: 'critical' as const,
                    category: 'Test',
                    title: 'Test Finding',
                    description: 'Test',
                    endpoint: '/test',
                    method: 'GET',
                    recommendation: 'Fix it',
                    confidence: 1.0,
                    timestamp: new Date()
                },
                {
                    id: '2',
                    severity: 'low' as const,
                    category: 'Test',
                    title: 'Test Finding 2',
                    description: 'Test',
                    endpoint: '/test',
                    method: 'GET',
                    recommendation: 'Fix it',
                    confidence: 0.5,
                    timestamp: new Date()
                }
            ];

            const result = service['calculateOverallScore'](findings);
            expect(result).toBeLessThan(100);
            expect(result).toBeGreaterThan(0);
        });
    });

    describe('filterFindingsBySeverity', () => {
        it('should filter findings by severity', () => {
            const findings = [
                {
                    id: '1',
                    severity: 'critical' as const,
                    category: 'Test',
                    title: 'Critical Finding',
                    description: 'Test',
                    endpoint: '/test',
                    method: 'GET',
                    recommendation: 'Fix it',
                    confidence: 1.0,
                    timestamp: new Date()
                },
                {
                    id: '2',
                    severity: 'low' as const,
                    category: 'Test',
                    title: 'Low Finding',
                    description: 'Test',
                    endpoint: '/test',
                    method: 'GET',
                    recommendation: 'Fix it',
                    confidence: 1.0,
                    timestamp: new Date()
                }
            ];

            const criticalFindings = service.filterFindingsBySeverity(findings, 'critical');
            expect(criticalFindings).toHaveLength(1);
            expect(criticalFindings[0].severity).toBe('critical');

            const lowFindings = service.filterFindingsBySeverity(findings, 'low');
            expect(lowFindings).toHaveLength(1);
            expect(lowFindings[0].severity).toBe('low');
        });
    });

    describe('filterFindingsByCategory', () => {
        it('should filter findings by category', () => {
            const findings = [
                {
                    id: '1',
                    severity: 'high' as const,
                    category: 'SQL Injection',
                    title: 'SQL Finding',
                    description: 'Test',
                    endpoint: '/test',
                    method: 'GET',
                    recommendation: 'Fix it',
                    confidence: 1.0,
                    timestamp: new Date()
                },
                {
                    id: '2',
                    severity: 'medium' as const,
                    category: 'XSS',
                    title: 'XSS Finding',
                    description: 'Test',
                    endpoint: '/test',
                    method: 'GET',
                    recommendation: 'Fix it',
                    confidence: 1.0,
                    timestamp: new Date()
                }
            ];

            const sqlFindings = service.filterFindingsByCategory(findings, 'SQL');
            expect(sqlFindings).toHaveLength(1);
            expect(sqlFindings[0].category).toBe('SQL Injection');

            const xssFindings = service.filterFindingsByCategory(findings, 'XSS');
            expect(xssFindings).toHaveLength(1);
            expect(xssFindings[0].category).toBe('XSS');
        });
    });

    describe('createScan', () => {
        it('should create a new scan record', async () => {
            const config: ScanConfiguration = {
                projectId: '123e4567-e89b-12d3-a456-426614174000',
                environment: 'production',
                baseUrl: 'https://api.example.com',
                scanDepth: 'basic',
                timeout: 30000
            };

            const scan = await service.createScan(config);

            expect(scan.id).toBeDefined();
            expect(scan.projectId).toBe(config.projectId);
            expect(scan.environment).toBe(config.environment);
            expect(scan.status).toBe('pending');
            expect(scan.scanType).toBe('automated');
            expect(scan.findings).toEqual([]);
            expect(scan.overallScore).toBe(0);
            expect(scan.createdAt).toBeInstanceOf(Date);
        });
    });
});