import { Request, Response } from 'express';
import { SecurityAnalysisService, SecurityAnalysisRequest } from '../services/SecurityAnalysisService';
import { AIServiceConfig } from '../types/analysis';
import { logger } from '../utils/logger';

export class SecurityAnalysisController {
    private securityAnalysisService: SecurityAnalysisService;

    constructor() {
        const config: AIServiceConfig = {
            provider: 'openai',
            model: process.env.OPENAI_MODEL || 'gpt-4',
            maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS || '4000'),
            temperature: parseFloat(process.env.OPENAI_TEMPERATURE || '0.3'),
            timeout: parseInt(process.env.OPENAI_TIMEOUT || '30000'),
            retryAttempts: parseInt(process.env.OPENAI_RETRY_ATTEMPTS || '3')
        };

        this.securityAnalysisService = new SecurityAnalysisService(config);
    }

    /**
     * Analyze security findings and generate AI-powered insights
     * POST /api/v1/security/analyze
     */
    async analyzeSecurityFindings(req: Request, res: Response): Promise<void> {
        try {
            const {
                projectId,
                findings,
                previousScanData,
                complianceRequirements,
                businessContext
            } = req.body;

            // Validate required fields
            if (!projectId) {
                res.status(400).json({
                    error: 'Missing required field: projectId'
                });
                return;
            }

            if (!findings || !Array.isArray(findings)) {
                res.status(400).json({
                    error: 'Missing or invalid required field: findings (must be an array)'
                });
                return;
            }

            logger.info('Security analysis requested', {
                projectId,
                findingsCount: findings.length,
                hasBusinessContext: !!businessContext,
                hasComplianceRequirements: !!complianceRequirements,
                hasPreviousScanData: !!previousScanData
            });

            const request: SecurityAnalysisRequest = {
                projectId,
                findings,
                previousScanData,
                complianceRequirements,
                businessContext
            };

            const analysis = await this.securityAnalysisService.analyzeSecurityFindings(request);

            logger.info('Security analysis completed successfully', {
                projectId,
                analysisId: analysis.analysisId,
                recommendationsCount: analysis.insights.recommendations.length,
                anomaliesCount: analysis.insights.anomalies.length,
                confidence: analysis.confidence,
                processingTimeMs: analysis.metadata.processingTimeMs
            });

            res.status(200).json({
                success: true,
                data: analysis
            });

        } catch (error: any) {
            logger.error('Security analysis failed', {
                error: error.message,
                stack: error.stack,
                projectId: req.body?.projectId
            });

            res.status(500).json({
                success: false,
                error: {
                    message: 'Security analysis failed',
                    details: process.env.NODE_ENV === 'development' ? error.message : undefined
                }
            });
        }
    }

    /**
     * Prioritize security threats based on business impact and exploitability
     * POST /api/v1/security/prioritize-threats
     */
    async prioritizeThreats(req: Request, res: Response): Promise<void> {
        try {
            const { findings, businessContext } = req.body;

            if (!findings || !Array.isArray(findings)) {
                res.status(400).json({
                    error: 'Missing or invalid required field: findings (must be an array)'
                });
                return;
            }

            logger.info('Threat prioritization requested', {
                findingsCount: findings.length,
                hasBusinessContext: !!businessContext
            });

            const prioritization = await this.securityAnalysisService.prioritizeThreats(
                findings,
                businessContext
            );

            logger.info('Threat prioritization completed', {
                threatsCount: prioritization.length
            });

            res.status(200).json({
                success: true,
                data: {
                    threats: prioritization,
                    summary: {
                        totalThreats: prioritization.length,
                        criticalThreats: prioritization.filter(t => t.urgency === 'immediate').length,
                        highRiskThreats: prioritization.filter(t => t.riskScore >= 80).length
                    }
                }
            });

        } catch (error: any) {
            logger.error('Threat prioritization failed', {
                error: error.message,
                stack: error.stack
            });

            res.status(500).json({
                success: false,
                error: {
                    message: 'Threat prioritization failed',
                    details: process.env.NODE_ENV === 'development' ? error.message : undefined
                }
            });
        }
    }

    /**
     * Generate security recommendations based on findings and threat prioritization
     * POST /api/v1/security/recommendations
     */
    async generateRecommendations(req: Request, res: Response): Promise<void> {
        try {
            const { findings, threatPrioritization, complianceRequirements } = req.body;

            if (!findings || !Array.isArray(findings)) {
                res.status(400).json({
                    error: 'Missing or invalid required field: findings (must be an array)'
                });
                return;
            }

            if (!threatPrioritization || !Array.isArray(threatPrioritization)) {
                res.status(400).json({
                    error: 'Missing or invalid required field: threatPrioritization (must be an array)'
                });
                return;
            }

            logger.info('Security recommendations requested', {
                findingsCount: findings.length,
                threatsCount: threatPrioritization.length,
                hasComplianceRequirements: !!complianceRequirements
            });

            const recommendations = await this.securityAnalysisService.generateSecurityRecommendations(
                findings,
                threatPrioritization,
                complianceRequirements
            );

            logger.info('Security recommendations generated', {
                recommendationsCount: recommendations.length
            });

            res.status(200).json({
                success: true,
                data: {
                    recommendations,
                    summary: {
                        totalRecommendations: recommendations.length,
                        criticalRecommendations: recommendations.filter(r => r.priority === 'critical').length,
                        highPriorityRecommendations: recommendations.filter(r => r.priority === 'high').length,
                        estimatedTotalHours: recommendations.reduce((sum, r) => sum + r.implementation.estimatedTimeHours, 0)
                    }
                }
            });

        } catch (error: any) {
            logger.error('Security recommendations generation failed', {
                error: error.message,
                stack: error.stack
            });

            res.status(500).json({
                success: false,
                error: {
                    message: 'Security recommendations generation failed',
                    details: process.env.NODE_ENV === 'development' ? error.message : undefined
                }
            });
        }
    }

    /**
     * Detect security anomalies in findings data
     * POST /api/v1/security/detect-anomalies
     */
    async detectAnomalies(req: Request, res: Response): Promise<void> {
        try {
            const { findings, previousScanData } = req.body;

            if (!findings || !Array.isArray(findings)) {
                res.status(400).json({
                    error: 'Missing or invalid required field: findings (must be an array)'
                });
                return;
            }

            logger.info('Security anomaly detection requested', {
                findingsCount: findings.length,
                hasPreviousScanData: !!previousScanData
            });

            const anomalyDetection = await this.securityAnalysisService.detectSecurityAnomalies(
                findings,
                previousScanData
            );

            logger.info('Security anomaly detection completed', {
                anomaliesCount: anomalyDetection.anomalies.length,
                patternsCount: anomalyDetection.patterns.length,
                overallRisk: anomalyDetection.riskAssessment.overallRisk
            });

            res.status(200).json({
                success: true,
                data: anomalyDetection
            });

        } catch (error: any) {
            logger.error('Security anomaly detection failed', {
                error: error.message,
                stack: error.stack
            });

            res.status(500).json({
                success: false,
                error: {
                    message: 'Security anomaly detection failed',
                    details: process.env.NODE_ENV === 'development' ? error.message : undefined
                }
            });
        }
    }

    /**
     * Analyze security trends over time
     * POST /api/v1/security/analyze-trends
     */
    async analyzeTrends(req: Request, res: Response): Promise<void> {
        try {
            const { currentFindings, previousScanData } = req.body;

            if (!currentFindings || !Array.isArray(currentFindings)) {
                res.status(400).json({
                    error: 'Missing or invalid required field: currentFindings (must be an array)'
                });
                return;
            }

            if (!previousScanData) {
                res.status(400).json({
                    error: 'Missing required field: previousScanData'
                });
                return;
            }

            logger.info('Security trend analysis requested', {
                currentFindingsCount: currentFindings.length,
                previousFindingsCount: previousScanData.previousFindings?.length || 0
            });

            const trends = await this.securityAnalysisService.analyzeSecurityTrends(
                currentFindings,
                previousScanData
            );

            logger.info('Security trend analysis completed', {
                trendsCount: trends.length
            });

            res.status(200).json({
                success: true,
                data: {
                    trends,
                    summary: {
                        totalTrends: trends.length,
                        improvingTrends: trends.filter(t => t.trend === 'improving').length,
                        degradingTrends: trends.filter(t => t.trend === 'degrading').length,
                        stableTrends: trends.filter(t => t.trend === 'stable').length,
                        highSignificanceTrends: trends.filter(t => t.significance === 'high').length
                    }
                }
            });

        } catch (error: any) {
            logger.error('Security trend analysis failed', {
                error: error.message,
                stack: error.stack
            });

            res.status(500).json({
                success: false,
                error: {
                    message: 'Security trend analysis failed',
                    details: process.env.NODE_ENV === 'development' ? error.message : undefined
                }
            });
        }
    }

    /**
     * Health check endpoint
     * GET /api/v1/security/health
     */
    async healthCheck(req: Request, res: Response): Promise<void> {
        try {
            res.status(200).json({
                success: true,
                service: 'Security Analysis Service',
                status: 'healthy',
                timestamp: new Date().toISOString(),
                version: '1.0.0'
            });
        } catch (error: any) {
            logger.error('Health check failed', { error: error.message });
            res.status(500).json({
                success: false,
                service: 'Security Analysis Service',
                status: 'unhealthy',
                error: error.message
            });
        }
    }
}