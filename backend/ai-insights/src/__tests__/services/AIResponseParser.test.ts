import { AIResponseParser } from '../../services/AIResponseParser';
import { AIServiceResponse } from '../../types/analysis';

describe('AIResponseParser', () => {
    describe('parsePerformanceAnalysis', () => {
        it('should parse valid performance analysis response', () => {
            const mockAIResponse: AIServiceResponse = {
                success: true,
                data: {
                    summary: 'API performance is good overall',
                    healthScore: 85,
                    trends: [{
                        metric: 'latency',
                        trend: 'improving',
                        direction: 'down',
                        confidence: 0.9,
                        timeframe: 'last 24 hours',
                        description: 'Latency has been decreasing',
                        significance: 'high'
                    }],
                    bottlenecks: [{
                        type: 'database',
                        description: 'Slow database queries detected',
                        impact: 'high',
                        affectedEndpoints: ['/api/users']
                    }],
                    recommendations: [{
                        title: 'Optimize database queries',
                        description: 'Add indexes to improve query performance',
                        category: 'performance',
                        priority: 'high',
                        impact: {
                            description: 'Reduce query time',
                            estimatedImprovement: '50% faster queries',
                            metrics: ['latency', 'throughput']
                        },
                        implementation: {
                            difficulty: 3,
                            estimatedTimeHours: 8,
                            steps: ['Analyze slow queries', 'Add indexes', 'Test performance']
                        },
                        tags: ['database', 'optimization']
                    }]
                },
                metadata: {
                    tokensUsed: 500,
                    processingTimeMs: 2000,
                    modelUsed: 'gpt-4',
                    retryCount: 0
                }
            };

            const result = AIResponseParser.parsePerformanceAnalysis(mockAIResponse);

            expect(result.success).toBe(true);
            expect(result.data?.summary).toBe('API performance is good overall');
            expect(result.data?.healthScore).toBe(85);
            expect(result.data?.recommendations).toHaveLength(1);
            expect(result.data?.recommendations[0].id).toBeDefined();
        });

        it('should handle invalid performance analysis response', () => {
            const mockAIResponse: AIServiceResponse = {
                success: true,
                data: {
                    summary: 'Test summary'
                    // Missing required fields
                },
                metadata: {
                    tokensUsed: 100,
                    processingTimeMs: 1000,
                    modelUsed: 'gpt-4',
                    retryCount: 0
                }
            };

            const result = AIResponseParser.parsePerformanceAnalysis(mockAIResponse);

            expect(result.success).toBe(false);
            expect(result.errors).toBeDefined();
            expect(result.errors?.length).toBeGreaterThan(0);
        });

        it('should handle unsuccessful AI response', () => {
            const mockAIResponse: AIServiceResponse = {
                success: false,
                error: {
                    code: 'API_ERROR',
                    message: 'API request failed'
                },
                metadata: {
                    tokensUsed: 0,
                    processingTimeMs: 1000,
                    modelUsed: 'gpt-4',
                    retryCount: 1
                }
            };

            const result = AIResponseParser.parsePerformanceAnalysis(mockAIResponse);

            expect(result.success).toBe(false);
            expect(result.errors).toContain('AI service response was not successful');
        });
    });

    describe('parseSecurityAnalysis', () => {
        it('should parse valid security analysis response', () => {
            const mockAIResponse: AIServiceResponse = {
                success: true,
                data: {
                    summary: 'Security posture is moderate',
                    securityScore: 75,
                    riskLevel: 'medium',
                    threatPrioritization: [{
                        findingId: 'sql_001',
                        severity: 'high',
                        priority: 1,
                        reasoning: 'SQL injection vulnerability',
                        businessImpact: 'Data breach risk',
                        exploitability: 'high',
                        urgency: 'immediate'
                    }],
                    recommendations: [{
                        title: 'Fix SQL injection vulnerability',
                        description: 'Use parameterized queries',
                        category: 'security',
                        priority: 'critical',
                        impact: {
                            description: 'Prevent SQL injection attacks',
                            estimatedImprovement: '100% vulnerability elimination',
                            metrics: ['security_score']
                        },
                        implementation: {
                            difficulty: 2,
                            estimatedTimeHours: 4,
                            steps: ['Review code', 'Replace queries', 'Test security']
                        },
                        tags: ['security', 'sql-injection']
                    }]
                },
                metadata: {
                    tokensUsed: 600,
                    processingTimeMs: 2500,
                    modelUsed: 'gpt-4',
                    retryCount: 0
                }
            };

            const result = AIResponseParser.parseSecurityAnalysis(mockAIResponse);

            expect(result.success).toBe(true);
            expect(result.data?.summary).toBe('Security posture is moderate');
            expect(result.data?.securityScore).toBe(75);
            expect(result.data?.riskLevel).toBe('medium');
            expect(result.data?.recommendations).toHaveLength(1);
        });

        it('should handle invalid security analysis response', () => {
            const mockAIResponse: AIServiceResponse = {
                success: true,
                data: {
                    summary: 'Test summary',
                    securityScore: 'invalid_score' // Should be number
                },
                metadata: {
                    tokensUsed: 100,
                    processingTimeMs: 1000,
                    modelUsed: 'gpt-4',
                    retryCount: 0
                }
            };

            const result = AIResponseParser.parseSecurityAnalysis(mockAIResponse);

            expect(result.success).toBe(false);
            expect(result.errors).toBeDefined();
        });
    });

    describe('validateRecommendation', () => {
        it('should validate correct recommendation', () => {
            const recommendation = {
                title: 'Test recommendation',
                description: 'Test description',
                category: 'performance',
                priority: 'high',
                impact: {
                    description: 'Test impact',
                    estimatedImprovement: '20% improvement',
                    metrics: ['latency']
                },
                implementation: {
                    difficulty: 3,
                    estimatedTimeHours: 5,
                    steps: ['Step 1', 'Step 2']
                },
                tags: ['test']
            };

            const result = AIResponseParser.validateRecommendation(recommendation);

            expect(result.valid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        it('should reject invalid recommendation', () => {
            const recommendation = {
                title: 'Test recommendation'
                // Missing required fields
            };

            const result = AIResponseParser.validateRecommendation(recommendation);

            expect(result.valid).toBe(false);
            expect(result.errors.length).toBeGreaterThan(0);
        });
    });

    describe('sanitizeAIResponse', () => {
        it('should remove code block markers', () => {
            const input = '```json\n{"test": "value"}\n```';
            const result = AIResponseParser.sanitizeAIResponse(input);

            expect(result).toBe('{"test": "value"}');
        });

        it('should trim whitespace', () => {
            const input = '\n\n  {"test": "value"}  \n\n';
            const result = AIResponseParser.sanitizeAIResponse(input);

            expect(result).toBe('{"test": "value"}');
        });
    });

    describe('extractCodeExamples', () => {
        it('should extract code blocks', () => {
            const input = `
        Here's some code:
        \`\`\`javascript
        console.log('hello');
        \`\`\`
        
        And some SQL:
        \`\`\`sql
        SELECT * FROM users;
        \`\`\`
      `;

            const result = AIResponseParser.extractCodeExamples(input);

            expect(result).toHaveLength(2);
            expect(result[0]).toBe("console.log('hello');");
            expect(result[1]).toBe('SELECT * FROM users;');
        });

        it('should return empty array when no code blocks found', () => {
            const input = 'No code blocks here';
            const result = AIResponseParser.extractCodeExamples(input);

            expect(result).toHaveLength(0);
        });
    });
});