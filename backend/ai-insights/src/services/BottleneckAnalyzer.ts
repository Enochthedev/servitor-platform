import { ProcessedMetrics, Anomaly, AIServiceResponse } from '../types/analysis';
import { OpenAIService } from './OpenAIService';
import { PromptTemplates } from '../prompts/PromptTemplates';
import { AIResponseParser } from './AIResponseParser';
import { logger } from '../utils/logger';

export interface BottleneckAnalysis {
    bottlenecks: Bottleneck[];
    rootCauseAnalysis: RootCauseAnalysis[];
    impactAssessment: ImpactAssessment;
    correlations: BottleneckCorrelation[];
    recommendations: BottleneckRecommendation[];
}

export interface Bottleneck {
    id: string;
    type: 'endpoint' | 'database' | 'network' | 'cpu' | 'memory' | 'external_service' | 'code_inefficiency';
    severity: 'low' | 'medium' | 'high' | 'critical';
    description: string;
    affectedEndpoints: string[];
    metrics: {
        primaryMetric: string;
        value: number;
        threshold: number;
        percentageAboveThreshold: number;
    };
    timeframe: {
        firstDetected: Date;
        lastDetected: Date;
        frequency: 'constant' | 'intermittent' | 'periodic';
    };
    confidence: number;
}

export interface RootCauseAnalysis {
    bottleneckId: string;
    primaryCause: string;
    contributingFactors: string[];
    evidence: string[];
    confidence: number;
    investigationSteps: string[];
}

export interface ImpactAssessment {
    overallImpact: 'low' | 'medium' | 'high' | 'critical';
    affectedUserPercentage: number;
    performanceDegradation: {
        latencyIncrease: number;
        throughputDecrease: number;
        errorRateIncrease: number;
    };
    businessImpact: {
        estimatedRevenueImpact: string;
        userExperienceImpact: string;
        slaViolations: string[];
    };
}

export interface BottleneckCorrelation {
    bottleneckIds: string[];
    correlationType: 'causal' | 'temporal' | 'resource_contention';
    strength: number;
    description: string;
}

export interface BottleneckRecommendation {
    bottleneckId: string;
    priority: 'immediate' | 'high' | 'medium' | 'low';
    category: 'quick_fix' | 'optimization' | 'architectural' | 'infrastructure';
    title: string;
    description: string;
    implementation: {
        effort: 'low' | 'medium' | 'high';
        timeEstimate: string;
        steps: string[];
        codeExamples?: string[];
    };
    expectedImpact: {
        latencyImprovement: string;
        throughputImprovement: string;
        errorReduction: string;
    };
}

export class BottleneckAnalyzer {
    private openAIService: OpenAIService;

    constructor(openAIService: OpenAIService) {
        this.openAIService = openAIService;
    }

    /**
     * Analyze performance data to identify bottlenecks using AI
     */
    async analyzeBottlenecks(
        processedMetrics: ProcessedMetrics,
        anomalies: Anomaly[] = [],
        historicalContext?: any
    ): Promise<BottleneckAnalysis> {
        try {
            logger.info('Starting AI-powered bottleneck analysis', {
                projectId: processedMetrics.projectId,
                timeRange: processedMetrics.timeRange,
                anomalyCount: anomalies.length
            });

            // First, identify potential bottlenecks using statistical analysis
            const statisticalBottlenecks = this.identifyStatisticalBottlenecks(processedMetrics);

            // Enhance with AI analysis
            const aiAnalysis = await this.performAIBottleneckAnalysis(
                processedMetrics,
                statisticalBottlenecks,
                anomalies,
                historicalContext
            );

            // Combine statistical and AI analysis
            const combinedAnalysis = this.combineAnalyses(statisticalBottlenecks, aiAnalysis);

            logger.info('Bottleneck analysis completed', {
                projectId: processedMetrics.projectId,
                bottleneckCount: combinedAnalysis.bottlenecks.length,
                highSeverityCount: combinedAnalysis.bottlenecks.filter(b => b.severity === 'high' || b.severity === 'critical').length
            });

            return combinedAnalysis;

        } catch (error: any) {
            logger.error('Failed to analyze bottlenecks', {
                error: error.message,
                projectId: processedMetrics.projectId
            });

            // Return fallback analysis based on statistical methods only
            return this.createFallbackAnalysis(processedMetrics);
        }
    }

    /**
     * Identify bottlenecks using statistical analysis
     */
    private identifyStatisticalBottlenecks(processedMetrics: ProcessedMetrics): Bottleneck[] {
        const bottlenecks: Bottleneck[] = [];
        const now = new Date();

        // Analyze endpoint performance
        processedMetrics.endpointMetrics.forEach((endpoint, index) => {
            // High latency bottleneck
            if (endpoint.avgLatency > 1000) { // > 1 second
                bottlenecks.push({
                    id: `endpoint_latency_${index}`,
                    type: 'endpoint',
                    severity: endpoint.avgLatency > 5000 ? 'critical' : endpoint.avgLatency > 2000 ? 'high' : 'medium',
                    description: `High latency detected on ${endpoint.method} ${endpoint.endpoint}`,
                    affectedEndpoints: [`${endpoint.method} ${endpoint.endpoint}`],
                    metrics: {
                        primaryMetric: 'avgLatency',
                        value: endpoint.avgLatency,
                        threshold: 1000,
                        percentageAboveThreshold: ((endpoint.avgLatency - 1000) / 1000) * 100
                    },
                    timeframe: {
                        firstDetected: processedMetrics.timeRange.start,
                        lastDetected: processedMetrics.timeRange.end,
                        frequency: 'constant'
                    },
                    confidence: 0.9
                });
            }

            // High error rate bottleneck
            if (endpoint.errorRate > 5) { // > 5% error rate
                bottlenecks.push({
                    id: `endpoint_errors_${index}`,
                    type: 'endpoint',
                    severity: endpoint.errorRate > 20 ? 'critical' : endpoint.errorRate > 10 ? 'high' : 'medium',
                    description: `High error rate detected on ${endpoint.method} ${endpoint.endpoint}`,
                    affectedEndpoints: [`${endpoint.method} ${endpoint.endpoint}`],
                    metrics: {
                        primaryMetric: 'errorRate',
                        value: endpoint.errorRate,
                        threshold: 5,
                        percentageAboveThreshold: ((endpoint.errorRate - 5) / 5) * 100
                    },
                    timeframe: {
                        firstDetected: processedMetrics.timeRange.start,
                        lastDetected: processedMetrics.timeRange.end,
                        frequency: 'constant'
                    },
                    confidence: 0.85
                });
            }
        });

        // Analyze resource usage bottlenecks
        if (processedMetrics.resourceUsage) {
            if (processedMetrics.resourceUsage.avgCpuUsage > 80) {
                bottlenecks.push({
                    id: 'cpu_usage',
                    type: 'cpu',
                    severity: processedMetrics.resourceUsage.peakCpuUsage > 95 ? 'critical' : 'high',
                    description: `High CPU usage detected (${processedMetrics.resourceUsage.avgCpuUsage.toFixed(1)}% average)`,
                    affectedEndpoints: [], // Affects all endpoints
                    metrics: {
                        primaryMetric: 'avgCpuUsage',
                        value: processedMetrics.resourceUsage.avgCpuUsage,
                        threshold: 80,
                        percentageAboveThreshold: ((processedMetrics.resourceUsage.avgCpuUsage - 80) / 80) * 100
                    },
                    timeframe: {
                        firstDetected: processedMetrics.timeRange.start,
                        lastDetected: processedMetrics.timeRange.end,
                        frequency: 'constant'
                    },
                    confidence: 0.8
                });
            }

            if (processedMetrics.resourceUsage.avgMemoryUsage > 1024) { // > 1GB
                bottlenecks.push({
                    id: 'memory_usage',
                    type: 'memory',
                    severity: processedMetrics.resourceUsage.peakMemoryUsage > 2048 ? 'critical' : 'high',
                    description: `High memory usage detected (${(processedMetrics.resourceUsage.avgMemoryUsage / 1024).toFixed(1)}GB average)`,
                    affectedEndpoints: [],
                    metrics: {
                        primaryMetric: 'avgMemoryUsage',
                        value: processedMetrics.resourceUsage.avgMemoryUsage,
                        threshold: 1024,
                        percentageAboveThreshold: ((processedMetrics.resourceUsage.avgMemoryUsage - 1024) / 1024) * 100
                    },
                    timeframe: {
                        firstDetected: processedMetrics.timeRange.start,
                        lastDetected: processedMetrics.timeRange.end,
                        frequency: 'constant'
                    },
                    confidence: 0.8
                });
            }
        }

        // Analyze overall system performance
        if (processedMetrics.summary.errorRate > 5) {
            bottlenecks.push({
                id: 'system_errors',
                type: 'endpoint',
                severity: processedMetrics.summary.errorRate > 15 ? 'critical' : 'high',
                description: `System-wide high error rate (${processedMetrics.summary.errorRate.toFixed(1)}%)`,
                affectedEndpoints: processedMetrics.endpointMetrics
                    .filter(e => e.errorRate > 5)
                    .map(e => `${e.method} ${e.endpoint}`),
                metrics: {
                    primaryMetric: 'errorRate',
                    value: processedMetrics.summary.errorRate,
                    threshold: 5,
                    percentageAboveThreshold: ((processedMetrics.summary.errorRate - 5) / 5) * 100
                },
                timeframe: {
                    firstDetected: processedMetrics.timeRange.start,
                    lastDetected: processedMetrics.timeRange.end,
                    frequency: 'constant'
                },
                confidence: 0.9
            });
        }

        return bottlenecks;
    }

    /**
     * Perform AI-powered bottleneck analysis
     */
    private async performAIBottleneckAnalysis(
        processedMetrics: ProcessedMetrics,
        statisticalBottlenecks: Bottleneck[],
        anomalies: Anomaly[],
        historicalContext?: any
    ): Promise<any> {
        const prompt = this.buildBottleneckAnalysisPrompt(
            processedMetrics,
            statisticalBottlenecks,
            anomalies,
            historicalContext
        );

        const systemMessage = `You are an expert performance engineer analyzing API bottlenecks. 
    Provide detailed root cause analysis, impact assessment, and actionable recommendations.
    Focus on identifying the most critical performance issues and their underlying causes.`;

        const response = await this.openAIService.generateCompletion(
            prompt,
            systemMessage,
            {
                temperature: 0.3,
                maxTokens: 4000
            }
        );

        if (!response.success) {
            throw new Error(`AI analysis failed: ${response.error?.message}`);
        }

        // Parse the AI response
        const parsedResponse = AIResponseParser.sanitizeAIResponse(response.data.content);
        return JSON.parse(parsedResponse);
    }

    /**
     * Build the prompt for AI bottleneck analysis
     */
    private buildBottleneckAnalysisPrompt(
        processedMetrics: ProcessedMetrics,
        statisticalBottlenecks: Bottleneck[],
        anomalies: Anomaly[],
        historicalContext?: any
    ): string {
        return `Analyze the following API performance data to identify bottlenecks and provide comprehensive analysis:

## Performance Summary
- Total Requests: ${processedMetrics.summary.totalRequests}
- Average Latency: ${processedMetrics.summary.avgLatency}ms
- P95 Latency: ${processedMetrics.summary.p95Latency}ms
- P99 Latency: ${processedMetrics.summary.p99Latency}ms
- Average Throughput: ${processedMetrics.summary.avgThroughput} RPS
- Error Rate: ${processedMetrics.summary.errorRate}%
- Uptime: ${processedMetrics.summary.uptime}%

## Endpoint Performance Issues
${processedMetrics.endpointMetrics
                .filter(e => e.avgLatency > 500 || e.errorRate > 2)
                .map(e => `- ${e.method} ${e.endpoint}: ${e.avgLatency}ms avg latency, ${e.errorRate}% error rate, ${e.requestCount} requests`)
                .join('\n')}

## Statistical Bottlenecks Detected
${statisticalBottlenecks.map(b => `- ${b.type}: ${b.description} (Severity: ${b.severity})`).join('\n')}

## Detected Anomalies
${anomalies.map(a => `- ${a.type}: ${a.description} at ${a.timestamp} (Severity: ${a.severity})`).join('\n')}

## Resource Usage
${processedMetrics.resourceUsage ? `
- CPU Usage: ${processedMetrics.resourceUsage.avgCpuUsage}% avg, ${processedMetrics.resourceUsage.peakCpuUsage}% peak
- Memory Usage: ${(processedMetrics.resourceUsage.avgMemoryUsage / 1024).toFixed(1)}GB avg, ${(processedMetrics.resourceUsage.peakMemoryUsage / 1024).toFixed(1)}GB peak
` : 'Resource usage data not available'}

## Historical Context
${historicalContext ? JSON.stringify(historicalContext, null, 2) : 'No historical context available'}

Please provide a comprehensive bottleneck analysis in the following JSON format:

{
  "enhancedBottlenecks": [
    {
      "id": "unique_bottleneck_id",
      "type": "endpoint|database|network|cpu|memory|external_service|code_inefficiency",
      "severity": "low|medium|high|critical",
      "description": "Detailed description of the bottleneck",
      "rootCause": {
        "primaryCause": "Main cause of the bottleneck",
        "contributingFactors": ["Factor 1", "Factor 2"],
        "evidence": ["Evidence 1", "Evidence 2"],
        "confidence": 0.85
      },
      "impactAnalysis": {
        "affectedUserPercentage": 25,
        "performanceDegradation": "30% latency increase",
        "businessImpact": "Estimated $1000/day revenue impact"
      }
    }
  ],
  "correlations": [
    {
      "bottleneckIds": ["id1", "id2"],
      "correlationType": "causal|temporal|resource_contention",
      "strength": 0.8,
      "description": "How these bottlenecks are related"
    }
  ],
  "recommendations": [
    {
      "bottleneckId": "bottleneck_id",
      "priority": "immediate|high|medium|low",
      "category": "quick_fix|optimization|architectural|infrastructure",
      "title": "Recommendation title",
      "description": "Detailed recommendation",
      "implementation": {
        "effort": "low|medium|high",
        "timeEstimate": "2 hours",
        "steps": ["Step 1", "Step 2"],
        "codeExamples": ["code example if applicable"]
      },
      "expectedImpact": {
        "latencyImprovement": "50% reduction",
        "throughputImprovement": "2x increase",
        "errorReduction": "90% fewer errors"
      }
    }
  ],
  "overallAssessment": {
    "criticalIssueCount": 2,
    "systemHealthScore": 65,
    "immediateActionRequired": true,
    "estimatedFixTime": "1-2 weeks",
    "riskLevel": "high"
  }
}`;
    }

    /**
     * Combine statistical and AI analyses
     */
    private combineAnalyses(statisticalBottlenecks: Bottleneck[], aiAnalysis: any): BottleneckAnalysis {
        // Merge statistical bottlenecks with AI-enhanced analysis
        const enhancedBottlenecks = statisticalBottlenecks.map(statBottleneck => {
            const aiEnhancement = aiAnalysis.enhancedBottlenecks?.find(
                (ai: any) => ai.id === statBottleneck.id || ai.type === statBottleneck.type
            );

            if (aiEnhancement) {
                return {
                    ...statBottleneck,
                    description: aiEnhancement.description || statBottleneck.description,
                    severity: aiEnhancement.severity || statBottleneck.severity,
                    confidence: Math.max(statBottleneck.confidence, aiEnhancement.rootCause?.confidence || 0)
                };
            }

            return statBottleneck;
        });

        // Add any additional bottlenecks identified by AI
        const additionalBottlenecks = aiAnalysis.enhancedBottlenecks?.filter(
            (ai: any) => !statisticalBottlenecks.some(stat => stat.id === ai.id || stat.type === ai.type)
        ) || [];

        const allBottlenecks = [...enhancedBottlenecks, ...additionalBottlenecks];

        // Create root cause analyses
        const rootCauseAnalyses: RootCauseAnalysis[] = aiAnalysis.enhancedBottlenecks?.map((ai: any) => ({
            bottleneckId: ai.id,
            primaryCause: ai.rootCause?.primaryCause || 'Unknown',
            contributingFactors: ai.rootCause?.contributingFactors || [],
            evidence: ai.rootCause?.evidence || [],
            confidence: ai.rootCause?.confidence || 0.5,
            investigationSteps: ai.rootCause?.investigationSteps || []
        })) || [];

        // Create impact assessment
        const impactAssessment: ImpactAssessment = {
            overallImpact: aiAnalysis.overallAssessment?.riskLevel || 'medium',
            affectedUserPercentage: this.calculateAffectedUserPercentage(allBottlenecks),
            performanceDegradation: {
                latencyIncrease: this.calculateLatencyIncrease(allBottlenecks),
                throughputDecrease: this.calculateThroughputDecrease(allBottlenecks),
                errorRateIncrease: this.calculateErrorRateIncrease(allBottlenecks)
            },
            businessImpact: {
                estimatedRevenueImpact: aiAnalysis.overallAssessment?.estimatedRevenueImpact || 'Unknown',
                userExperienceImpact: this.assessUserExperienceImpact(allBottlenecks),
                slaViolations: this.identifySLAViolations(allBottlenecks)
            }
        };

        return {
            bottlenecks: allBottlenecks,
            rootCauseAnalysis: rootCauseAnalyses,
            impactAssessment,
            correlations: aiAnalysis.correlations || [],
            recommendations: aiAnalysis.recommendations || []
        };
    }

    /**
     * Create fallback analysis when AI analysis fails
     */
    private createFallbackAnalysis(processedMetrics: ProcessedMetrics): BottleneckAnalysis {
        const statisticalBottlenecks = this.identifyStatisticalBottlenecks(processedMetrics);

        return {
            bottlenecks: statisticalBottlenecks,
            rootCauseAnalysis: statisticalBottlenecks.map(b => ({
                bottleneckId: b.id,
                primaryCause: 'Statistical analysis only - detailed root cause analysis unavailable',
                contributingFactors: [],
                evidence: [`${b.metrics.primaryMetric}: ${b.metrics.value} (threshold: ${b.metrics.threshold})`],
                confidence: b.confidence,
                investigationSteps: ['Review application logs', 'Check resource utilization', 'Analyze database queries']
            })),
            impactAssessment: {
                overallImpact: statisticalBottlenecks.some(b => b.severity === 'critical') ? 'critical' : 'medium',
                affectedUserPercentage: this.calculateAffectedUserPercentage(statisticalBottlenecks),
                performanceDegradation: {
                    latencyIncrease: this.calculateLatencyIncrease(statisticalBottlenecks),
                    throughputDecrease: this.calculateThroughputDecrease(statisticalBottlenecks),
                    errorRateIncrease: this.calculateErrorRateIncrease(statisticalBottlenecks)
                },
                businessImpact: {
                    estimatedRevenueImpact: 'Analysis unavailable',
                    userExperienceImpact: this.assessUserExperienceImpact(statisticalBottlenecks),
                    slaViolations: this.identifySLAViolations(statisticalBottlenecks)
                }
            },
            correlations: [],
            recommendations: this.generateBasicRecommendations(statisticalBottlenecks)
        };
    }

    // Helper methods for impact calculations
    private calculateAffectedUserPercentage(bottlenecks: Bottleneck[]): number {
        // Estimate based on error rates and endpoint usage
        const errorBottlenecks = bottlenecks.filter(b => b.type === 'endpoint' && b.metrics.primaryMetric === 'errorRate');
        if (errorBottlenecks.length === 0) return 0;

        const avgErrorRate = errorBottlenecks.reduce((sum, b) => sum + b.metrics.value, 0) / errorBottlenecks.length;
        return Math.min(avgErrorRate, 100);
    }

    private calculateLatencyIncrease(bottlenecks: Bottleneck[]): number {
        const latencyBottlenecks = bottlenecks.filter(b => b.metrics.primaryMetric === 'avgLatency');
        if (latencyBottlenecks.length === 0) return 0;

        return latencyBottlenecks.reduce((sum, b) => sum + b.metrics.percentageAboveThreshold, 0) / latencyBottlenecks.length;
    }

    private calculateThroughputDecrease(bottlenecks: Bottleneck[]): number {
        // Estimate throughput impact based on latency and error bottlenecks
        const impactingBottlenecks = bottlenecks.filter(b =>
            b.metrics.primaryMetric === 'avgLatency' || b.metrics.primaryMetric === 'errorRate'
        );

        if (impactingBottlenecks.length === 0) return 0;

        const avgImpact = impactingBottlenecks.reduce((sum, b) => sum + b.metrics.percentageAboveThreshold, 0) / impactingBottlenecks.length;
        return Math.min(avgImpact * 0.5, 50); // Estimate 50% of latency/error impact affects throughput
    }

    private calculateErrorRateIncrease(bottlenecks: Bottleneck[]): number {
        const errorBottlenecks = bottlenecks.filter(b => b.metrics.primaryMetric === 'errorRate');
        if (errorBottlenecks.length === 0) return 0;

        return errorBottlenecks.reduce((sum, b) => sum + b.metrics.percentageAboveThreshold, 0) / errorBottlenecks.length;
    }

    private assessUserExperienceImpact(bottlenecks: Bottleneck[]): string {
        const criticalCount = bottlenecks.filter(b => b.severity === 'critical').length;
        const highCount = bottlenecks.filter(b => b.severity === 'high').length;

        if (criticalCount > 0) return 'Severe user experience degradation expected';
        if (highCount > 2) return 'Significant user experience impact';
        if (highCount > 0) return 'Moderate user experience impact';
        return 'Minimal user experience impact';
    }

    private identifySLAViolations(bottlenecks: Bottleneck[]): string[] {
        const violations: string[] = [];

        bottlenecks.forEach(bottleneck => {
            if (bottleneck.type === 'endpoint' && bottleneck.metrics.primaryMetric === 'avgLatency' && bottleneck.metrics.value > 2000) {
                violations.push(`Latency SLA violation: ${bottleneck.metrics.value}ms > 2000ms threshold`);
            }
            if (bottleneck.type === 'endpoint' && bottleneck.metrics.primaryMetric === 'errorRate' && bottleneck.metrics.value > 1) {
                violations.push(`Error rate SLA violation: ${bottleneck.metrics.value}% > 1% threshold`);
            }
        });

        return violations;
    }

    private generateBasicRecommendations(bottlenecks: Bottleneck[]): BottleneckRecommendation[] {
        return bottlenecks.map(bottleneck => ({
            bottleneckId: bottleneck.id,
            priority: bottleneck.severity === 'critical' ? 'immediate' : bottleneck.severity === 'high' ? 'high' : 'medium',
            category: 'optimization',
            title: `Address ${bottleneck.type} bottleneck`,
            description: `Investigate and resolve ${bottleneck.description}`,
            implementation: {
                effort: 'medium',
                timeEstimate: '1-2 days',
                steps: [
                    'Investigate root cause',
                    'Implement fix',
                    'Test solution',
                    'Monitor results'
                ]
            },
            expectedImpact: {
                latencyImprovement: 'TBD',
                throughputImprovement: 'TBD',
                errorReduction: 'TBD'
            }
        }));
    }
}