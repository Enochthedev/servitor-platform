import { ProcessedMetrics, Recommendation, AIServiceResponse } from '../types/analysis';
import { BottleneckAnalysis } from './BottleneckAnalyzer';
import { OpenAIService } from './OpenAIService';
import { PromptTemplates } from '../prompts/PromptTemplates';
import { AIResponseParser } from './AIResponseParser';
import { logger } from '../utils/logger';

export interface OptimizationContext {
    technologyStack?: {
        backend: string; // 'nodejs', 'python', 'go', 'java', etc.
        framework: string; // 'express', 'fastapi', 'gin', 'spring', etc.
        database: string; // 'postgresql', 'mysql', 'mongodb', etc.
        cache: string; // 'redis', 'memcached', etc.
        infrastructure: string; // 'aws', 'gcp', 'azure', 'on-premise'
    };
    constraints?: {
        budget: 'low' | 'medium' | 'high';
        timeframe: 'immediate' | 'short_term' | 'long_term';
        teamSize: number;
        skillLevel: 'junior' | 'mid' | 'senior';
    };
    businessContext?: {
        industry: string;
        userBase: number;
        criticalEndpoints: string[];
        slaRequirements: {
            latency: number;
            uptime: number;
            errorRate: number;
        };
    };
}

export interface OptimizationRecommendation extends Recommendation {
    costBenefit: {
        implementationCost: string;
        expectedSavings: string;
        roi: string;
        paybackPeriod: string;
    };
    riskAssessment: {
        level: 'low' | 'medium' | 'high';
        factors: string[];
        mitigationStrategies: string[];
    };
    dependencies: string[];
    alternatives: Array<{
        title: string;
        description: string;
        tradeoffs: string[];
    }>;
    successMetrics: string[];
    rollbackPlan: string;
}

export interface OptimizationPlan {
    executiveSummary: string;
    quickWins: OptimizationRecommendation[];
    shortTermOptimizations: OptimizationRecommendation[];
    longTermStrategies: OptimizationRecommendation[];
    architecturalRecommendations: OptimizationRecommendation[];
    prioritizedRoadmap: {
        phase: string;
        duration: string;
        recommendations: string[];
        expectedOutcomes: string[];
    }[];
    totalEstimatedImpact: {
        latencyImprovement: string;
        throughputIncrease: string;
        errorReduction: string;
        costSavings: string;
    };
}

export class OptimizationRecommendationEngine {
    private openAIService: OpenAIService;

    constructor(openAIService: OpenAIService) {
        this.openAIService = openAIService;
    }

    /**
     * Generate comprehensive optimization recommendations
     */
    async generateOptimizationPlan(
        processedMetrics: ProcessedMetrics,
        bottleneckAnalysis: BottleneckAnalysis,
        context: OptimizationContext = {}
    ): Promise<OptimizationPlan> {
        try {
            logger.info('Generating optimization recommendations', {
                projectId: processedMetrics.projectId,
                bottleneckCount: bottleneckAnalysis.bottlenecks.length,
                technologyStack: context.technologyStack?.backend
            });

            // Generate AI-powered recommendations
            const aiRecommendations = await this.generateAIRecommendations(
                processedMetrics,
                bottleneckAnalysis,
                context
            );

            // Generate rule-based recommendations
            const ruleBasedRecommendations = this.generateRuleBasedRecommendations(
                processedMetrics,
                bottleneckAnalysis,
                context
            );

            // Combine and prioritize recommendations
            const optimizationPlan = this.createOptimizationPlan(
                aiRecommendations,
                ruleBasedRecommendations,
                context
            );

            logger.info('Optimization plan generated', {
                projectId: processedMetrics.projectId,
                quickWinCount: optimizationPlan.quickWins.length,
                shortTermCount: optimizationPlan.shortTermOptimizations.length,
                longTermCount: optimizationPlan.longTermStrategies.length
            });

            return optimizationPlan;

        } catch (error: any) {
            logger.error('Failed to generate optimization recommendations', {
                error: error.message,
                projectId: processedMetrics.projectId
            });

            // Return fallback recommendations
            return this.createFallbackOptimizationPlan(processedMetrics, bottleneckAnalysis, context);
        }
    }

    /**
     * Generate AI-powered optimization recommendations
     */
    private async generateAIRecommendations(
        processedMetrics: ProcessedMetrics,
        bottleneckAnalysis: BottleneckAnalysis,
        context: OptimizationContext
    ): Promise<any> {
        const template = PromptTemplates.getTemplate('optimization_recommendations_v1');
        if (!template) {
            throw new Error('Optimization recommendations template not found');
        }

        const variables = {
            performance_analysis: this.formatPerformanceAnalysis(processedMetrics),
            security_analysis: 'Not available in this context',
            stack_info: this.formatStackInfo(context.technologyStack),
            architecture_info: this.formatArchitectureInfo(context),
            resource_constraints: this.formatResourceConstraints(context.constraints),
            bottleneck_analysis: this.formatBottleneckAnalysis(bottleneckAnalysis),
            business_context: this.formatBusinessContext(context.businessContext)
        };

        const prompt = PromptTemplates.renderTemplate(template, variables);

        const systemMessage = `You are an expert performance optimization consultant with deep knowledge of modern web architectures, databases, and cloud infrastructure. 
    Provide specific, actionable, and prioritized optimization recommendations based on the performance data and bottleneck analysis.
    Consider the technology stack, constraints, and business context when making recommendations.
    Focus on practical solutions that deliver measurable improvements.`;

        const response = await this.openAIService.generateCompletion(
            prompt,
            systemMessage,
            {
                temperature: 0.3,
                maxTokens: 4000
            }
        );

        if (!response.success) {
            throw new Error(`AI recommendation generation failed: ${response.error?.message}`);
        }

        const parsedResponse = AIResponseParser.sanitizeAIResponse(response.data.content);
        return JSON.parse(parsedResponse);
    }

    /**
     * Generate rule-based optimization recommendations
     */
    private generateRuleBasedRecommendations(
        processedMetrics: ProcessedMetrics,
        bottleneckAnalysis: BottleneckAnalysis,
        context: OptimizationContext
    ): OptimizationRecommendation[] {
        const recommendations: OptimizationRecommendation[] = [];

        // Database optimization recommendations
        if (this.hasSlowEndpoints(processedMetrics)) {
            recommendations.push(this.createDatabaseOptimizationRecommendation(processedMetrics, context));
        }

        // Caching recommendations
        if (this.shouldImplementCaching(processedMetrics)) {
            recommendations.push(this.createCachingRecommendation(processedMetrics, context));
        }

        // Connection pooling recommendations
        if (this.needsConnectionPooling(processedMetrics, context)) {
            recommendations.push(this.createConnectionPoolingRecommendation(context));
        }

        // Load balancing recommendations
        if (this.needsLoadBalancing(processedMetrics)) {
            recommendations.push(this.createLoadBalancingRecommendation(processedMetrics, context));
        }

        // Error handling improvements
        if (this.hasHighErrorRates(processedMetrics)) {
            recommendations.push(this.createErrorHandlingRecommendation(processedMetrics, context));
        }

        // Resource optimization recommendations
        if (bottleneckAnalysis.bottlenecks.some(b => b.type === 'cpu' || b.type === 'memory')) {
            recommendations.push(this.createResourceOptimizationRecommendation(bottleneckAnalysis, context));
        }

        return recommendations;
    }

    /**
     * Create comprehensive optimization plan
     */
    private createOptimizationPlan(
        aiRecommendations: any,
        ruleBasedRecommendations: OptimizationRecommendation[],
        context: OptimizationContext
    ): OptimizationPlan {
        // Combine AI and rule-based recommendations
        const allRecommendations = [
            ...(aiRecommendations.prioritizedRecommendations || []),
            ...ruleBasedRecommendations
        ];

        // Categorize recommendations
        const quickWins = allRecommendations.filter(r =>
            r.implementation?.difficulty <= 2 &&
            (r.implementation?.estimatedTimeHours || 0) <= 8
        );

        const shortTermOptimizations = allRecommendations.filter(r =>
            r.implementation?.difficulty <= 3 &&
            (r.implementation?.estimatedTimeHours || 0) <= 40 &&
            !quickWins.includes(r)
        );

        const longTermStrategies = allRecommendations.filter(r =>
            !quickWins.includes(r) && !shortTermOptimizations.includes(r)
        );

        const architecturalRecommendations = allRecommendations.filter(r =>
            r.category === 'architectural'
        );

        return {
            executiveSummary: aiRecommendations.executiveSummary || this.generateExecutiveSummary(allRecommendations),
            quickWins,
            shortTermOptimizations,
            longTermStrategies,
            architecturalRecommendations,
            prioritizedRoadmap: this.createPrioritizedRoadmap(allRecommendations, context),
            totalEstimatedImpact: this.calculateTotalImpact(allRecommendations)
        };
    }

    /**
     * Create fallback optimization plan when AI fails
     */
    private createFallbackOptimizationPlan(
        processedMetrics: ProcessedMetrics,
        bottleneckAnalysis: BottleneckAnalysis,
        context: OptimizationContext
    ): OptimizationPlan {
        const ruleBasedRecommendations = this.generateRuleBasedRecommendations(
            processedMetrics,
            bottleneckAnalysis,
            context
        );

        return {
            executiveSummary: 'Basic optimization recommendations based on performance analysis. Detailed AI analysis unavailable.',
            quickWins: ruleBasedRecommendations.filter(r => r.implementation.difficulty <= 2),
            shortTermOptimizations: ruleBasedRecommendations.filter(r => r.implementation.difficulty === 3),
            longTermStrategies: ruleBasedRecommendations.filter(r => r.implementation.difficulty >= 4),
            architecturalRecommendations: ruleBasedRecommendations.filter(r => r.category === 'architectural'),
            prioritizedRoadmap: this.createPrioritizedRoadmap(ruleBasedRecommendations, context),
            totalEstimatedImpact: this.calculateTotalImpact(ruleBasedRecommendations)
        };
    }

    // Helper methods for rule-based recommendations
    private hasSlowEndpoints(processedMetrics: ProcessedMetrics): boolean {
        return processedMetrics.endpointMetrics.some(e => e.avgLatency > 1000);
    }

    private shouldImplementCaching(processedMetrics: ProcessedMetrics): boolean {
        return processedMetrics.summary.avgLatency > 500 && processedMetrics.summary.avgThroughput > 10;
    }

    private needsConnectionPooling(processedMetrics: ProcessedMetrics, context: OptimizationContext): boolean {
        return processedMetrics.summary.avgThroughput > 50 &&
            context.technologyStack?.backend === 'nodejs';
    }

    private needsLoadBalancing(processedMetrics: ProcessedMetrics): boolean {
        return processedMetrics.summary.peakThroughput > 100;
    }

    private hasHighErrorRates(processedMetrics: ProcessedMetrics): boolean {
        return processedMetrics.summary.errorRate > 2;
    }

    // Recommendation creation methods
    private createDatabaseOptimizationRecommendation(
        processedMetrics: ProcessedMetrics,
        context: OptimizationContext
    ): OptimizationRecommendation {
        const slowestEndpoint = processedMetrics.endpointMetrics
            .sort((a, b) => b.avgLatency - a.avgLatency)[0];

        return {
            id: 'db_optimization_001',
            title: 'Optimize Database Queries',
            description: 'Improve database query performance through indexing, query optimization, and connection management',
            category: 'performance',
            priority: 'high',
            impact: {
                description: 'Reduce database query latency and improve overall API response times',
                estimatedImprovement: '40-60% latency reduction',
                metrics: ['latency', 'throughput']
            },
            implementation: {
                difficulty: 3,
                estimatedTimeHours: 16,
                steps: [
                    'Analyze slow queries using database logs',
                    'Add appropriate indexes for frequently queried columns',
                    'Optimize N+1 query patterns',
                    'Implement query result caching',
                    'Set up connection pooling'
                ],
                codeExamples: [
                    'CREATE INDEX idx_user_email ON users(email);',
                    'SELECT * FROM users WHERE email = $1 LIMIT 1;'
                ]
            },
            tags: ['database', 'performance', 'indexing'],
            costBenefit: {
                implementationCost: '$2,000-4,000',
                expectedSavings: '$1,000/month in reduced server costs',
                roi: '300%',
                paybackPeriod: '2-4 months'
            },
            riskAssessment: {
                level: 'medium',
                factors: ['Database schema changes', 'Potential query plan changes'],
                mitigationStrategies: ['Test in staging environment', 'Gradual rollout', 'Monitor query performance']
            },
            dependencies: ['Database access', 'Query analysis tools'],
            alternatives: [
                {
                    title: 'Database read replicas',
                    description: 'Distribute read queries across multiple database instances',
                    tradeoffs: ['Higher infrastructure cost', 'Eventual consistency']
                }
            ],
            successMetrics: [
                'Average query time < 50ms',
                'P95 endpoint latency < 500ms',
                'Database CPU usage < 70%'
            ],
            rollbackPlan: 'Remove new indexes and revert to original queries if performance degrades'
        };
    }

    private createCachingRecommendation(
        processedMetrics: ProcessedMetrics,
        context: OptimizationContext
    ): OptimizationRecommendation {
        return {
            id: 'caching_001',
            title: 'Implement Redis Caching Layer',
            description: 'Add Redis caching for frequently accessed data to reduce database load and improve response times',
            category: 'performance',
            priority: 'high',
            impact: {
                description: 'Significantly reduce database queries and improve response times for cached data',
                estimatedImprovement: '70-80% latency reduction for cached endpoints',
                metrics: ['latency', 'throughput', 'database_load']
            },
            implementation: {
                difficulty: 2,
                estimatedTimeHours: 12,
                steps: [
                    'Set up Redis instance',
                    'Implement caching middleware',
                    'Identify cacheable endpoints',
                    'Add cache invalidation logic',
                    'Monitor cache hit rates'
                ],
                codeExamples: [
                    'const redis = require("redis"); const client = redis.createClient();',
                    'app.use("/api/users", cacheMiddleware(300)); // 5 minute cache'
                ]
            },
            tags: ['caching', 'redis', 'performance'],
            costBenefit: {
                implementationCost: '$1,000-2,000',
                expectedSavings: '$500/month in database costs',
                roi: '250%',
                paybackPeriod: '2-4 months'
            },
            riskAssessment: {
                level: 'low',
                factors: ['Cache invalidation complexity', 'Additional infrastructure dependency'],
                mitigationStrategies: ['Implement proper cache invalidation', 'Set up Redis monitoring', 'Use cache-aside pattern']
            },
            dependencies: ['Redis infrastructure', 'Application code changes'],
            alternatives: [
                {
                    title: 'In-memory caching',
                    description: 'Use application-level memory caching',
                    tradeoffs: ['Limited by server memory', 'Not shared across instances']
                }
            ],
            successMetrics: [
                'Cache hit rate > 80%',
                'Cached endpoint latency < 100ms',
                'Database query reduction > 60%'
            ],
            rollbackPlan: 'Disable caching middleware and route requests directly to database'
        };
    }

    private createConnectionPoolingRecommendation(context: OptimizationContext): OptimizationRecommendation {
        return {
            id: 'connection_pooling_001',
            title: 'Implement Database Connection Pooling',
            description: 'Set up connection pooling to efficiently manage database connections and reduce connection overhead',
            category: 'performance',
            priority: 'medium',
            impact: {
                description: 'Reduce connection establishment overhead and improve database resource utilization',
                estimatedImprovement: '20-30% latency reduction under load',
                metrics: ['latency', 'database_connections', 'resource_usage']
            },
            implementation: {
                difficulty: 2,
                estimatedTimeHours: 8,
                steps: [
                    'Choose appropriate connection pooling library',
                    'Configure pool size based on expected load',
                    'Implement connection health checks',
                    'Add connection pool monitoring',
                    'Test under various load conditions'
                ],
                codeExamples: [
                    'const { Pool } = require("pg"); const pool = new Pool({ max: 20, idleTimeoutMillis: 30000 });'
                ]
            },
            tags: ['database', 'connections', 'pooling'],
            costBenefit: {
                implementationCost: '$500-1,000',
                expectedSavings: '$300/month in reduced connection overhead',
                roi: '360%',
                paybackPeriod: '2-3 months'
            },
            riskAssessment: {
                level: 'low',
                factors: ['Pool exhaustion under high load'],
                mitigationStrategies: ['Monitor pool usage', 'Implement proper error handling', 'Set appropriate timeouts']
            },
            dependencies: ['Database driver updates'],
            alternatives: [
                {
                    title: 'Database proxy',
                    description: 'Use external connection pooling proxy like PgBouncer',
                    tradeoffs: ['Additional infrastructure component', 'More complex setup']
                }
            ],
            successMetrics: [
                'Connection establishment time < 10ms',
                'Pool utilization 60-80%',
                'Zero connection timeout errors'
            ],
            rollbackPlan: 'Revert to direct database connections without pooling'
        };
    }

    private createLoadBalancingRecommendation(
        processedMetrics: ProcessedMetrics,
        context: OptimizationContext
    ): OptimizationRecommendation {
        return {
            id: 'load_balancing_001',
            title: 'Implement Load Balancing',
            description: 'Set up load balancing to distribute traffic across multiple application instances',
            category: 'scalability',
            priority: 'medium',
            impact: {
                description: 'Improve system reliability and handle higher traffic loads',
                estimatedImprovement: '2-3x throughput capacity increase',
                metrics: ['throughput', 'availability', 'response_time']
            },
            implementation: {
                difficulty: 4,
                estimatedTimeHours: 24,
                steps: [
                    'Set up multiple application instances',
                    'Configure load balancer (nginx/HAProxy/ALB)',
                    'Implement health checks',
                    'Configure session management',
                    'Test failover scenarios'
                ],
                codeExamples: [
                    'upstream backend { server app1:3000; server app2:3000; server app3:3000; }'
                ]
            },
            tags: ['load-balancing', 'scalability', 'availability'],
            costBenefit: {
                implementationCost: '$3,000-5,000',
                expectedSavings: '$2,000/month in improved uptime',
                roi: '200%',
                paybackPeriod: '2-3 months'
            },
            riskAssessment: {
                level: 'medium',
                factors: ['Increased infrastructure complexity', 'Session management challenges'],
                mitigationStrategies: ['Implement proper health checks', 'Use stateless design', 'Monitor all instances']
            },
            dependencies: ['Multiple server instances', 'Load balancer infrastructure'],
            alternatives: [
                {
                    title: 'Auto-scaling',
                    description: 'Use cloud auto-scaling instead of fixed load balancing',
                    tradeoffs: ['More complex configuration', 'Variable costs']
                }
            ],
            successMetrics: [
                'Zero single points of failure',
                'Load distributed evenly across instances',
                'Automatic failover working'
            ],
            rollbackPlan: 'Route all traffic to single instance temporarily'
        };
    }

    private createErrorHandlingRecommendation(
        processedMetrics: ProcessedMetrics,
        context: OptimizationContext
    ): OptimizationRecommendation {
        return {
            id: 'error_handling_001',
            title: 'Improve Error Handling and Circuit Breakers',
            description: 'Implement robust error handling, retry logic, and circuit breakers to improve system resilience',
            category: 'reliability',
            priority: 'high',
            impact: {
                description: 'Reduce error rates and improve system stability under failure conditions',
                estimatedImprovement: '60-80% error rate reduction',
                metrics: ['error_rate', 'availability', 'user_experience']
            },
            implementation: {
                difficulty: 3,
                estimatedTimeHours: 20,
                steps: [
                    'Implement circuit breaker pattern',
                    'Add exponential backoff retry logic',
                    'Improve error logging and monitoring',
                    'Add graceful degradation for non-critical features',
                    'Implement timeout handling'
                ],
                codeExamples: [
                    'const CircuitBreaker = require("opossum"); const breaker = new CircuitBreaker(apiCall, { timeout: 3000 });'
                ]
            },
            tags: ['error-handling', 'circuit-breaker', 'reliability'],
            costBenefit: {
                implementationCost: '$2,000-3,000',
                expectedSavings: '$1,500/month in reduced downtime costs',
                roi: '300%',
                paybackPeriod: '2 months'
            },
            riskAssessment: {
                level: 'low',
                factors: ['Potential for false circuit breaker trips'],
                mitigationStrategies: ['Careful threshold tuning', 'Comprehensive testing', 'Monitoring and alerting']
            },
            dependencies: ['Error monitoring tools', 'Application code changes'],
            alternatives: [
                {
                    title: 'Service mesh',
                    description: 'Use service mesh for automatic retry and circuit breaking',
                    tradeoffs: ['Higher infrastructure complexity', 'Learning curve']
                }
            ],
            successMetrics: [
                'Error rate < 1%',
                'Mean time to recovery < 5 minutes',
                'Zero cascading failures'
            ],
            rollbackPlan: 'Disable circuit breakers and revert to original error handling'
        };
    }

    private createResourceOptimizationRecommendation(
        bottleneckAnalysis: BottleneckAnalysis,
        context: OptimizationContext
    ): OptimizationRecommendation {
        const resourceBottlenecks = bottleneckAnalysis.bottlenecks.filter(b => b.type === 'cpu' || b.type === 'memory');
        const primaryBottleneck = resourceBottlenecks[0];

        return {
            id: 'resource_optimization_001',
            title: `Optimize ${primaryBottleneck.type.toUpperCase()} Usage`,
            description: `Address high ${primaryBottleneck.type} usage through code optimization and resource management`,
            category: 'performance',
            priority: primaryBottleneck.severity === 'critical' ? 'critical' : 'high',
            impact: {
                description: `Reduce ${primaryBottleneck.type} usage and improve system stability`,
                estimatedImprovement: `30-50% ${primaryBottleneck.type} usage reduction`,
                metrics: ['resource_usage', 'stability', 'cost']
            },
            implementation: {
                difficulty: 3,
                estimatedTimeHours: 16,
                steps: [
                    `Profile ${primaryBottleneck.type} usage patterns`,
                    'Identify resource-intensive operations',
                    'Optimize algorithms and data structures',
                    'Implement resource monitoring',
                    'Add resource usage alerts'
                ]
            },
            tags: ['resource-optimization', primaryBottleneck.type, 'performance'],
            costBenefit: {
                implementationCost: '$1,500-3,000',
                expectedSavings: '$800/month in reduced infrastructure costs',
                roi: '200%',
                paybackPeriod: '2-4 months'
            },
            riskAssessment: {
                level: 'medium',
                factors: ['Code changes may introduce bugs', 'Performance optimization complexity'],
                mitigationStrategies: ['Thorough testing', 'Gradual rollout', 'Performance monitoring']
            },
            dependencies: ['Profiling tools', 'Performance testing environment'],
            alternatives: [
                {
                    title: 'Vertical scaling',
                    description: 'Increase server resources instead of optimizing code',
                    tradeoffs: ['Higher ongoing costs', 'Temporary solution']
                }
            ],
            successMetrics: [
                `${primaryBottleneck.type} usage < 70%`,
                'No resource-related errors',
                'Stable performance under load'
            ],
            rollbackPlan: 'Revert code changes and scale up resources temporarily'
        };
    }

    // Formatting helper methods
    private formatPerformanceAnalysis(processedMetrics: ProcessedMetrics): string {
        return JSON.stringify({
            summary: processedMetrics.summary,
            slowestEndpoints: processedMetrics.endpointMetrics
                .sort((a, b) => b.avgLatency - a.avgLatency)
                .slice(0, 5),
            resourceUsage: processedMetrics.resourceUsage
        }, null, 2);
    }

    private formatStackInfo(stack?: OptimizationContext['technologyStack']): string {
        if (!stack) return 'Technology stack information not provided';
        return JSON.stringify(stack, null, 2);
    }

    private formatArchitectureInfo(context: OptimizationContext): string {
        return JSON.stringify({
            infrastructure: context.technologyStack?.infrastructure || 'Unknown',
            constraints: context.constraints || {}
        }, null, 2);
    }

    private formatResourceConstraints(constraints?: OptimizationContext['constraints']): string {
        if (!constraints) return 'No resource constraints specified';
        return JSON.stringify(constraints, null, 2);
    }

    private formatBottleneckAnalysis(bottleneckAnalysis: BottleneckAnalysis): string {
        return JSON.stringify({
            bottleneckCount: bottleneckAnalysis.bottlenecks.length,
            criticalBottlenecks: bottleneckAnalysis.bottlenecks.filter(b => b.severity === 'critical'),
            impactAssessment: bottleneckAnalysis.impactAssessment
        }, null, 2);
    }

    private formatBusinessContext(businessContext?: OptimizationContext['businessContext']): string {
        if (!businessContext) return 'Business context not provided';
        return JSON.stringify(businessContext, null, 2);
    }

    private generateExecutiveSummary(recommendations: OptimizationRecommendation[]): string {
        const criticalCount = recommendations.filter(r => r.priority === 'critical').length;
        const highCount = recommendations.filter(r => r.priority === 'high').length;

        return `Performance analysis identified ${recommendations.length} optimization opportunities, including ${criticalCount} critical and ${highCount} high-priority recommendations. Focus on quick wins and database optimizations for immediate impact.`;
    }

    private createPrioritizedRoadmap(
        recommendations: OptimizationRecommendation[],
        context: OptimizationContext
    ): OptimizationPlan['prioritizedRoadmap'] {
        const timeframe = context.constraints?.timeframe || 'short_term';

        if (timeframe === 'immediate') {
            return [
                {
                    phase: 'Immediate Actions (1-2 weeks)',
                    duration: '2 weeks',
                    recommendations: recommendations
                        .filter(r => r.priority === 'critical' || r.implementation.difficulty <= 2)
                        .map(r => r.title),
                    expectedOutcomes: ['Stabilize critical issues', 'Quick performance gains']
                }
            ];
        }

        return [
            {
                phase: 'Phase 1: Quick Wins (1-4 weeks)',
                duration: '4 weeks',
                recommendations: recommendations
                    .filter(r => r.implementation.difficulty <= 2)
                    .map(r => r.title),
                expectedOutcomes: ['Immediate performance improvements', 'Low-risk optimizations']
            },
            {
                phase: 'Phase 2: Core Optimizations (1-3 months)',
                duration: '3 months',
                recommendations: recommendations
                    .filter(r => r.implementation.difficulty === 3)
                    .map(r => r.title),
                expectedOutcomes: ['Significant performance gains', 'Infrastructure improvements']
            },
            {
                phase: 'Phase 3: Strategic Changes (3-6 months)',
                duration: '6 months',
                recommendations: recommendations
                    .filter(r => r.implementation.difficulty >= 4)
                    .map(r => r.title),
                expectedOutcomes: ['Architectural improvements', 'Long-term scalability']
            }
        ];
    }

    private calculateTotalImpact(recommendations: OptimizationRecommendation[]): OptimizationPlan['totalEstimatedImpact'] {
        // This is a simplified calculation - in practice, you'd need more sophisticated modeling
        const latencyImprovements = recommendations
            .map(r => r.impact.estimatedImprovement)
            .filter(i => i.includes('latency'))
            .length;

        return {
            latencyImprovement: `${Math.min(latencyImprovements * 20, 80)}% potential reduction`,
            throughputIncrease: `${Math.min(recommendations.length * 15, 200)}% potential increase`,
            errorReduction: `${Math.min(recommendations.filter(r => r.category === 'reliability').length * 30, 90)}% potential reduction`,
            costSavings: `$${recommendations.length * 500}-${recommendations.length * 1500}/month estimated`
        };
    }
}