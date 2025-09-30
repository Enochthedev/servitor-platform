import { PromptTemplates } from '../../prompts/PromptTemplates';
import { AIResponseParser } from '../../services/AIResponseParser';

describe('AI Service Integration', () => {
    describe('PromptTemplates', () => {
        it('should have all required templates', () => {
            const performanceTemplate = PromptTemplates.getTemplate('performance_analysis_v1');
            const securityTemplate = PromptTemplates.getTemplate('security_analysis_v1');
            const optimizationTemplate = PromptTemplates.getTemplate('optimization_recommendations_v1');
            const anomalyTemplate = PromptTemplates.getTemplate('anomaly_detection_v1');

            expect(performanceTemplate).toBeDefined();
            expect(securityTemplate).toBeDefined();
            expect(optimizationTemplate).toBeDefined();
            expect(anomalyTemplate).toBeDefined();
        });

        it('should render templates with variables', () => {
            const template = PromptTemplates.getTemplate('performance_analysis_v1');
            expect(template).toBeDefined();

            const variables = {
                total_requests: 1000,
                avg_latency: 150,
                p95_latency: 300,
                p99_latency: 500,
                avg_throughput: 100,
                peak_throughput: 200,
                error_rate: 2.5,
                uptime: 99.9,
                endpoint_metrics: 'Test endpoint metrics',
                anomalies: 'No anomalies detected',
                time_series_data: 'Test time series data'
            };

            const rendered = PromptTemplates.renderTemplate(template!, variables);

            expect(rendered).toContain('1000');
            expect(rendered).toContain('150');
            expect(rendered).toContain('Test endpoint metrics');
        });

        it('should validate template variables', () => {
            const template = PromptTemplates.getTemplate('performance_analysis_v1');
            expect(template).toBeDefined();

            const completeVariables = {
                metrics_summary: 'Test summary',
                endpoint_metrics: 'Test endpoint metrics',
                time_series_data: 'Test time series data',
                anomalies: 'Test anomalies'
            };

            const incompleteVariables = {
                metrics_summary: 'Test summary'
                // Missing other required variables
            };

            const completeValidation = PromptTemplates.validateTemplateVariables(template!, completeVariables);
            const incompleteValidation = PromptTemplates.validateTemplateVariables(template!, incompleteVariables);

            expect(completeValidation.valid).toBe(true);
            expect(completeValidation.missingVariables).toHaveLength(0);

            expect(incompleteValidation.valid).toBe(false);
            expect(incompleteValidation.missingVariables.length).toBeGreaterThan(0);
        });
    });

    describe('End-to-End Analysis Flow', () => {
        it('should process performance analysis from template to parsed result', () => {
            // Get template
            const template = PromptTemplates.getTemplate('performance_analysis_v1');
            expect(template).toBeDefined();

            // Prepare variables
            const variables = {
                total_requests: 1000,
                avg_latency: 150,
                p95_latency: 300,
                p99_latency: 500,
                avg_throughput: 100,
                peak_throughput: 200,
                error_rate: 2.5,
                uptime: 99.9,
                endpoint_metrics: '/api/users: 500 requests, 120ms avg latency, 1.0% error rate',
                anomalies: 'No anomalies detected',
                time_series_data: 'Stable performance over 24 hours'
            };

            // Render template
            const prompt = PromptTemplates.renderTemplate(template!, variables);
            expect(prompt).toContain('1000');
            expect(prompt).toContain('/api/users');

            // Simulate AI response
            const mockAIResponse = {
                success: true,
                data: {
                    summary: 'API performance is good overall',
                    healthScore: 85,
                    trends: [{
                        metric: 'latency',
                        trend: 'stable',
                        direction: 'flat',
                        confidence: 0.9,
                        timeframe: 'last 24 hours',
                        description: 'Latency has been stable',
                        significance: 'medium'
                    }],
                    bottlenecks: [],
                    recommendations: [{
                        title: 'Monitor error rate',
                        description: 'Keep monitoring the current error rate',
                        category: 'performance',
                        priority: 'low',
                        impact: {
                            description: 'Maintain current performance',
                            estimatedImprovement: 'Status quo',
                            metrics: ['error_rate']
                        },
                        implementation: {
                            difficulty: 1,
                            estimatedTimeHours: 1,
                            steps: ['Set up monitoring']
                        },
                        tags: ['monitoring']
                    }]
                },
                metadata: {
                    tokensUsed: 500,
                    processingTimeMs: 2000,
                    modelUsed: 'gpt-4',
                    retryCount: 0
                }
            };

            // Parse response
            const parsed = AIResponseParser.parsePerformanceAnalysis(mockAIResponse);

            expect(parsed.success).toBe(true);
            expect(parsed.data?.summary).toBe('API performance is good overall');
            expect(parsed.data?.healthScore).toBe(85);
            expect(parsed.data?.recommendations).toHaveLength(1);
            expect(parsed.data?.recommendations[0].id).toBeDefined();
        });

        it('should process security analysis from template to parsed result', () => {
            // Get template
            const template = PromptTemplates.getTemplate('security_analysis_v1');
            expect(template).toBeDefined();

            // Prepare variables
            const variables = {
                security_score: 75,
                total_findings: 3,
                critical_count: 0,
                high_count: 1,
                medium_count: 2,
                low_count: 0,
                security_findings: 'HIGH: SQL injection vulnerability in POST /api/users',
                compliance_status: 'OWASP Compliance Score: 7.5/10',
                previous_scan_data: 'No previous scan data available'
            };

            // Render template
            const prompt = PromptTemplates.renderTemplate(template!, variables);
            expect(prompt).toContain('75');
            expect(prompt).toContain('SQL injection');

            // Simulate AI response
            const mockAIResponse = {
                success: true,
                data: {
                    summary: 'Security posture needs improvement',
                    securityScore: 75,
                    riskLevel: 'medium',
                    threatPrioritization: [{
                        findingId: 'sql_001',
                        severity: 'high',
                        priority: 1,
                        reasoning: 'SQL injection can lead to data breach',
                        businessImpact: 'High risk of data exposure',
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
                            steps: ['Review code', 'Replace queries']
                        },
                        tags: ['security']
                    }]
                },
                metadata: {
                    tokensUsed: 600,
                    processingTimeMs: 2500,
                    modelUsed: 'gpt-4',
                    retryCount: 0
                }
            };

            // Parse response
            const parsed = AIResponseParser.parseSecurityAnalysis(mockAIResponse);

            expect(parsed.success).toBe(true);
            expect(parsed.data?.summary).toBe('Security posture needs improvement');
            expect(parsed.data?.securityScore).toBe(75);
            expect(parsed.data?.riskLevel).toBe('medium');
            expect(parsed.data?.recommendations).toHaveLength(1);
        });
    });
});