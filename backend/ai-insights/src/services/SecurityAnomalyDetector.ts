import { SecurityFinding } from '../types/analysis';
import { logger } from '../utils/logger';

export interface AnomalyDetectionConfig {
    sensitivityLevel: 'low' | 'medium' | 'high';
    minimumDataPoints: number;
    confidenceThreshold: number;
    enableStatisticalDetection: boolean;
    enablePatternDetection: boolean;
    enableMLDetection: boolean;
}

export interface DetectedAnomaly {
    id: string;
    type: 'statistical' | 'pattern' | 'ml';
    category: 'severity_spike' | 'category_shift' | 'endpoint_concentration' | 'temporal_pattern' | 'regression';
    description: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    confidence: number;
    detectedAt: Date;
    affectedFindings: string[];
    metadata: Record<string, any>;
}

export interface AnomalyDetectionResult {
    anomalies: DetectedAnomaly[];
    summary: {
        totalAnomalies: number;
        criticalAnomalies: number;
        highConfidenceAnomalies: number;
        categories: Record<string, number>;
    };
    recommendations: string[];
}

export class SecurityAnomalyDetector {
    private config: AnomalyDetectionConfig;

    constructor(config: Partial<AnomalyDetectionConfig> = {}) {
        this.config = {
            sensitivityLevel: 'medium',
            minimumDataPoints: 5,
            confidenceThreshold: 0.7,
            enableStatisticalDetection: true,
            enablePatternDetection: true,
            enableMLDetection: false, // Disabled by default as it requires more setup
            ...config
        };
    }

    async detectAnomalies(
        currentFindings: SecurityFinding[],
        historicalFindings: SecurityFinding[][] = [],
        contextData?: {
            deployments?: Array<{ date: Date; version: string }>;
            systemEvents?: Array<{ date: Date; event: string }>;
        }
    ): Promise<AnomalyDetectionResult> {
        const startTime = Date.now();
        const anomalies: DetectedAnomaly[] = [];

        try {
            logger.info('Starting security anomaly detection', {
                currentFindingsCount: currentFindings.length,
                historicalDataPoints: historicalFindings.length,
                config: this.config
            });

            // Statistical anomaly detection
            if (this.config.enableStatisticalDetection && historicalFindings.length >= this.config.minimumDataPoints) {
                const statisticalAnomalies = this.detectStatisticalAnomalies(currentFindings, historicalFindings);
                anomalies.push(...statisticalAnomalies);
            }

            // Pattern-based anomaly detection
            if (this.config.enablePatternDetection) {
                const patternAnomalies = this.detectPatternAnomalies(currentFindings, historicalFindings);
                anomalies.push(...patternAnomalies);
            }

            // Temporal anomaly detection with context
            if (contextData) {
                const temporalAnomalies = this.detectTemporalAnomalies(currentFindings, contextData);
                anomalies.push(...temporalAnomalies);
            }

            // Regression detection
            if (historicalFindings.length > 0) {
                const regressionAnomalies = this.detectRegressions(currentFindings, historicalFindings);
                anomalies.push(...regressionAnomalies);
            }

            // Filter by confidence threshold
            const filteredAnomalies = anomalies.filter(a => a.confidence >= this.config.confidenceThreshold);

            const summary = this.generateSummary(filteredAnomalies);
            const recommendations = this.generateRecommendations(filteredAnomalies);

            const processingTime = Date.now() - startTime;
            logger.info('Anomaly detection completed', {
                totalAnomalies: filteredAnomalies.length,
                processingTimeMs: processingTime,
                criticalAnomalies: summary.criticalAnomalies
            });

            return {
                anomalies: filteredAnomalies,
                summary,
                recommendations
            };

        } catch (error: any) {
            logger.error('Anomaly detection failed', {
                error: error.message,
                processingTimeMs: Date.now() - startTime
            });

            return {
                anomalies: [],
                summary: {
                    totalAnomalies: 0,
                    criticalAnomalies: 0,
                    highConfidenceAnomalies: 0,
                    categories: {}
                },
                recommendations: ['Anomaly detection failed - manual review recommended']
            };
        }
    }

    private detectStatisticalAnomalies(
        currentFindings: SecurityFinding[],
        historicalFindings: SecurityFinding[][]
    ): DetectedAnomaly[] {
        const anomalies: DetectedAnomaly[] = [];
        const currentStats = this.calculateFindingStats(currentFindings);
        const historicalStats = historicalFindings.map(findings => this.calculateFindingStats(findings));

        // Detect severity distribution anomalies
        const severityAnomaly = this.detectSeverityDistributionAnomaly(currentStats, historicalStats);
        if (severityAnomaly) {
            anomalies.push(severityAnomaly);
        }

        // Detect total count anomalies
        const countAnomaly = this.detectCountAnomaly(currentStats, historicalStats);
        if (countAnomaly) {
            anomalies.push(countAnomaly);
        }

        // Detect category distribution anomalies
        const categoryAnomaly = this.detectCategoryDistributionAnomaly(currentStats, historicalStats);
        if (categoryAnomaly) {
            anomalies.push(categoryAnomaly);
        }

        return anomalies;
    }

    private detectPatternAnomalies(
        currentFindings: SecurityFinding[],
        historicalFindings: SecurityFinding[][]
    ): DetectedAnomaly[] {
        const anomalies: DetectedAnomaly[] = [];

        // Detect endpoint concentration anomalies
        const endpointAnomaly = this.detectEndpointConcentrationAnomaly(currentFindings);
        if (endpointAnomaly) {
            anomalies.push(endpointAnomaly);
        }

        // Detect unusual category clustering
        const clusteringAnomaly = this.detectCategoryClusteringAnomaly(currentFindings, historicalFindings);
        if (clusteringAnomaly) {
            anomalies.push(clusteringAnomaly);
        }

        // Detect new vulnerability patterns
        const newPatternAnomaly = this.detectNewVulnerabilityPatterns(currentFindings, historicalFindings);
        if (newPatternAnomaly) {
            anomalies.push(newPatternAnomaly);
        }

        return anomalies;
    }

    private detectTemporalAnomalies(
        currentFindings: SecurityFinding[],
        contextData: NonNullable<Parameters<SecurityAnomalyDetector['detectAnomalies']>[2]>
    ): DetectedAnomaly[] {
        const anomalies: DetectedAnomaly[] = [];

        // Correlate findings with deployments
        if (contextData.deployments) {
            const deploymentCorrelation = this.detectDeploymentCorrelation(currentFindings, contextData.deployments);
            if (deploymentCorrelation) {
                anomalies.push(deploymentCorrelation);
            }
        }

        // Correlate findings with system events
        if (contextData.systemEvents) {
            const eventCorrelation = this.detectSystemEventCorrelation(currentFindings, contextData.systemEvents);
            if (eventCorrelation) {
                anomalies.push(eventCorrelation);
            }
        }

        return anomalies;
    }

    private detectRegressions(
        currentFindings: SecurityFinding[],
        historicalFindings: SecurityFinding[][]
    ): DetectedAnomaly[] {
        const anomalies: DetectedAnomaly[] = [];

        if (historicalFindings.length === 0) {
            return anomalies;
        }

        // Get the most recent historical findings
        const previousFindings = historicalFindings[historicalFindings.length - 1];

        // Find previously resolved issues that have reappeared
        const currentIssueSignatures = new Set(
            currentFindings.map(f => `${f.category}:${f.endpoint}:${f.method}`)
        );

        // Look for patterns that were resolved but have returned
        const resolvedIssues = new Set<string>();
        if (historicalFindings.length >= 2) {
            const olderFindings = historicalFindings[historicalFindings.length - 2];
            const olderSignatures = new Set(
                olderFindings.map(f => `${f.category}:${f.endpoint}:${f.method}`)
            );
            const previousSignatures = new Set(
                previousFindings.map(f => `${f.category}:${f.endpoint}:${f.method}`)
            );

            // Issues that existed before but were resolved in the previous scan
            for (const signature of olderSignatures) {
                if (!previousSignatures.has(signature)) {
                    resolvedIssues.add(signature);
                }
            }
        }

        // Check for regressions
        const regressions = Array.from(currentIssueSignatures).filter(sig => resolvedIssues.has(sig));

        if (regressions.length > 0) {
            anomalies.push({
                id: `regression_${Date.now()}`,
                type: 'pattern',
                category: 'regression',
                description: `${regressions.length} previously resolved security issues have reappeared`,
                severity: regressions.length > 3 ? 'high' : 'medium',
                confidence: 0.9,
                detectedAt: new Date(),
                affectedFindings: currentFindings
                    .filter(f => regressions.includes(`${f.category}:${f.endpoint}:${f.method}`))
                    .map(f => f.id),
                metadata: {
                    regressionCount: regressions.length,
                    regressionTypes: regressions,
                    possibleCauses: [
                        'Code rollback or merge conflict',
                        'Configuration drift',
                        'Incomplete fix implementation',
                        'Missing test coverage'
                    ]
                }
            });
        }

        return anomalies;
    }

    private detectSeverityDistributionAnomaly(
        currentStats: ReturnType<SecurityAnomalyDetector['calculateFindingStats']>,
        historicalStats: ReturnType<SecurityAnomalyDetector['calculateFindingStats']>[]
    ): DetectedAnomaly | null {
        if (historicalStats.length === 0) return null;

        const avgCritical = historicalStats.reduce((sum, stats) => sum + stats.severityCount.critical, 0) / historicalStats.length;
        const avgHigh = historicalStats.reduce((sum, stats) => sum + stats.severityCount.high, 0) / historicalStats.length;

        const criticalIncrease = currentStats.severityCount.critical - avgCritical;
        const highIncrease = currentStats.severityCount.high - avgHigh;

        // Detect significant spikes in critical or high severity findings
        const criticalThreshold = this.getSensitivityThreshold('critical');
        const highThreshold = this.getSensitivityThreshold('high');

        if (criticalIncrease > criticalThreshold || highIncrease > highThreshold) {
            const severity = criticalIncrease > criticalThreshold ? 'critical' : 'high';
            const increase = criticalIncrease > criticalThreshold ? criticalIncrease : highIncrease;

            return {
                id: `severity_spike_${Date.now()}`,
                type: 'statistical',
                category: 'severity_spike',
                description: `Significant increase in ${severity} severity vulnerabilities: +${Math.round(increase)} above historical average`,
                severity: criticalIncrease > criticalThreshold ? 'critical' : 'high',
                confidence: Math.min(0.95, 0.7 + (increase / 10)),
                detectedAt: new Date(),
                affectedFindings: [], // Would need to be populated with actual finding IDs
                metadata: {
                    currentCritical: currentStats.severityCount.critical,
                    currentHigh: currentStats.severityCount.high,
                    historicalAvgCritical: avgCritical,
                    historicalAvgHigh: avgHigh,
                    increase: Math.round(increase),
                    threshold: criticalIncrease > criticalThreshold ? criticalThreshold : highThreshold
                }
            };
        }

        return null;
    }

    private detectCountAnomaly(
        currentStats: ReturnType<SecurityAnomalyDetector['calculateFindingStats']>,
        historicalStats: ReturnType<SecurityAnomalyDetector['calculateFindingStats']>[]
    ): DetectedAnomaly | null {
        if (historicalStats.length === 0) return null;

        const historicalCounts = historicalStats.map(stats => stats.total);
        const mean = historicalCounts.reduce((sum, count) => sum + count, 0) / historicalCounts.length;
        const variance = historicalCounts.reduce((sum, count) => sum + Math.pow(count - mean, 2), 0) / historicalCounts.length;
        const stdDev = Math.sqrt(variance);

        const zScore = Math.abs((currentStats.total - mean) / stdDev);
        const threshold = this.getSensitivityZScore();

        if (zScore > threshold) {
            const direction = currentStats.total > mean ? 'increase' : 'decrease';
            const severity = zScore > threshold * 1.5 ? 'high' : 'medium';

            return {
                id: `count_anomaly_${Date.now()}`,
                type: 'statistical',
                category: 'severity_spike',
                description: `Unusual ${direction} in total vulnerability count: ${currentStats.total} vs historical average of ${Math.round(mean)}`,
                severity,
                confidence: Math.min(0.95, 0.6 + (zScore / 10)),
                detectedAt: new Date(),
                affectedFindings: [],
                metadata: {
                    currentCount: currentStats.total,
                    historicalMean: Math.round(mean),
                    standardDeviation: Math.round(stdDev),
                    zScore: Math.round(zScore * 100) / 100,
                    threshold
                }
            };
        }

        return null;
    }

    private detectCategoryDistributionAnomaly(
        currentStats: ReturnType<SecurityAnomalyDetector['calculateFindingStats']>,
        historicalStats: ReturnType<SecurityAnomalyDetector['calculateFindingStats']>[]
    ): DetectedAnomaly | null {
        if (historicalStats.length === 0) return null;

        const currentCategories = new Set(Object.keys(currentStats.categoryCount));
        const historicalCategories = new Set<string>();

        historicalStats.forEach(stats => {
            Object.keys(stats.categoryCount).forEach(category => {
                historicalCategories.add(category);
            });
        });

        const newCategories = Array.from(currentCategories).filter(cat => !historicalCategories.has(cat));
        const missingCategories = Array.from(historicalCategories).filter(cat => !currentCategories.has(cat));

        if (newCategories.length > 0) {
            return {
                id: `category_shift_${Date.now()}`,
                type: 'pattern',
                category: 'category_shift',
                description: `New vulnerability categories detected: ${newCategories.join(', ')}`,
                severity: newCategories.length > 2 ? 'high' : 'medium',
                confidence: 0.8,
                detectedAt: new Date(),
                affectedFindings: [],
                metadata: {
                    newCategories,
                    missingCategories,
                    totalNewCategories: newCategories.length,
                    possibleCauses: [
                        'New attack vectors introduced',
                        'Enhanced security scanning capabilities',
                        'Changes in application architecture',
                        'Updated security testing tools'
                    ]
                }
            };
        }

        return null;
    }

    private detectEndpointConcentrationAnomaly(currentFindings: SecurityFinding[]): DetectedAnomaly | null {
        const endpointCounts = currentFindings.reduce((acc, finding) => {
            acc[finding.endpoint] = (acc[finding.endpoint] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);

        const counts = Object.values(endpointCounts);
        if (counts.length === 0) return null;

        const maxCount = Math.max(...counts);
        const avgCount = counts.reduce((sum, count) => sum + count, 0) / counts.length;
        const concentrationRatio = maxCount / avgCount;

        const threshold = this.getSensitivityThreshold('concentration');

        if (concentrationRatio > threshold && maxCount >= 3) {
            const concentratedEndpoint = Object.entries(endpointCounts)
                .find(([, count]) => count === maxCount)?.[0];

            return {
                id: `endpoint_concentration_${Date.now()}`,
                type: 'pattern',
                category: 'endpoint_concentration',
                description: `High concentration of vulnerabilities in endpoint: ${concentratedEndpoint} (${maxCount} findings, ${Math.round(concentrationRatio)}x above average)`,
                severity: maxCount > 5 ? 'high' : 'medium',
                confidence: Math.min(0.9, 0.6 + (concentrationRatio / 10)),
                detectedAt: new Date(),
                affectedFindings: currentFindings
                    .filter(f => f.endpoint === concentratedEndpoint)
                    .map(f => f.id),
                metadata: {
                    endpoint: concentratedEndpoint,
                    vulnerabilityCount: maxCount,
                    concentrationRatio: Math.round(concentrationRatio * 100) / 100,
                    averagePerEndpoint: Math.round(avgCount * 100) / 100,
                    possibleCauses: [
                        'Complex endpoint with multiple attack vectors',
                        'Insufficient input validation on this endpoint',
                        'Legacy code with accumulated security debt',
                        'High-value target for attackers'
                    ]
                }
            };
        }

        return null;
    }

    private detectCategoryClusteringAnomaly(
        currentFindings: SecurityFinding[],
        historicalFindings: SecurityFinding[][]
    ): DetectedAnomaly | null {
        const currentCategoryCounts = currentFindings.reduce((acc, finding) => {
            acc[finding.category] = (acc[finding.category] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);

        // Find categories with unusually high counts
        const suspiciousCategories = Object.entries(currentCategoryCounts)
            .filter(([, count]) => count >= 3)
            .sort(([, a], [, b]) => b - a);

        if (suspiciousCategories.length > 0) {
            const [topCategory, topCount] = suspiciousCategories[0];
            const totalFindings = currentFindings.length;
            const categoryPercentage = (topCount / totalFindings) * 100;

            if (categoryPercentage > 40) { // More than 40% of findings in one category
                return {
                    id: `category_clustering_${Date.now()}`,
                    type: 'pattern',
                    category: 'category_shift',
                    description: `Unusual clustering of ${topCategory} vulnerabilities: ${topCount} findings (${Math.round(categoryPercentage)}% of total)`,
                    severity: categoryPercentage > 60 ? 'high' : 'medium',
                    confidence: 0.75,
                    detectedAt: new Date(),
                    affectedFindings: currentFindings
                        .filter(f => f.category === topCategory)
                        .map(f => f.id),
                    metadata: {
                        category: topCategory,
                        count: topCount,
                        percentage: Math.round(categoryPercentage),
                        possibleCauses: [
                            `Systematic ${topCategory} issues across the application`,
                            'Recent changes introduced multiple similar vulnerabilities',
                            'Inadequate security controls for this vulnerability type',
                            'Targeted attack focusing on this vulnerability class'
                        ]
                    }
                };
            }
        }

        return null;
    }

    private detectNewVulnerabilityPatterns(
        currentFindings: SecurityFinding[],
        historicalFindings: SecurityFinding[][]
    ): DetectedAnomaly | null {
        if (historicalFindings.length === 0) return null;

        // Create signatures for current findings
        const currentSignatures = new Set(
            currentFindings.map(f => `${f.category}:${f.severity}`)
        );

        // Create signatures for all historical findings
        const historicalSignatures = new Set<string>();
        historicalFindings.forEach(findings => {
            findings.forEach(f => {
                historicalSignatures.add(`${f.category}:${f.severity}`);
            });
        });

        // Find completely new patterns
        const newPatterns = Array.from(currentSignatures).filter(sig => !historicalSignatures.has(sig));

        if (newPatterns.length > 0) {
            return {
                id: `new_patterns_${Date.now()}`,
                type: 'pattern',
                category: 'category_shift',
                description: `New vulnerability patterns detected: ${newPatterns.join(', ')}`,
                severity: newPatterns.length > 2 ? 'medium' : 'low',
                confidence: 0.7,
                detectedAt: new Date(),
                affectedFindings: currentFindings
                    .filter(f => newPatterns.includes(`${f.category}:${f.severity}`))
                    .map(f => f.id),
                metadata: {
                    newPatterns,
                    patternCount: newPatterns.length,
                    possibleCauses: [
                        'New attack techniques being used',
                        'Changes in application architecture',
                        'Updated security scanning tools detecting new issues',
                        'Evolution of existing vulnerabilities'
                    ]
                }
            };
        }

        return null;
    }

    private detectDeploymentCorrelation(
        currentFindings: SecurityFinding[],
        deployments: Array<{ date: Date; version: string }>
    ): DetectedAnomaly | null {
        // Find recent deployments (within last 7 days)
        const recentDeployments = deployments.filter(
            dep => Date.now() - dep.date.getTime() < 7 * 24 * 60 * 60 * 1000
        );

        if (recentDeployments.length > 0 && currentFindings.length > 0) {
            const mostRecentDeployment = recentDeployments.sort((a, b) => b.date.getTime() - a.date.getTime())[0];
            const timeSinceDeployment = Date.now() - mostRecentDeployment.date.getTime();
            const hoursSinceDeployment = timeSinceDeployment / (1000 * 60 * 60);

            // If findings appeared shortly after deployment, it's suspicious
            if (hoursSinceDeployment < 48) {
                return {
                    id: `deployment_correlation_${Date.now()}`,
                    type: 'pattern',
                    category: 'temporal_pattern',
                    description: `Security vulnerabilities detected ${Math.round(hoursSinceDeployment)} hours after deployment ${mostRecentDeployment.version}`,
                    severity: hoursSinceDeployment < 6 ? 'high' : 'medium',
                    confidence: hoursSinceDeployment < 6 ? 0.9 : 0.7,
                    detectedAt: new Date(),
                    affectedFindings: currentFindings.map(f => f.id),
                    metadata: {
                        deploymentVersion: mostRecentDeployment.version,
                        deploymentDate: mostRecentDeployment.date,
                        hoursSinceDeployment: Math.round(hoursSinceDeployment),
                        correlation: 'high',
                        possibleCauses: [
                            'New code introduced vulnerabilities',
                            'Configuration changes weakened security',
                            'Dependencies updated with known vulnerabilities',
                            'Security controls disabled or misconfigured'
                        ]
                    }
                };
            }
        }

        return null;
    }

    private detectSystemEventCorrelation(
        currentFindings: SecurityFinding[],
        systemEvents: Array<{ date: Date; event: string }>
    ): DetectedAnomaly | null {
        // Find recent system events (within last 24 hours)
        const recentEvents = systemEvents.filter(
            event => Date.now() - event.date.getTime() < 24 * 60 * 60 * 1000
        );

        if (recentEvents.length > 0 && currentFindings.length > 0) {
            const securityRelatedEvents = recentEvents.filter(event =>
                event.event.toLowerCase().includes('security') ||
                event.event.toLowerCase().includes('config') ||
                event.event.toLowerCase().includes('update') ||
                event.event.toLowerCase().includes('patch')
            );

            if (securityRelatedEvents.length > 0) {
                const mostRecentEvent = securityRelatedEvents.sort((a, b) => b.date.getTime() - a.date.getTime())[0];
                const hoursSinceEvent = (Date.now() - mostRecentEvent.date.getTime()) / (1000 * 60 * 60);

                return {
                    id: `system_event_correlation_${Date.now()}`,
                    type: 'pattern',
                    category: 'temporal_pattern',
                    description: `Security vulnerabilities detected ${Math.round(hoursSinceEvent)} hours after system event: ${mostRecentEvent.event}`,
                    severity: 'medium',
                    confidence: 0.6,
                    detectedAt: new Date(),
                    affectedFindings: currentFindings.map(f => f.id),
                    metadata: {
                        systemEvent: mostRecentEvent.event,
                        eventDate: mostRecentEvent.date,
                        hoursSinceEvent: Math.round(hoursSinceEvent),
                        possibleCauses: [
                            'System changes introduced new vulnerabilities',
                            'Security configurations were modified',
                            'Updates exposed previously hidden issues'
                        ]
                    }
                };
            }
        }

        return null;
    }

    private calculateFindingStats(findings: SecurityFinding[]) {
        return {
            total: findings.length,
            severityCount: {
                critical: findings.filter(f => f.severity === 'critical').length,
                high: findings.filter(f => f.severity === 'high').length,
                medium: findings.filter(f => f.severity === 'medium').length,
                low: findings.filter(f => f.severity === 'low').length
            },
            categoryCount: findings.reduce((acc, f) => {
                acc[f.category] = (acc[f.category] || 0) + 1;
                return acc;
            }, {} as Record<string, number>),
            endpointCount: findings.reduce((acc, f) => {
                acc[f.endpoint] = (acc[f.endpoint] || 0) + 1;
                return acc;
            }, {} as Record<string, number>)
        };
    }

    private getSensitivityThreshold(type: 'critical' | 'high' | 'concentration'): number {
        const thresholds = {
            low: { critical: 3, high: 5, concentration: 3 },
            medium: { critical: 2, high: 3, concentration: 2.5 },
            high: { critical: 1, high: 2, concentration: 2 }
        };

        return thresholds[this.config.sensitivityLevel][type];
    }

    private getSensitivityZScore(): number {
        const zScores = {
            low: 3.0,
            medium: 2.5,
            high: 2.0
        };

        return zScores[this.config.sensitivityLevel];
    }

    private generateSummary(anomalies: DetectedAnomaly[]) {
        const categories = anomalies.reduce((acc, anomaly) => {
            acc[anomaly.category] = (acc[anomaly.category] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);

        return {
            totalAnomalies: anomalies.length,
            criticalAnomalies: anomalies.filter(a => a.severity === 'critical').length,
            highConfidenceAnomalies: anomalies.filter(a => a.confidence >= 0.8).length,
            categories
        };
    }

    private generateRecommendations(anomalies: DetectedAnomaly[]): string[] {
        const recommendations: string[] = [];

        if (anomalies.some(a => a.category === 'severity_spike')) {
            recommendations.push('Investigate recent changes that may have introduced high-severity vulnerabilities');
        }

        if (anomalies.some(a => a.category === 'endpoint_concentration')) {
            recommendations.push('Focus security review on endpoints with concentrated vulnerabilities');
        }

        if (anomalies.some(a => a.category === 'regression')) {
            recommendations.push('Review development and deployment processes to prevent vulnerability regressions');
        }

        if (anomalies.some(a => a.category === 'temporal_pattern')) {
            recommendations.push('Implement pre-deployment security scanning to catch issues before production');
        }

        if (anomalies.some(a => a.category === 'category_shift')) {
            recommendations.push('Update security policies and training to address new vulnerability categories');
        }

        if (recommendations.length === 0) {
            recommendations.push('Continue monitoring for security anomalies and maintain current security practices');
        }

        return recommendations;
    }
}