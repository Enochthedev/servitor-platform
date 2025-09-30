import { SecurityReportService } from '../../services/SecurityReportService';
import { SecurityScan, SecurityFinding } from '../../types/security';

describe('SecurityReportService', () => {
    let service: SecurityReportService;

    beforeEach(() => {
        service = new SecurityReportService();
    });

    const mockScan: SecurityScan = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        projectId: '123e4567-e89b-12d3-a456-426614174001',
        environment: 'production',
        scanType: 'automated',
        status: 'completed',
        findings: [
            {
                id: 'finding-1',
                severity: 'critical',
                category: 'SQL Injection',
                title: 'SQL Injection in user endpoint',
                description: 'User input not sanitized',
                endpoint: '/api/users',
                method: 'GET',
                recommendation: 'Use parameterized queries',
                cweId: 'CWE-89',
                evidence: 'SQL error in response',
                confidence: 0.9,
                timestamp: new Date()
            },
            {
                id: 'finding-2',
                severity: 'high',
                category: 'Cross-Site Scripting (XSS)',
                title: 'XSS in search endpoint',
                description: 'User input reflected without encoding',
                endpoint: '/search',
                method: 'GET',
                recommendation: 'Implement output encoding',
                cweId: 'CWE-79',
                confidence: 0.8,
                timestamp: new Date()
            },
            {
                id: 'finding-3',
                severity: 'medium',
                category: 'Security Headers',
                title: 'Missing CSP header',
                description: 'Content Security Policy not implemented',
                endpoint: '/api/health',
                method: 'GET',
                recommendation: 'Implement CSP header',
                confidence: 1.0,
                timestamp: new Date()
            }
        ],
        overallScore: 65,
        createdAt: new Date(),
        completedAt: new Date()
    };

    describe('generateReport', () => {
        it('should generate a complete security report', async () => {
            const report = await service.generateReport(mockScan);

            expect(report).toBeDefined();
            expect(report.id).toBeDefined();
            expect(report.scanId).toBe(mockScan.id);
            expect(report.projectId).toBe(mockScan.projectId);
            expect(report.environment).toBe(mockScan.environment);
            expect(report.generatedAt).toBeInstanceOf(Date);

            // Check all sections are present
            expect(report.executiveSummary).toBeDefined();
            expect(report.detailedFindings).toBeDefined();
            expect(report.complianceReport).toBeDefined();
            expect(report.recommendations).toBeDefined();
            expect(report.riskAssessment).toBeDefined();
            expect(report.appendices).toBeDefined();
        });

        it('should generate correct executive summary', async () => {
            const report = await service.generateReport(mockScan);
            const summary = report.executiveSummary;

            expect(summary.overallScore).toBe(65);
            expect(summary.totalFindings).toBe(3);
            expect(summary.criticalIssues).toBe(1);
            expect(summary.highPriorityIssues).toBe(1);
            expect(summary.riskLevel).toBe('Critical'); // Due to critical finding
            expect(summary.keyFindings).toContain('SQL Injection: SQL Injection in user endpoint');
            expect(summary.businessImpact).toContain('Critical security vulnerabilities');
        });

        it('should categorize findings correctly', async () => {
            const report = await service.generateReport(mockScan);
            const detailedFindings = report.detailedFindings;

            expect(detailedFindings.findingsByCategory).toHaveLength(3);
            expect(detailedFindings.findingsBySeverity).toHaveLength(4); // critical, high, medium, low
            expect(detailedFindings.findingsByEndpoint).toHaveLength(2); // /api/users and /search, /api/health

            const sqlCategory = detailedFindings.findingsByCategory.find(c => c.category === 'SQL Injection');
            expect(sqlCategory).toBeDefined();
            expect(sqlCategory!.count).toBe(1);
            expect(sqlCategory!.findings).toHaveLength(1);
        });

        it('should generate compliance report', async () => {
            const report = await service.generateReport(mockScan);
            const compliance = report.complianceReport;

            expect(compliance.owaspTop10).toBeDefined();
            expect(compliance.securityHeaders).toBeDefined();
            expect(compliance.dataProtection).toBeDefined();
            expect(compliance.overallCompliance).toBeGreaterThanOrEqual(0);
            expect(compliance.overallCompliance).toBeLessThanOrEqual(100);
        });

        it('should prioritize recommendations correctly', async () => {
            const report = await service.generateReport(mockScan);
            const recommendations = report.recommendations;

            expect(recommendations.immediate).toBeDefined();
            expect(recommendations.shortTerm).toBeDefined();
            expect(recommendations.longTerm).toBeDefined();
            expect(recommendations.resourceRequirements).toBeDefined();

            // Critical findings should generate immediate recommendations
            const immediateRec = recommendations.immediate.find(r => r.title.includes('SQL Injection'));
            expect(immediateRec).toBeDefined();
            expect(immediateRec!.priority).toBe('Critical');
        });

        it('should assess risk correctly', async () => {
            const report = await service.generateReport(mockScan);
            const riskAssessment = report.riskAssessment;

            expect(riskAssessment.overallRisk).toBe('Critical'); // Due to critical finding
            expect(riskAssessment.riskFactors).toBeDefined();
            expect(riskAssessment.businessImpact).toBeDefined();
            expect(riskAssessment.likelihood).toBeDefined();
            expect(riskAssessment.riskMatrix).toBeDefined();

            // Should have risk factors for categories with high/critical findings
            const sqlRiskFactor = riskAssessment.riskFactors.find(f => f.factor === 'SQL Injection');
            expect(sqlRiskFactor).toBeDefined();
        });
    });

    describe('calculateSecurityScore', () => {
        it('should return 100 for no findings', () => {
            const score = service.calculateSecurityScore([]);
            expect(score).toBe(100);
        });

        it('should calculate score based on severity and confidence', () => {
            const findings: SecurityFinding[] = [
                {
                    id: '1',
                    severity: 'critical',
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
                    severity: 'low',
                    category: 'Test',
                    title: 'Low Finding',
                    description: 'Test',
                    endpoint: '/test',
                    method: 'GET',
                    recommendation: 'Fix it',
                    confidence: 0.5,
                    timestamp: new Date()
                }
            ];

            const score = service.calculateSecurityScore(findings);
            expect(score).toBeLessThan(100);
            expect(score).toBeGreaterThan(0);
            // Critical finding with confidence 1.0 should deduct 25 points
            // Low finding with confidence 0.5 should deduct 1.5 points
            // Expected score: 100 - 25 - 1.5 = 73.5, rounded to 74
            expect(score).toBe(74);
        });

        it('should cap deduction at 95 points', () => {
            const findings: SecurityFinding[] = Array(10).fill(null).map((_, i) => ({
                id: `${i}`,
                severity: 'critical' as const,
                category: 'Test',
                title: 'Critical Finding',
                description: 'Test',
                endpoint: '/test',
                method: 'GET',
                recommendation: 'Fix it',
                confidence: 1.0,
                timestamp: new Date()
            }));

            const score = service.calculateSecurityScore(findings);
            expect(score).toBe(5); // 100 - 95 (max deduction)
        });
    });

    describe('exportReportAsJson', () => {
        it('should export report as JSON string', async () => {
            const report = await service.generateReport(mockScan);
            const jsonString = await service.exportReportAsJson(report);

            expect(typeof jsonString).toBe('string');
            const parsed = JSON.parse(jsonString);
            expect(parsed.id).toBe(report.id);
            expect(parsed.scanId).toBe(report.scanId);
        });
    });

    describe('exportReportSummary', () => {
        it('should export report summary with key metrics', async () => {
            const report = await service.generateReport(mockScan);
            const summary = await service.exportReportSummary(report);

            expect(summary).toBeDefined();
            expect(summary.id).toBe(report.id);
            expect(summary.scanId).toBe(report.scanId);
            expect(summary.overallScore).toBe(report.executiveSummary.overallScore);
            expect(summary.riskLevel).toBe(report.executiveSummary.riskLevel);
            expect(summary.totalFindings).toBe(report.executiveSummary.totalFindings);
            expect(summary.criticalIssues).toBe(report.executiveSummary.criticalIssues);
            expect(summary.topRecommendations).toBeDefined();
            expect(Array.isArray(summary.topRecommendations)).toBe(true);
        });
    });

    describe('edge cases', () => {
        it('should handle scan with no findings', async () => {
            const emptyScan: SecurityScan = {
                ...mockScan,
                findings: [],
                overallScore: 100
            };

            const report = await service.generateReport(emptyScan);

            expect(report.executiveSummary.totalFindings).toBe(0);
            expect(report.executiveSummary.criticalIssues).toBe(0);
            expect(report.executiveSummary.riskLevel).toBe('Low');
            expect(report.detailedFindings.findingsByCategory).toHaveLength(0);
            expect(report.recommendations.immediate).toHaveLength(0);
        });

        it('should handle scan with only low severity findings', async () => {
            const lowSeverityScan: SecurityScan = {
                ...mockScan,
                findings: [
                    {
                        id: 'finding-1',
                        severity: 'low',
                        category: 'Information Disclosure',
                        title: 'Minor info disclosure',
                        description: 'Low risk issue',
                        endpoint: '/api/info',
                        method: 'GET',
                        recommendation: 'Minor fix needed',
                        confidence: 0.6,
                        timestamp: new Date()
                    }
                ],
                overallScore: 95
            };

            const report = await service.generateReport(lowSeverityScan);

            expect(report.executiveSummary.riskLevel).toBe('Low');
            expect(report.executiveSummary.criticalIssues).toBe(0);
            expect(report.recommendations.immediate).toHaveLength(0);
            expect(report.riskAssessment.overallRisk).toBe('Low');
        });
    });
});