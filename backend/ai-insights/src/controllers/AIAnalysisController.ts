import { Request, Response } from 'express';
import { OpenAIService } from '../services/OpenAIService';
import { AIResponseParser } from '../services/AIResponseParser';
import { PromptTemplates } from '../prompts/PromptTemplates';
import { AuthenticatedRequest } from '../middleware/auth';
import { ValidationError, AIServiceError, asyncHandler } from '../middleware/errorHandler';
import { logger } from '../utils/logger';
import config from '../config';
import Joi from 'joi';

export class AIAnalysisController {
    private openAIService: OpenAIService;

    constructor() {
        this.openAIService = new OpenAIService(config.ai);
    }

    // Schema for performance analysis request
    private static readonly PERFORMANCE_ANALYSIS_SCHEMA = Joi.object({
        projectId: Joi.string().uuid().required(),
        timeRange: Joi.object({
            start: Joi.date().iso().required(),
            end: Joi.date().iso().min(Joi.ref('start')).required()
        }).required(),
        metricsData: Joi.object({
            summary: Joi.object({
                totalRequests: Joi.number().integer().min(0).required(),
                avgLatency: Joi.number().positive().required(),
                p95Latency: Joi.number().positive().required(),
                p99Latency: Joi.number().positive().required(),
                avgThroughput: Joi.number().min(0).required(),
                peakThroughput: Joi.number().min(0).required(),
                errorRate: Joi.number().min(0).max(100).required(),
                uptime: Joi.number().min(0).max(100).required()
            }).required(),
            endpointMetrics: Joi.array().items(Joi.object({
                endpoint: Joi.string().required(),
                method: Joi.string().valid('GET', 'POST', 'PUT', 'DELETE', 'PATCH').required(),
                requestCount: Joi.number().integer().min(0).required(),
                avgLatency: Joi.number().positive().required(),
                p95Latency: Joi.number().positive().required(),
                errorRate: Joi.number().min(0).max(100).required(),
                throughput: Joi.number().min(0).required()
            })).default([]),
            anomalies: Joi.array().items(Joi.object({
                type: Joi.string().required(),
                timestamp: Joi.date().iso().required(),
                value: Joi.number().required(),
                severity: Joi.string().valid('low', 'medium', 'high', 'critical').required(),
                description: Joi.string().required()
            })).default([])
        }).required(),
        context: Joi.object({
            previousAnalysis: Joi.string().optional(),
            userPreferences: Joi.object().optional()
        }).optional()
    });

    // Schema for security analysis request
    private static readonly SECURITY_ANALYSIS_SCHEMA = Joi.object({
        projectId: Joi.string().uuid().required(),
        scanResults: Joi.object({
            overallScore: Joi.number().min(0).max(100).required(),
            findings: Joi.array().items(Joi.object({
                id: Joi.string().required(),
                severity: Joi.string().valid('low', 'medium', 'high', 'critical').required(),
                category: Joi.string().required(),
                title: Joi.string().required(),
                description: Joi.string().required(),
                endpoint: Joi.string().required(),
                method: Joi.string().required(),
                evidence: Joi.string().required(),
                cweId: Joi.string().optional(),
                owaspCategory: Joi.string().optional()
            })).required(),
            complianceStatus: Joi.object({
                owasp: Joi.object({
                    score: Joi.number().min(0).max(10).required(),
                    categories: Joi.array().items(Joi.object({
                        category: Joi.string().required(),
                        status: Joi.string().valid('compliant', 'partial', 'non_compliant').required(),
                        findings: Joi.array().items(Joi.string()).default([])
                    })).default([])
                }).optional()
            }).optional()
        }).required(),
        context: Joi.object({
            previousScan: Joi.object().optional(),
            userPreferences: Joi.object().optional()
        }).optional()
    });

    analyzePerformance = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const startTime = Date.now();

        // Validate request
        const { error, value } = AIAnalysisController.PERFORMANCE_ANALYSIS_SCHEMA.validate(req.body);
        if (error) {
            throw new ValidationError('Invalid performance analysis request', {
                validationErrors: error.details.map(detail => detail.message)
            });
        }

        const { projectId, timeRange, metricsData, context } = value;

        logger.info('Starting performance analysis', {
            projectId,
            userId: req.user?.id,
            timeRange,
            metricsCount: metricsData.endpointMetrics.length
        });

        try {
            // Get the performance analysis template
            const template = PromptTemplates.getTemplate('performance_analysis_v1');
            if (!template) {
                throw new AIServiceError('Performance analysis template not found');
            }

            // Prepare template variables
            const templateVariables = {
                total_requests: metricsData.summary.totalRequests,
                avg_latency: metricsData.summary.avgLatency,
                p95_latency: metricsData.summary.p95Latency,
                p99_latency: metricsData.summary.p99Latency,
                avg_throughput: metricsData.summary.avgThroughput,
                peak_throughput: metricsData.summary.peakThroughput,
                error_rate: metricsData.summary.errorRate,
                uptime: metricsData.summary.uptime,
                endpoint_metrics: this.formatEndpointMetrics(metricsData.endpointMetrics),
                anomalies: this.formatAnomalies(metricsData.anomalies),
                time_series_data: `Time range: ${timeRange.start} to ${timeRange.end}`
            };

            // Validate template variables
            const validation = PromptTemplates.validateTemplateVariables(template, templateVariables);
            if (!validation.valid) {
                throw new ValidationError('Missing template variables', {
                    missingVariables: validation.missingVariables
                });
            }

            // Render the prompt
            const prompt = PromptTemplates.renderTemplate(template, templateVariables);

            // Generate AI analysis
            const aiResponse = await this.openAIService.generateStructuredAnalysis(
                prompt,
                'You are an expert API performance analyst. Analyze the provided performance data and generate actionable insights.',
                {
                    type: 'object',
                    required: ['summary', 'recommendations', 'trends', 'healthScore']
                },
                {
                    temperature: 0.3,
                    maxTokens: 2000
                }
            );

            if (!aiResponse.success) {
                throw new AIServiceError('Failed to generate performance analysis', {
                    error: aiResponse.error
                });
            }

            // Parse and validate the AI response
            const parsedAnalysis = AIResponseParser.parsePerformanceAnalysis(aiResponse);
            if (!parsedAnalysis.success) {
                throw new AIServiceError('Invalid AI analysis response format', {
                    errors: parsedAnalysis.errors
                });
            }

            const processingTime = Date.now() - startTime;

            logger.info('Performance analysis completed', {
                projectId,
                userId: req.user?.id,
                processingTimeMs: processingTime,
                tokensUsed: aiResponse.metadata?.tokensUsed,
                recommendationsCount: parsedAnalysis.data?.recommendations?.length || 0
            });

            res.json({
                success: true,
                data: {
                    analysisId: `perf_${projectId}_${Date.now()}`,
                    projectId,
                    dataType: 'performance',
                    insights: parsedAnalysis.data,
                    confidence: 0.85, // Could be calculated based on data quality
                    generatedAt: new Date().toISOString(),
                    metadata: {
                        modelUsed: aiResponse.metadata?.modelUsed,
                        tokensUsed: aiResponse.metadata?.tokensUsed,
                        processingTimeMs: processingTime,
                        templateVersion: template.version
                    }
                }
            });

        } catch (error: any) {
            logger.error('Performance analysis failed', {
                projectId,
                userId: req.user?.id,
                error: error.message,
                processingTimeMs: Date.now() - startTime
            });

            if (error instanceof ValidationError || error instanceof AIServiceError) {
                throw error;
            }

            throw new AIServiceError('Performance analysis failed', {
                originalError: error.message
            });
        }
    });

    analyzeSecurity = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const startTime = Date.now();

        // Validate request
        const { error, value } = AIAnalysisController.SECURITY_ANALYSIS_SCHEMA.validate(req.body);
        if (error) {
            throw new ValidationError('Invalid security analysis request', {
                validationErrors: error.details.map(detail => detail.message)
            });
        }

        const { projectId, scanResults, context } = value;

        logger.info('Starting security analysis', {
            projectId,
            userId: req.user?.id,
            findingsCount: scanResults.findings.length,
            overallScore: scanResults.overallScore
        });

        try {
            // Get the security analysis template
            const template = PromptTemplates.getTemplate('security_analysis_v1');
            if (!template) {
                throw new AIServiceError('Security analysis template not found');
            }

            // Prepare template variables
            const templateVariables = {
                security_score: scanResults.overallScore,
                total_findings: scanResults.findings.length,
                critical_count: scanResults.findings.filter((f: any) => f.severity === 'critical').length,
                high_count: scanResults.findings.filter((f: any) => f.severity === 'high').length,
                medium_count: scanResults.findings.filter((f: any) => f.severity === 'medium').length,
                low_count: scanResults.findings.filter((f: any) => f.severity === 'low').length,
                security_findings: this.formatSecurityFindings(scanResults.findings),
                compliance_status: this.formatComplianceStatus(scanResults.complianceStatus),
                previous_scan_data: context?.previousScan ? JSON.stringify(context.previousScan) : 'No previous scan data available'
            };

            // Validate template variables
            const validation = PromptTemplates.validateTemplateVariables(template, templateVariables);
            if (!validation.valid) {
                throw new ValidationError('Missing template variables', {
                    missingVariables: validation.missingVariables
                });
            }

            // Render the prompt
            const prompt = PromptTemplates.renderTemplate(template, templateVariables);

            // Generate AI analysis
            const aiResponse = await this.openAIService.generateStructuredAnalysis(
                prompt,
                'You are an expert cybersecurity analyst. Analyze the provided security scan results and generate actionable security insights.',
                {
                    type: 'object',
                    required: ['summary', 'securityScore', 'riskLevel', 'recommendations']
                },
                {
                    temperature: 0.2, // Lower temperature for security analysis
                    maxTokens: 2500
                }
            );

            if (!aiResponse.success) {
                throw new AIServiceError('Failed to generate security analysis', {
                    error: aiResponse.error
                });
            }

            // Parse and validate the AI response
            const parsedAnalysis = AIResponseParser.parseSecurityAnalysis(aiResponse);
            if (!parsedAnalysis.success) {
                throw new AIServiceError('Invalid AI security analysis response format', {
                    errors: parsedAnalysis.errors
                });
            }

            const processingTime = Date.now() - startTime;

            logger.info('Security analysis completed', {
                projectId,
                userId: req.user?.id,
                processingTimeMs: processingTime,
                tokensUsed: aiResponse.metadata?.tokensUsed,
                recommendationsCount: parsedAnalysis.data?.recommendations?.length || 0,
                riskLevel: parsedAnalysis.data?.riskLevel
            });

            res.json({
                success: true,
                data: {
                    analysisId: `sec_${projectId}_${Date.now()}`,
                    projectId,
                    dataType: 'security',
                    insights: parsedAnalysis.data,
                    confidence: 0.90, // Higher confidence for security analysis
                    generatedAt: new Date().toISOString(),
                    metadata: {
                        modelUsed: aiResponse.metadata?.modelUsed,
                        tokensUsed: aiResponse.metadata?.tokensUsed,
                        processingTimeMs: processingTime,
                        templateVersion: template.version
                    }
                }
            });

        } catch (error: any) {
            logger.error('Security analysis failed', {
                projectId,
                userId: req.user?.id,
                error: error.message,
                processingTimeMs: Date.now() - startTime
            });

            if (error instanceof ValidationError || error instanceof AIServiceError) {
                throw error;
            }

            throw new AIServiceError('Security analysis failed', {
                originalError: error.message
            });
        }
    });

    getAnalysisHistory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const { projectId } = req.params;
        const { limit = 10, offset = 0, type } = req.query;

        // Validate projectId
        if (!projectId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId)) {
            throw new ValidationError('Invalid project ID format');
        }

        logger.info('Fetching analysis history', {
            projectId,
            userId: req.user?.id,
            limit,
            offset,
            type
        });

        // TODO: Implement database query to fetch analysis history
        // This would typically query a database table storing analysis results

        res.json({
            success: true,
            data: {
                analyses: [], // Would be populated from database
                pagination: {
                    total: 0,
                    limit: parseInt(limit as string),
                    offset: parseInt(offset as string),
                    hasMore: false
                }
            }
        });
    });

    testConnection = asyncHandler(async (req: Request, res: Response) => {
        logger.info('Testing AI service connection');

        try {
            const isConnected = await this.openAIService.testConnection();

            if (isConnected) {
                res.json({
                    success: true,
                    message: 'AI service connection successful',
                    service: 'OpenAI',
                    model: config.ai.model,
                    timestamp: new Date().toISOString()
                });
            } else {
                throw new AIServiceError('AI service connection failed');
            }

        } catch (error: any) {
            logger.error('AI service connection test failed', { error: error.message });
            throw new AIServiceError('AI service connection test failed', {
                error: error.message
            });
        }
    });

    private formatEndpointMetrics(endpointMetrics: any[]): string {
        if (!endpointMetrics || endpointMetrics.length === 0) {
            return 'No endpoint-specific metrics available';
        }

        return endpointMetrics.map(metric =>
            `${metric.method} ${metric.endpoint}: ${metric.requestCount} requests, ` +
            `${metric.avgLatency}ms avg latency, ${metric.errorRate}% error rate`
        ).join('\n');
    }

    private formatAnomalies(anomalies: any[]): string {
        if (!anomalies || anomalies.length === 0) {
            return 'No anomalies detected in the analyzed time period';
        }

        return anomalies.map(anomaly =>
            `${anomaly.type} anomaly at ${anomaly.timestamp}: ${anomaly.description} (${anomaly.severity} severity)`
        ).join('\n');
    }

    private formatSecurityFindings(findings: any[]): string {
        if (!findings || findings.length === 0) {
            return 'No security findings detected';
        }

        return findings.map(finding =>
            `${finding.severity.toUpperCase()}: ${finding.title} in ${finding.method} ${finding.endpoint}\n` +
            `Description: ${finding.description}\n` +
            `Evidence: ${finding.evidence}\n`
        ).join('\n');
    }

    private formatComplianceStatus(complianceStatus: any): string {
        if (!complianceStatus || !complianceStatus.owasp) {
            return 'No compliance status available';
        }

        const owasp = complianceStatus.owasp;
        let result = `OWASP Compliance Score: ${owasp.score}/10\n`;

        if (owasp.categories && owasp.categories.length > 0) {
            result += 'Category Status:\n';
            result += owasp.categories.map((cat: any) =>
                `- ${cat.category}: ${cat.status} (Score: ${cat.score}/10)`
            ).join('\n');
        }

        return result;
    }
}