import { SecurityAnalysisService, SecurityAnalysisRequest, ThreatPrioritization } from '../../services/SecurityAnalysisService';
import { OpenAIService } from '../../services/OpenAIService';
import { SecurityFinding, AIServiceConfig } from '../../types/analysis';

// Mock the OpenAI service
jest.mock('../../services/OpenAIService');
jest.mock('../../utils/logger');

const MockedOpenAIService = OpenAIService as jest.MockedClass<typeof OpenAIService>;

describe('SecurityAnalysisService', () => {
    let securityAnalysisService: SecurityAnalysisService;
    let mockOpenAIService: jest.Mocked<OpenAIService>;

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
            id: 'finding_1',
            severity: 'critical',
            category: 'SQL Injection',
            title: 'SQL Injection vulnerability',
            description: 'Potential SQL injection in user input',
            endpoint: '/api/users',
            method: 'POST',
            recommendation: 'Use parameterized queries',
            cweId: 'CWE-89',
            evidence: 'Error message reveals database structure',
            detectedAt: new Date(),
            owaspCategory: 'A03:2021 – Injection'
        },
        {
            id: 'finding_2',
            severity: 'high',
            category: 'Cross-Site Scripting',
            title: 'XSS vulnerability',
            description: 'Reflected XSS in search parameter',
            endpoint: '/api/search',
            method: 'GET',
            recommendation: 'Sanitize user input',
            cweId: 'CWE-79',
            evidence: 'Script execution in response',
            detectedAt: new Date(),
            owaspCategory: 'A03:2021 – Injection'
        },
        {
            id: 'finding_3',
            severity: 'medium',
            category: 'Security Headers',
            title: 'Missing security headers',
            description: 'Missing Content-Security-Policy header',
            endpoint: '/api/dashboard',
            method: 'GET',
            recommendation: 'Add security headers',
            evidence: 'Missing CSP header in response',
            detectedAt: new Date()
        }
    ];

    beforeEach(() => {
        jest.clearAllMocks();
        mockOpenAIService = new MockedOpenAIService(mockConfig) as jest.Mocked<OpenAIService>;
        securityAnalysisService = new SecurityAnalysisService(mockConfig);
        (securityAnalysisService as any).openAIService = mockOpenAIService;
    });

    describe('analyzeSecurityFindings', () => {
        it('should perform comprehensive security analysis', async () => {
            const request: SecurityAnalysisRequest = {
                projectId: 'test-project',
                findings: mockSecurityFindings,
                businessContext: {
                    industry: 'fintech',
                    dataTypes: ['PII', 'financial'],
                    userBase: 10000
                },
                complianceRequirements: ['PCI-DSS', 'SOX']
            };

            // Mock AI responses
            mockOpenAIService.generateStructuredAnalysis
                .mockResolvedValueOnce({
                    success: true,
                    data: {
                        threatPrioritization: [
                            {
                                findingId: 'finding_1',
                                priority: 1,
                                reasoning: 'Critical SQL injection with high business impact',
                                businessImpact: 'Potential data breach affecting financial data',
                                exploitability: 'high',
                                urgency: 'immediate',
                                riskScore: 95
                            }
                        ]
                    },
                    metadata: { tokensUsed: 500, processingTimeMs: 2000, modelUsed: 'gpt-4', retryCount: 0 }
                })
                .mockResolvedValueOnce({
                    success: true,
                    data: {
                        recommendations: [
                            {
                                id: 'rec_1',
                                title: 'Implement parameterized queries',
                                description: 'Replace dynamic SQL with parameterized queries',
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
                                    steps: ['Audit SQL queries', 'Implement parameterization', 'Test changes']
                                },
                                tags: ['sql-injection', 'database', 'security']
                            }
                        ]
                    },
                    metadata: { tokensUsed: 800, processingTimeMs: 3000, modelUsed: 'gpt-4', retryCount: 0 }
                })
                .mockResolvedValueOnce({
                    success: true,
                    data: {
                        anomalies: []
                    },
                    metadata: { tokensUsed: 300, processingTimeMs: 1500, modelUsed: 'gpt-4', retryCount: 0 }
                })
                .mockResolvedValueOnce({
                    success: true,
                    data: {
                        summary: 'Critical security vulnerabilities detected requiring immediate attention',
                        securityScore: 45,
                        riskLevel: 'critical',
                        confidence: 0.9
                    },
                    metadata: { tokensUsed: 600, processingTimeMs: 2500, modelUsed: 'gpt-4', retryCount: 0 }
                });

            const result = await securityAnalysisService.analyzeSecurityFindings(request);

            expect(result).toBeDefined();
            expect(result.projectId).toBe('test-project');
            expect(result.dataType).toBe('security');
            expect(result.insights.summary).toContain('Critical security vulnerabilities');
            expect(result.insights.recommendations).toHaveLength(1);
            expect(result.confidence).toBe(0.9);
            expect(mockOpenAIService.generateStructuredAnalysis).toHaveBeenCalledTimes(4);
        });

        it('should handle empty findings gracefully', async () => {
            const request: SecurityAnalysisRequest = {
                projectId: 'test-project',
                findings: []
            };

            const result = await securityAnalysisService.analyzeSecurityFindings(request);

            expect(result).toBeDefined();
            expect(result.insights.recommendations).toHaveLength(0);
            expect(result.insights.anomalies).toHaveLength(0);
        });

        it('should handle AI service failures with fallback methods', async () => {
            const request: SecurityAnalysisRequest = {
                projectId: 'test-project',
                findings: mockSecurityFindings
            };

            mockOpenAIService.generateStructuredAnalysis.mockResolvedValue({
                success: false,
                error: { code: 'API_ERROR', message: 'OpenAI API error' },
                metadata: { tokensUsed: 0, processingTimeMs: 1000, modelUsed: 'gpt-4', retryCount: 3 }
            });

            const result = await securityAnalysisService.analyzeSecurityFindings(request);

            expect(result).toBeDefined();
            expect(result.insights.recommendations.length).toBeGreaterThan(0);
            expect(result.insights.summary).toContain('limited AI insights');
        });
    });

    describe('prioritizeThreats', () => {
        it('should prioritize threats based on severity and business context', async () => {
            const businessContext = {
                industry: 'healthcare',
                dataTypes: ['PHI', 'medical'],
                userBase: 50000
            };

            mockOpenAIService.generateStructuredAnalysis.mockResolvedValue({
                success: true,
                data: {
                    threatPrioritization: [
                        {
                            findingId: 'finding_1',
                            priority: 1,
                            reasoning: 'Critical vulnerability in healthcare context',
                            businessImpact: 'HIPAA violation risk',
                            exploitability: 'high',
                            urgency: 'immediate',
                            riskScore: 98
                        }
                    ]
                },
                metadata: { tokensUsed: 400, processingTimeMs: 1800, modelUsed: 'gpt-4', retryCount: 0 }
            });

            const result = await securityAnalysisService.prioritizeThreats(mockSecurityFindings, businessContext);

            expect(result).toHaveLength(1);
            expect(result[0].findingId).toBe('finding_1');
            expect(result[0].priority).toBe(1);
            expect(result[0].businessImpact).toContain('HIPAA');
        });

        it('should use fallback prioritization when AI fails', async () => {
            mockOpenAIService.generateStructuredAnalysis.mockResolvedValue({
                success: false,
                error: { code: 'API_ERROR', message: 'Failed to prioritize' },
                metadata: { tokensUsed: 0, processingTimeMs: 1000, modelUsed: 'gpt-4', retryCount: 3 }
            });

            const result = await securityAnalysisService.prioritizeThreats(mockSecurityFindings);

            expect(result).toHaveLength(3);
            expect(result[0].findingId).toBe('finding_1'); // Critical should be first
            expect(result[0].priority).toBe(1);
            expect(result[1].findingId).toBe('finding_2'); // High should be second
        });
    });

    describe('generateSecurityRecommendations', () => {
        it('should generate actionable security recommendations', async () => {
            const threatPrioritization: ThreatPrioritization[] = [
                {
                    findingId: 'finding_1',
                    priority: 1,
                    reasoning: 'Critical SQL injection',
                    businessImpact: 'Data breach risk',
                    exploitability: 'high',
                    urgency: 'immediate',
                    riskScore: 95
                }
            ];

            mockOpenAIService.generateStructuredAnalysis.mockResolvedValue({
                success: true,
                data: {
                    recommendations: [
                        {
                            id: 'rec_1',
                            title: 'Fix SQL injection vulnerability',
                            description: 'Implement parameterized queries to prevent SQL injection',
                            category: 'security',
                            priority: 'critical',
                            impact: {
                                description: 'Eliminates SQL injection risk',
                                estimatedImprovement: '95% risk reduction',
                                metrics: ['security_score', 'vulnerability_count']
                            },
                            implementation: {
                                difficulty: 3,
                                estimatedTimeHours: 12,
                                steps: ['Review vulnerable code', 'Implement parameterization', 'Test thoroughly'],
                                codeExamples: ['const query = "SELECT * FROM users WHERE id = $1"']
                            },
                            tags: ['sql-injection', 'critical', 'database']
                        }
                    ]
                },
                metadata: { tokensUsed: 600, processingTimeMs: 2200, modelUsed: 'gpt-4', retryCount: 0 }
            });

            const result = await securityAnalysisService.generateSecurityRecommendations(
                mockSecurityFindings,
                threatPrioritization,
                ['PCI-DSS']
            );

            expect(result).toHaveLength(1);
            expect(result[0].title).toContain('SQL injection');
            expect(result[0].priority).toBe('critical');
            expect(result[0].implementation.steps).toHaveLength(3);
        });
    });

    describe('detectSecurityAnomalies', () => {
        it('should detect statistical anomalies when comparing with previous scan', async () => {
            const previousScanData = {
                previousScore: 85,
                previousFindings: [mockSecurityFindings[2]], // Only one medium finding
                scanDate: new Date(Date.now() - 86400000), // 1 day ago
                trends: []
            };

            mockOpenAIService.generateStructuredAnalysis.mockResolvedValue({
                success: true,
                data: {
                    anomalies: [
                        {
                            type: 'unusual_pattern',
                            description: 'Unusual clustering of injection vulnerabilities',
                            severity: 'high',
                            affectedEndpoints: ['/api/users', '/api/search'],
                            possibleCauses: ['Recent code changes', 'New attack vectors'],
                            recommendedActions: ['Review recent deployments', 'Enhance input validation']
                        }
                    ]
                },
                metadata: { tokensUsed: 400, processingTimeMs: 1600, modelUsed: 'gpt-4', retryCount: 0 }
            });

            const result = await securityAnalysisService.detectSecurityAnomalies(mockSecurityFindings, previousScanData);

            expect(result.anomalies.length).toBeGreaterThan(0);
            expect(result.patterns.length).toBeGreaterThan(0);
            expect(result.riskAssessment.overallRisk).toBe('critical'); // Due to critical finding
        });

        it('should detect pattern anomalies in endpoint concentration', async () => {
            const findingsWithConcentration = [
                ...mockSecurityFindings,
                {
                    ...mockSecurityFindings[0],
                    id: 'finding_4',
                    endpoint: '/api/users'
                },
                {
                    ...mockSecurityFindings[0],
                    id: 'finding_5',
                    endpoint: '/api/users'
                }
            ];

            const result = await securityAnalysisService.detectSecurityAnomalies(findingsWithConcentration);

            const endpointAnomalies = result.anomalies.filter(a => a.type === 'endpoint_concentration');
            expect(endpointAnomalies.length).toBeGreaterThan(0);
            expect(endpointAnomalies[0].affectedEndpoints).toContain('/api/users');
        });
    });

    describe('analyzeSecurityTrends', () => {
        it('should analyze trends between current and previous scans', async () => {
            const previousScanData = {
                previousScore: 75,
                previousFindings: [mockSecurityFindings[2]], // Only medium finding
                scanDate: new Date(Date.now() - 86400000),
                trends: []
            };

            mockOpenAIService.generateStructuredAnalysis.mockResolvedValue({
                success: true,
                data: {
                    trends: [
                        {
                            metric: 'critical_vulnerabilities',
                            trend: 'degrading',
                            direction: 'up',
                            confidence: 0.9,
                            timeframe: 'since last scan',
                            description: 'Critical vulnerabilities increased from 0 to 1',
                            significance: 'high'
                        }
                    ]
                },
                metadata: { tokensUsed: 350, processingTimeMs: 1400, modelUsed: 'gpt-4', retryCount: 0 }
            });

            const result = await securityAnalysisService.analyzeSecurityTrends(mockSecurityFindings, previousScanData);

            expect(result).toHaveLength(1);
            expect(result[0].metric).toBe('critical_vulnerabilities');
            expect(result[0].trend).toBe('degrading');
            expect(result[0].significance).toBe('high');
        });

        it('should use fallback trend analysis when AI fails', async () => {
            const previousScanData = {
                previousScore: 75,
                previousFindings: [],
                scanDate: new Date(Date.now() - 86400000),
                trends: []
            };

            mockOpenAIService.generateStructuredAnalysis.mockResolvedValue({
                success: false,
                error: { code: 'API_ERROR', message: 'Failed to analyze trends' },
                metadata: { tokensUsed: 0, processingTimeMs: 1000, modelUsed: 'gpt-4', retryCount: 3 }
            });

            const result = await securityAnalysisService.analyzeSecurityTrends(mockSecurityFindings, previousScanData);

            expect(result.length).toBeGreaterThan(0);
            expect(result[0].metric).toBe('total_vulnerabilities');
            expect(result[0].direction).toBe('up'); // Increased from 0 to 3
        });
    });

    describe('helper methods', () => {
        it('should calculate security statistics correctly', () => {
            const stats = (securityAnalysisService as any).calculateSecurityStats(mockSecurityFindings);

            expect(stats.total).toBe(3);
            expect(stats.critical).toBe(1);
            expect(stats.high).toBe(1);
            expect(stats.medium).toBe(1);
            expect(stats.low).toBe(0);
            expect(stats.categories['SQL Injection']).toBe(1);
            expect(stats.categories['Cross-Site Scripting']).toBe(1);
        });

        it('should calculate overall security score correctly', () => {
            const score = (securityAnalysisService as any).calculateOverallSecurityScore(mockSecurityFindings);

            // 100 - (1*25 + 1*15 + 1*8) = 100 - 48 = 52
            expect(score).toBe(52);
        });

        it('should assess business impact based on severity', () => {
            const criticalImpact = (securityAnalysisService as any).assessBusinessImpact(mockSecurityFindings[0]);
            const mediumImpact = (securityAnalysisService as any).assessBusinessImpact(mockSecurityFindings[2]);

            expect(criticalImpact).toContain('complete system compromise');
            expect(mediumImpact).toContain('Moderate risk');
        });

        it('should map severity to priority correctly', () => {
            const criticalPriority = (securityAnalysisService as any).mapSeverityToPriority('critical');
            const lowPriority = (securityAnalysisService as any).mapSeverityToPriority('low');

            expect(criticalPriority).toBe('critical');
            expect(lowPriority).toBe('low');
        });
    });

    describe('error handling', () => {
        it('should handle OpenAI service errors gracefully', async () => {
            const request: SecurityAnalysisRequest = {
                projectId: 'test-project',
                findings: mockSecurityFindings
            };

            mockOpenAIService.generateStructuredAnalysis.mockRejectedValue(new Error('Network error'));

            await expect(securityAnalysisService.analyzeSecurityFindings(request)).rejects.toThrow('Security analysis failed');
        });

        it('should handle malformed AI responses', async () => {
            mockOpenAIService.generateStructuredAnalysis.mockResolvedValue({
                success: true,
                data: null, // Malformed response
                metadata: { tokensUsed: 100, processingTimeMs: 500, modelUsed: 'gpt-4', retryCount: 0 }
            });

            const result = await securityAnalysisService.prioritizeThreats(mockSecurityFindings);

            // Should fall back to rule-based prioritization
            expect(result).toHaveLength(3);
            expect(result[0].findingId).toBe('finding_1'); // Critical first
        });
    });
});