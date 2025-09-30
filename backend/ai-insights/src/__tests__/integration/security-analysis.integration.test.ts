import { SecurityAnalysisService, SecurityAnalysisRequest } from '../../services/SecurityAnalysisService';
import { SecurityFinding, AIServiceConfig } from '../../types/analysis';

// Mock the logger to avoid dependency issues
jest.mock('../../utils/logger', () => ({
    logger: {
        info: jest.fn(),
        error: jest.fn(),
        warn: jest.fn(),
        debug: jest.fn()
    }
}));

// Mock OpenAI service to avoid external dependencies
jest.mock('../../services/OpenAIService', () => {
    return {
        OpenAIService: jest.fn().mockImplementation(() => ({
            generateStructuredAnalysis: jest.fn().mockResolvedValue({
                success: true,
                data: {
                    threatPrioritization: [
                        {
                            findingId: 'test-finding-1',
                            priority: 1,
                            reasoning: 'Critical SQL injection vulnerability',
                            businessImpact: 'Potential data breach',
                            exploitability: 'high',
                            urgency: 'immediate',
                            riskScore: 95
                        }
                    ],
                    recommendations: [
                        {
                            id: 'rec-1',
                            title: 'Fix SQL injection',
                            description: 'Implement parameterized queries',
                            category: 'security',
                            priority: 'critical',
                            impact: {
                                description: 'Prevents SQL injection attacks',
                                estimatedImprovement: '90% risk reduction',
                                metrics: ['security_score']
                            },
                            implementation: {
                                difficulty: 3,
                                estimatedTimeHours: 16,
                                steps: ['Review code', 'Implement fix', 'Test']
                            },
                            tags: ['sql-injection', 'security']
                        }
                    ],
                    trends: [
                        {
                            metric: 'critical_vulnerabilities',
                            trend: 'degrading',
                            direction: 'up',
                            confidence: 0.9,
                            timeframe: 'last scan',
                            description: 'Critical vulnerabilities increased',
                            significance: 'high'
                        }
                    ],
                    anomalies: [],
                    summary: 'Critical security vulnerabilities detected requiring immediate attention',
                    securityScore: 45,
                    riskLevel: 'critical',
                    confidence: 0.9
                },
                metadata: {
                    tokensUsed: 1000,
                    processingTimeMs: 2000,
                    modelUsed: 'gpt-4',
                    retryCount: 0
                }
            }))
    }))
  };
});

describe('SecurityAnalysisService Integration', () => {
    let securityAnalysisService: SecurityAnalysisService;

    const mockConfig: AIServiceConfig = {
        provider: 'openai',
        model: 'gpt-4',
        maxTokens: 2000,
        temperature: 0.3,
        timeout: 30000,
        retryAttempts: 3
    };

    const mockSecurityFindings: SecurityFinding[] = [
        {
            id: 'test-finding-1',
            severity: 'critical',
            category: 'SQL Injection',
            title: 'SQL Injection in user endpoint',
            description: 'Potential SQL injection vulnerability in user authentication',
            endpoint: '/api/users/login',
            method: 'POST',
            recommendation: 'Use parameterized queries and input validation',
            evidence: 'Error messages reveal database structure',
            cweId: 'CWE-89',
            owaspCategory: 'A03:2021 – Injection',
            detectedAt: new Date()
        },
        {
            id: 'test-finding-2',
            severity: 'high',
            category: 'Cross-Site Scripting',
            title: 'XSS in search functionality',
            description: 'Reflected XSS vulnerability in search parameter',
            endpoint: '/api/search',
            method: 'GET',
            recommendation: 'Sanitize and encode user input',
            evidence: 'Script execution detected in response',
            cweId: 'CWE-79',
            owaspCategory: 'A03:2021 – Injection',
            detectedAt: new Date()
        }
    ];

    beforeEach(() => {
        securityAnalysisService = new SecurityAnalysisService(mockConfig);
    });

    describe('analyzeSecurityFindings', () => {
        it('should successfully analyze security findings and return comprehensive results', async () => {
            const request: SecurityAnalysisRequest = {
                projectId: 'test-project-123',
                findings: mockSecurityFindings,
                businessContext: {
                    industry: 'fintech',
                    dataTypes: ['PII', 'financial'],
                    userBase: 50000
                },
                complianceRequirements: ['PCI-DSS', 'SOX']
            };

            const result = await securityAnalysisService.analyzeSecurityFindings(request);

            // Verify the analysis structure
            expect(result).toBeDefined();
            expect(result.projectId).toBe('test-project-123');
            expect(result.dataType).toBe('security');
            expect(result.analysisId).toMatch(/^sec_analysis_/);
            expect(result.generatedAt).toBeInstanceOf(Date);

            // Verify insights structure
            expect(result.insights).toBeDefined();
            expect(result.insights.summary).toBeDefined();
            expect(typeof result.insights.summary).toBe('string');
            expect(result.insights.summary.length).toBeGreaterThan(0);

            // Verify recommendations
            expect(result.insights.recommendations).toBeDefined();
            expect(Array.isArray(result.insights.recommendations)).toBe(true);
            expect(result.insights.recommendations.length).toBeGreaterThan(0);

            const recommendation = result.insights.recommendations[0];
            expect(recommendation).toHaveProperty('id');
            expect(recommendation).toHaveProperty('title');
            expect(recommendation).toHaveProperty('description');
            expect(recommendation).toHaveProperty('category');
            expect(recommendation).toHaveProperty('priority');
            expect(recommendation).toHaveProperty('impact');
            expect(recommendation).toHaveProperty('implementation');
            expect(recommendation).toHaveProperty('tags');

            // Verify trends
            expect(result.insights.trends).toBeDefined();
            expect(Array.isArray(result.insights.trends)).toBe(true);

            // Verify anomalies
            expect(result.insights.anomalies).toBeDefined();
            expect(Array.isArray(result.insights.anomalies)).toBe(true);

            // Verify confidence and metadata
            expect(result.confidence).toBeDefined();
            expect(typeof result.confidence).toBe('number');
            expect(result.confidence).toBeGreaterThan(0);
            expect(result.confidence).toBeLessThanOrEqual(1);

            expect(result.metadata).toBeDefined();
            expect(result.metadata.modelUsed).toBeDefined();
            expect(result.metadata.tokensUsed).toBeDefined();
            expect(result.metadata.processingTimeMs).toBeDefined();
        });

        it('should handle empty findings gracefully', async () => {
            const request: SecurityAnalysisRequest = {
                projectId: 'test-project-empty',
                findings: []
            };

            const result = await securityAnalysisService.analyzeSecurityFindings(request);

            expect(result).toBeDefined();
            expect(result.projectId).toBe('test-project-empty');
            expect(result.insights.recommendations).toHaveLength(0);
            expect(result.insights.anomalies).toHaveLength(0);
        });

        it('should include business context in analysis when provided', async () => {
            const request: SecurityAnalysisRequest = {
                projectId: 'test-project-context',
                findings: mockSecurityFindings,
                businessContext: {
                    industry: 'healthcare',
                    dataTypes: ['PHI', 'medical'],
                    userBase: 100000
                },
                complianceRequirements: ['HIPAA', 'SOC2']
            };

            const result = await securityAnalysisService.analyzeSecurityFindings(request);

            expect(result).toBeDefined();
            expect(result.insights.summary).toBeDefined();
            // The summary should reflect the business context (though we can't test exact content with mocked AI)
            expect(typeof result.insights.summary).toBe('string');
        });
    });

    describe('threat prioritization', () => {
        it('should prioritize threats based on severity and business impact', async () => {
            const threats = await securityAnalysisService.prioritizeThreats(
                mockSecurityFindings,
                {
                    industry: 'fintech',
                    dataTypes: ['financial'],
                    userBase: 10000
                }
            );

            expect(threats).toBeDefined();
            expect(Array.isArray(threats)).toBe(true);
            expect(threats.length).toBeGreaterThan(0);

            const threat = threats[0];
            expect(threat).toHaveProperty('findingId');
            expect(threat).toHaveProperty('priority');
            expect(threat).toHaveProperty('reasoning');
            expect(threat).toHaveProperty('businessImpact');
            expect(threat).toHaveProperty('exploitability');
            expect(threat).toHaveProperty('urgency');
            expect(threat).toHaveProperty('riskScore');

            expect(['high', 'medium', 'low']).toContain(threat.exploitability);
            expect(['immediate', 'within_week', 'within_month']).toContain(threat.urgency);
            expect(typeof threat.riskScore).toBe('number');
            expect(threat.riskScore).toBeGreaterThan(0);
            expect(threat.riskScore).toBeLessThanOrEqual(100);
        });
    });

    describe('security recommendations', () => {
        it('should generate actionable security recommendations', async () => {
            const threatPrioritization = [
                {
                    findingId: 'test-finding-1',
                    priority: 1,
                    reasoning: 'Critical SQL injection',
                    businessImpact: 'Data breach risk',
                    exploitability: 'high' as const,
                    urgency: 'immediate' as const,
                    riskScore: 95
                }
            ];

            const recommendations = await securityAnalysisService.generateSecurityRecommendations(
                mockSecurityFindings,
                threatPrioritization,
                ['PCI-DSS']
            );

            expect(recommendations).toBeDefined();
            expect(Array.isArray(recommendations)).toBe(true);
            expect(recommendations.length).toBeGreaterThan(0);

            const recommendation = recommendations[0];
            expect(recommendation.title).toBeDefined();
            expect(recommendation.description).toBeDefined();
            expect(['security', 'compliance', 'best-practice']).toContain(recommendation.category);
            expect(['low', 'medium', 'high', 'critical']).toContain(recommendation.priority);

            expect(recommendation.impact).toBeDefined();
            expect(recommendation.impact.description).toBeDefined();
            expect(recommendation.impact.estimatedImprovement).toBeDefined();
            expect(Array.isArray(recommendation.impact.metrics)).toBe(true);

            expect(recommendation.implementation).toBeDefined();
            expect(recommendation.implementation.difficulty).toBeGreaterThanOrEqual(1);
            expect(recommendation.implementation.difficulty).toBeLessThanOrEqual(5);
            expect(recommendation.implementation.estimatedTimeHours).toBeGreaterThan(0);
            expect(Array.isArray(recommendation.implementation.steps)).toBe(true);

            expect(Array.isArray(recommendation.tags)).toBe(true);
        });
    });

    describe('anomaly detection', () => {
        it('should detect security anomalies when historical data is provided', async () => {
            const previousScanData = {
                previousScore: 85,
                previousFindings: [
                    {
                        id: 'old-finding-1',
                        severity: 'medium' as const,
                        category: 'Input Validation',
                        title: 'Input validation issue',
                        description: 'Missing input validation',
                        endpoint: '/api/data',
                        method: 'POST',
                        recommendation: 'Add validation',
                        evidence: 'No validation detected',
                        detectedAt: new Date(Date.now() - 86400000) // 1 day ago
                    }
                ],
                scanDate: new Date(Date.now() - 86400000),
                trends: []
            };

            const anomalyDetection = await securityAnalysisService.detectSecurityAnomalies(
                mockSecurityFindings,
                previousScanData
            );

            expect(anomalyDetection).toBeDefined();
            expect(anomalyDetection.anomalies).toBeDefined();
            expect(Array.isArray(anomalyDetection.anomalies)).toBe(true);
            expect(anomalyDetection.patterns).toBeDefined();
            expect(Array.isArray(anomalyDetection.patterns)).toBe(true);
            expect(anomalyDetection.riskAssessment).toBeDefined();

            const riskAssessment = anomalyDetection.riskAssessment;
            expect(['low', 'medium', 'high', 'critical']).toContain(riskAssessment.overallRisk);
            expect(Array.isArray(riskAssessment.factors)).toBe(true);
            expect(Array.isArray(riskAssessment.mitigationStrategies)).toBe(true);
            expect(typeof riskAssessment.complianceImpact).toBe('string');
        });
    });

    describe('error handling', () => {
        it('should handle analysis errors gracefully', async () => {
            // Create a service that will fail
            const failingService = new SecurityAnalysisService(mockConfig);

            // Mock the OpenAI service to throw an error
            (failingService as any).openAIService = {
                generateStructuredAnalysis: jest.fn().mockRejectedValue(new Error('API Error'))
            };

            const request: SecurityAnalysisRequest = {
                projectId: 'test-project-error',
                findings: mockSecurityFindings
            };

            await expect(failingService.analyzeSecurityFindings(request))
                .rejects
                .toThrow('Security analysis failed: API Error');
        });
    });

    describe('performance', () => {
        it('should complete analysis within reasonable time', async () => {
            const startTime = Date.now();

            const request: SecurityAnalysisRequest = {
                projectId: 'test-project-performance',
                findings: mockSecurityFindings
            };

            const result = await securityAnalysisService.analyzeSecurityFindings(request);

            const endTime = Date.now();
            const processingTime = endTime - startTime;

            expect(result).toBeDefined();
            expect(processingTime).toBeLessThan(10000); // Should complete within 10 seconds
            expect(result.metadata.processingTimeMs).toBeDefined();
        });
    });
});