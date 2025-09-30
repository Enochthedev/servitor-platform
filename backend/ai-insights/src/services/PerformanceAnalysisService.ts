import { PerformanceMetrics, ProcessedMetrics, AIAnalysisRequest, AIAnalysisResponse } from '../types/analysis';
import { PerformanceDataProcessor } from './PerformanceDataProcessor';
import { BottleneckAnalyzer, BottleneckAnalysis } from './BottleneckAnalyzer';
import { OptimizationRecommendationEngine, OptimizationContext, OptimizationPlan } from './OptimizationRecommendationEngine';
import { PerformanceTrendAnalyzer, TrendAnalysisResult } from './PerformanceTrendAnalyzer';
import { OpenAIService } from './OpenAIService';
import { logger } from '../utils/logger';

export interface ComprehensivePerformanceAnalysis {
    analysisId: string;
    projectId: string;
    timestamp: Date;
    processedMetrics: ProcessedMetrics;
    bottleneckAnalysis: BottleneckAnalysis;
    optimizationPlan: OptimizationPlan;
    trendAnalysis: TrendAnalysisResult;
    executiveSummary: {
        overallHealthScore: number;
        criticalIssueCount: number;
        keyFindings: string[];
        topRecommendations: string[];
        riskLevel: 'low' | 'medium' | 'high' | 'critical';
        estimatedImpact: string;
    };
    metadata: {
        analysisVersion: string;
        processingTimeMs: number;
        dataQuality: 'excellent' | 'good' | 'fair' | 'poor';
        confidence: number;
    };
}

export class PerformanceAnalysisService {
    private openAIService: OpenAIService;
    private bottleneckAnalyzer: BottleneckAnalyzer;
    private optimizationEngine: OptimizationRecommendationEngine;
    private trendAnalyzer: PerformanceTrendAnalyzer;

    constructor(openAIService: OpenAIService) {
        this.openAIService = openAIService;
        this.bottleneckAnalyzer = new BottleneckAnalyzer(openAIService);
        this.optimizationEngine = new OptimizationRecommendationEngine(openAIService);
        this.trendAnalyzer = new PerformanceTrendAnalyzer(openAIService);
    }

    /**
     * Perform comprehensive performance analysis
     */
    async analyzePerformance(
        projectId: string,
        rawMetrics: PerformanceMetrics[],
        timeRange: { start: Date; end: Date },
        context: OptimizationContext = {},
        historicalMetrics: ProcessedMetrics[] = []
    ): Promise<ComprehensivePerformanceAnalysis> {
        const startTime = Date.now();
        const analysisId = this.generateAnalysisId(projectId);

        try {
            logger.info('Starting comprehensive performance analysis', {
                analysisId,
                projectId,
                metricCount: rawMetrics.length,
                timeRange
            });

            // Step 1: Process raw metrics
            logger.debug('Processing raw performance metrics', { analysisId });
            const processedMetrics = PerformanceDataProcessor.processMetrics(
                projectId,
                rawMetrics,
                timeRange
            );

            // Step 2: Analyze bottlenecks
            logger.debug('Analyzing performance bottlenecks', { analysisId });
            const bottleneckAnalysis = await this.bottleneckAnalyzer.analyzeBottlenecks(
                processedMetrics,
                [], // Anomalies would be detected separately
                this.buildHistoricalContext(historicalMetrics)
            );

            // Step 3: Generate optimization recommendations
            logger.debug('Generating optimization recommendations', { analysisId });
            const optimizationPlan = await this.optimizationEngine.generateOptimizationPlan(
                processedMetrics,
                bottleneckAnalysis,
                context
            );

            // Step 4: Analyze performance trends
            logger.debug('Analyzing performance trends', { analysisId });
            const trendAnalysis = await this.trendAnalyzer.analyzeTrends(
                processedMetrics,
                historicalMetrics,
                this.determineTimeWindow(timeRange)
            );

            // Step 5: Generate executive summary
            logger.debug('Generating executive summary', { analysisId });
            const executiveSummary = this.generateExecutiveSummary(
                processedMetrics,
                bottleneckAnalysis,
                optimizationPlan,
                trendAnalysis
            );

            const processingTime = Date.now() - startTime;

            const analysis: ComprehensivePerformanceAnalysis = {
                analysisId,
                projectId,
                timestamp: new Date(),
                processedMetrics,
                bottleneckAnalysis,
                optimizationPlan,
                trendAnalysis,
                executiveSummary,
                metadata: {
                    analysisVersion: '1.0.0',
                    processingTimeMs: processingTime,
                    dataQuality: this.assessDataQuality(rawMetrics, processedMetrics),
                    confidence: this.calculateOverallConfidence(bottleneckAnalysis, trendAnalysis)
                }
            };

            logger.info('Performance analysis completed successfully', {
                analysisId,
                projectId,
                processingTimeMs: processingTime,
                healthScore: executiveSummary.overallHealthScore,
                riskLevel: executiveSummary.riskLevel
            });

            return analysis;

        } catch (error: any) {
            logger.error('Performance analysis failed', {
                analysisId,
                projectId,
                error: error.message,
                processingTimeMs: Date.now() - startTime
            });

            // Return fallback analysis
            return this.createFallbackAnalysis(
                analysisId,
                projectId,
                rawMetrics,
                timeRange,
                Date.now() - startTime
            );
        }
    }

    /**
     * Analyze specific performance aspects
     */
    async analyzeSpecificAspect(
        aspect: 'bottlenecks' | 'optimization' | 'trends',
        projectId: string,
        rawMetrics: PerformanceMetrics[],
        timeRange: { start: Date; end: Date },
        context: OptimizationContext = {}
    ): Promise<any> {
        const processedMetrics = PerformanceDataProcessor.processMetrics(
            projectId,
            rawMetrics,
            timeRange
        );

        switch (aspect) {
            case 'bottlenecks':
                return await this.bottleneckAnalyzer.analyzeBottlenecks(processedMetrics);

            case 'optimization':
                const bottlenecks = await this.bottleneckAnalyzer.analyzeBottlenecks(processedMetrics);
                return await this.optimizationEngine.generateOptimizationPlan(
                    processedMetrics,
                    bottlenecks,
                    context
                );

            case 'trends':
                return await this.trendAnalyzer.analyzeTrends(processedMetrics);

            default:
                throw new Error(`Unknown analysis aspect: ${aspect}`);
        }
    }

    /**
     * Get performance insights for dashboard
     */
    async getPerformanceInsights(
        projectId: string,
        rawMetrics: PerformanceMetrics[],
        timeRange: { start: Date; end: Date }
    ): Promise<{
        healthScore: number;
        keyMetrics: Record<string, number>;
        topIssues: string[];
        quickWins: string[];
        trends: Array<{ metric: string; trend: string; confidence: number }>;
    }> {
        try {
            const processedMetrics = PerformanceDataProcessor.processMetrics(
                projectId,
                rawMetrics,
                timeRange
            );

            // Quick bottleneck analysis
            const bottlenecks = PerformanceDataProcessor.identifyBottlenecks(processedMetrics);

            // Basic trend analysis
            const latencyTrend = PerformanceDataProcessor.calculateTrends(rawMetrics, 'latency');
            const throughputTrend = PerformanceDataProcessor.calculateTrends(rawMetrics, 'throughput');
            const errorTrend = PerformanceDataProcessor.calculateTrends(rawMetrics, 'errorRate');

            const healthScore = this.calculateHealthScore(processedMetrics, bottlenecks);

            return {
                healthScore,
                keyMetrics: {
                    avgLatency: processedMetrics.summary.avgLatency,
                    p95Latency: processedMetrics.summary.p95Latency,
                    avgThroughput: processedMetrics.summary.avgThroughput,
                    errorRate: processedMetrics.summary.errorRate,
                    uptime: processedMetrics.summary.uptime
                },
                topIssues: bottlenecks
                    .filter(b => b.impact === 'high')
                    .map(b => b.description)
                    .slice(0, 3),
                quickWins: this.identifyQuickWins(processedMetrics, bottlenecks),
                trends: [
                    { metric: 'latency', trend: latencyTrend.trend, confidence: latencyTrend.confidence },
                    { metric: 'throughput', trend: throughputTrend.trend, confidence: throughputTrend.confidence },
                    { metric: 'errorRate', trend: errorTrend.trend, confidence: errorTrend.confidence }
                ]
            };

        } catch (error: any) {
            logger.error('Failed to get performance insights', {
                projectId,
                error: error.message
            });

            // Return basic fallback insights
            return {
                healthScore: 50,
                keyMetrics: {
                    avgLatency: 0,
                    p95Latency: 0,
                    avgThroughput: 0,
                    errorRate: 0,
                    uptime: 0
                },
                topIssues: ['Unable to analyze performance data'],
                quickWins: [],
                trends: []
            };
        }
    }

    /**
     * Generate performance report
     */
    async generatePerformanceReport(
        analysis: ComprehensivePerformanceAnalysis,
        format: 'summary' | 'detailed' | 'executive' = 'summary'
    ): Promise<string> {
        switch (format) {
            case 'executive':
                return this.generateExecutiveReport(analysis);
            case 'detailed':
                return this.generateDetailedReport(analysis);
            default:
                return this.generateSummaryReport(analysis);
        }
    }

    // Private helper methods

    private generateAnalysisId(projectId: string): string {
        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(2, 8);
        return `analysis_${projectId}_${timestamp}_${random}`;
    }

    private buildHistoricalContext(historicalMetrics: ProcessedMetrics[]): any {
        if (historicalMetrics.length === 0) return null;

        return {
            dataPoints: historicalMetrics.length,
            timeSpan: this.calculateTimeSpan(historicalMetrics),
            averageLatency: this.calculateHistoricalAverage(historicalMetrics, 'avgLatency'),
            averageThroughput: this.calculateHistoricalAverage(historicalMetrics, 'avgThroughput'),
            averageErrorRate: this.calculateHistoricalAverage(historicalMetrics, 'errorRate')
        };
    }

    private calculateHistoricalAverage(
        historicalMetrics: ProcessedMetrics[],
        metric: keyof ProcessedMetrics['summary']
    ): number {
        if (historicalMetrics.length === 0) return 0;

        const sum = historicalMetrics.reduce((total, m) => total + (m.summary[metric] as number), 0);
        return sum / historicalMetrics.length;
    }

    private calculateTimeSpan(historicalMetrics: ProcessedMetrics[]): string {
        if (historicalMetrics.length === 0) return '0 days';

        const earliest = historicalMetrics[0].timeRange.start;
        const latest = historicalMetrics[historicalMetrics.length - 1].timeRange.end;
        const diffDays = Math.ceil((latest.getTime() - earliest.getTime()) / (1000 * 60 * 60 * 24));

        return `${diffDays} days`;
    }

    private determineTimeWindow(timeRange: { start: Date; end: Date }): 'day' | 'week' | 'month' | 'quarter' {
        const diffMs = timeRange.end.getTime() - timeRange.start.getTime();
        const diffDays = diffMs / (1000 * 60 * 60 * 24);

        if (diffDays <= 1) return 'day';
        if (diffDays <= 7) return 'week';
        if (diffDays <= 30) return 'month';
        return 'quarter';
    }

    private generateExecutiveSummary(
        processedMetrics: ProcessedMetrics,
        bottleneckAnalysis: BottleneckAnalysis,
        optimizationPlan: OptimizationPlan,
        trendAnalysis: TrendAnalysisResult
    ): ComprehensivePerformanceAnalysis['executiveSummary'] {
        const healthScore = this.calculateHealthScore(
            processedMetrics,
            bottleneckAnalysis.bottlenecks
        );

        const criticalIssues = bottleneckAnalysis.bottlenecks.filter(b => b.severity === 'critical');
        const highIssues = bottleneckAnalysis.bottlenecks.filter(b => b.severity === 'high');

        const keyFindings = [
            `System health score: ${healthScore}/100`,
            `${bottleneckAnalysis.bottlenecks.length} performance bottlenecks identified`,
            `Overall performance trend: ${trendAnalysis.overallTrend.direction}`,
            `${optimizationPlan.quickWins.length} quick wins available`
        ];

        const topRecommendations = [
            ...optimizationPlan.quickWins.slice(0, 2).map(r => r.title),
            ...optimizationPlan.shortTermOptimizations.slice(0, 1).map(r => r.title)
        ];

        let riskLevel: 'low' | 'medium' | 'high' | 'critical' = 'low';
        if (criticalIssues.length > 0) riskLevel = 'critical';
        else if (highIssues.length > 2) riskLevel = 'high';
        else if (highIssues.length > 0 || bottleneckAnalysis.bottlenecks.length > 3) riskLevel = 'medium';

        return {
            overallHealthScore: healthScore,
            criticalIssueCount: criticalIssues.length,
            keyFindings,
            topRecommendations,
            riskLevel,
            estimatedImpact: optimizationPlan.totalEstimatedImpact.latencyImprovement
        };
    }

    private calculateHealthScore(
        processedMetrics: ProcessedMetrics,
        bottlenecks: Array<{ severity: string; impact: string }>
    ): number {
        let score = 100;

        // Deduct points for performance issues
        if (processedMetrics.summary.avgLatency > 2000) score -= 20;
        else if (processedMetrics.summary.avgLatency > 1000) score -= 10;
        else if (processedMetrics.summary.avgLatency > 500) score -= 5;

        if (processedMetrics.summary.errorRate > 10) score -= 25;
        else if (processedMetrics.summary.errorRate > 5) score -= 15;
        else if (processedMetrics.summary.errorRate > 1) score -= 5;

        if (processedMetrics.summary.uptime < 95) score -= 20;
        else if (processedMetrics.summary.uptime < 99) score -= 10;

        // Deduct points for bottlenecks
        bottlenecks.forEach(bottleneck => {
            if (bottleneck.severity === 'critical') score -= 15;
            else if (bottleneck.severity === 'high') score -= 10;
            else if (bottleneck.severity === 'medium') score -= 5;
        });

        return Math.max(0, Math.min(100, score));
    }

    private assessDataQuality(
        rawMetrics: PerformanceMetrics[],
        processedMetrics: ProcessedMetrics
    ): 'excellent' | 'good' | 'fair' | 'poor' {
        if (rawMetrics.length === 0) return 'poor';
        if (rawMetrics.length < 10) return 'fair';
        if (rawMetrics.length < 100) return 'good';
        return 'excellent';
    }

    private calculateOverallConfidence(
        bottleneckAnalysis: BottleneckAnalysis,
        trendAnalysis: TrendAnalysisResult
    ): number {
        const bottleneckConfidence = bottleneckAnalysis.bottlenecks.length > 0
            ? bottleneckAnalysis.bottlenecks.reduce((sum, b) => sum + b.confidence, 0) / bottleneckAnalysis.bottlenecks.length
            : 0.5;

        const trendConfidence = trendAnalysis.overallTrend.confidence;

        return (bottleneckConfidence + trendConfidence) / 2;
    }

    private identifyQuickWins(
        processedMetrics: ProcessedMetrics,
        bottlenecks: Array<{ type: string; description: string; impact: string }>
    ): string[] {
        const quickWins: string[] = [];

        // Check for common quick wins
        if (processedMetrics.summary.avgLatency > 500) {
            quickWins.push('Enable response compression');
        }

        if (processedMetrics.endpointMetrics.some(e => e.avgLatency > 1000)) {
            quickWins.push('Add database query optimization');
        }

        if (processedMetrics.summary.errorRate > 2) {
            quickWins.push('Improve error handling and logging');
        }

        const dbBottlenecks = bottlenecks.filter(b => b.type === 'database');
        if (dbBottlenecks.length > 0) {
            quickWins.push('Implement connection pooling');
        }

        return quickWins.slice(0, 3); // Return top 3 quick wins
    }

    private createFallbackAnalysis(
        analysisId: string,
        projectId: string,
        rawMetrics: PerformanceMetrics[],
        timeRange: { start: Date; end: Date },
        processingTime: number
    ): ComprehensivePerformanceAnalysis {
        const processedMetrics = PerformanceDataProcessor.processMetrics(
            projectId,
            rawMetrics,
            timeRange
        );

        return {
            analysisId,
            projectId,
            timestamp: new Date(),
            processedMetrics,
            bottleneckAnalysis: {
                bottlenecks: [],
                rootCauseAnalysis: [],
                impactAssessment: {
                    overallImpact: 'medium',
                    affectedUserPercentage: 0,
                    performanceDegradation: {
                        latencyIncrease: 0,
                        throughputDecrease: 0,
                        errorRateIncrease: 0
                    },
                    businessImpact: {
                        estimatedRevenueImpact: 'Unknown',
                        userExperienceImpact: 'Unknown',
                        slaViolations: []
                    }
                },
                correlations: [],
                recommendations: []
            },
            optimizationPlan: {
                executiveSummary: 'Basic analysis only - detailed recommendations unavailable',
                quickWins: [],
                shortTermOptimizations: [],
                longTermStrategies: [],
                architecturalRecommendations: [],
                prioritizedRoadmap: [],
                totalEstimatedImpact: {
                    latencyImprovement: 'Unknown',
                    throughputIncrease: 'Unknown',
                    errorReduction: 'Unknown',
                    costSavings: 'Unknown'
                }
            },
            trendAnalysis: {
                overallTrend: {
                    direction: 'stable',
                    confidence: 0.5,
                    summary: 'Limited analysis available',
                    timeframe: 'current'
                },
                metricTrends: [],
                endpointTrends: [],
                seasonalPatterns: [],
                anomalyPatterns: [],
                predictiveInsights: [],
                recommendations: []
            },
            executiveSummary: {
                overallHealthScore: this.calculateHealthScore(processedMetrics, []),
                criticalIssueCount: 0,
                keyFindings: ['Basic performance analysis completed', 'Detailed AI analysis unavailable'],
                topRecommendations: ['Ensure sufficient data collection', 'Review system monitoring'],
                riskLevel: 'medium',
                estimatedImpact: 'Analysis incomplete'
            },
            metadata: {
                analysisVersion: '1.0.0-fallback',
                processingTimeMs: processingTime,
                dataQuality: this.assessDataQuality(rawMetrics, processedMetrics),
                confidence: 0.3
            }
        };
    }

    // Report generation methods
    private generateSummaryReport(analysis: ComprehensivePerformanceAnalysis): string {
        return `
# Performance Analysis Summary

**Project:** ${analysis.projectId}
**Analysis Date:** ${analysis.timestamp.toISOString()}
**Health Score:** ${analysis.executiveSummary.overallHealthScore}/100

## Key Findings
${analysis.executiveSummary.keyFindings.map(finding => `- ${finding}`).join('\n')}

## Top Recommendations
${analysis.executiveSummary.topRecommendations.map(rec => `- ${rec}`).join('\n')}

## Performance Metrics
- Average Latency: ${analysis.processedMetrics.summary.avgLatency}ms
- P95 Latency: ${analysis.processedMetrics.summary.p95Latency}ms
- Throughput: ${analysis.processedMetrics.summary.avgThroughput} RPS
- Error Rate: ${analysis.processedMetrics.summary.errorRate}%
- Uptime: ${analysis.processedMetrics.summary.uptime}%

## Risk Assessment
**Risk Level:** ${analysis.executiveSummary.riskLevel}
**Critical Issues:** ${analysis.executiveSummary.criticalIssueCount}

## Quick Wins Available
${analysis.optimizationPlan.quickWins.map(qw => `- ${qw.title}`).join('\n')}
    `.trim();
    }

    private generateDetailedReport(analysis: ComprehensivePerformanceAnalysis): string {
        // This would be a much more comprehensive report
        // For brevity, returning a placeholder
        return `Detailed performance analysis report for ${analysis.projectId} - Full implementation would include all analysis details, charts, and comprehensive recommendations.`;
    }

    private generateExecutiveReport(analysis: ComprehensivePerformanceAnalysis): string {
        return `
# Executive Performance Summary

**System Health:** ${analysis.executiveSummary.overallHealthScore}/100
**Risk Level:** ${analysis.executiveSummary.riskLevel.toUpperCase()}
**Analysis Confidence:** ${(analysis.metadata.confidence * 100).toFixed(0)}%

## Executive Summary
${analysis.optimizationPlan.executiveSummary}

## Critical Actions Required
${analysis.executiveSummary.topRecommendations.map(rec => `• ${rec}`).join('\n')}

## Business Impact
- Estimated Performance Improvement: ${analysis.executiveSummary.estimatedImpact}
- Cost Savings Potential: ${analysis.optimizationPlan.totalEstimatedImpact.costSavings}

## Next Steps
1. Address critical performance bottlenecks
2. Implement quick wins for immediate improvement
3. Plan long-term optimization strategy
    `.trim();
    }
}