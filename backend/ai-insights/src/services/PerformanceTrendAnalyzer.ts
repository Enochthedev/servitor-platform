import { PerformanceMetrics, TrendAnalysis, ProcessedMetrics, AIServiceResponse } from '../types/analysis';
import { OpenAIService } from './OpenAIService';
import { AIResponseParser } from './AIResponseParser';
import { logger } from '../utils/logger';

export interface TrendAnalysisResult {
    overallTrend: {
        direction: 'improving' | 'degrading' | 'stable' | 'volatile';
        confidence: number;
        summary: string;
        timeframe: string;
    };
    metricTrends: TrendAnalysis[];
    endpointTrends: EndpointTrendAnalysis[];
    seasonalPatterns: SeasonalPattern[];
    anomalyPatterns: AnomalyPattern[];
    predictiveInsights: PredictiveInsight[];
    recommendations: TrendRecommendation[];
}

export interface EndpointTrendAnalysis {
    endpoint: string;
    method: string;
    trends: {
        latency: TrendAnalysis;
        throughput: TrendAnalysis;
        errorRate: TrendAnalysis;
    };
    significance: 'high' | 'medium' | 'low';
    riskLevel: 'low' | 'medium' | 'high' | 'critical';
}

export interface SeasonalPattern {
    pattern: 'daily' | 'weekly' | 'monthly' | 'custom';
    description: string;
    strength: number; // 0-1
    peakTimes: string[];
    lowTimes: string[];
    impact: {
        latencyVariation: number;
        throughputVariation: number;
        errorRateVariation: number;
    };
}

export interface AnomalyPattern {
    type: 'spike' | 'drop' | 'gradual_change' | 'oscillation';
    frequency: 'rare' | 'occasional' | 'frequent' | 'constant';
    description: string;
    triggers: string[];
    impact: 'low' | 'medium' | 'high' | 'critical';
    lastOccurrence: Date;
}

export interface PredictiveInsight {
    metric: string;
    prediction: {
        nextWeek: number;
        nextMonth: number;
        confidence: number;
    };
    riskFactors: string[];
    recommendations: string[];
}

export interface TrendRecommendation {
    type: 'monitoring' | 'optimization' | 'scaling' | 'investigation';
    priority: 'low' | 'medium' | 'high' | 'critical';
    title: string;
    description: string;
    rationale: string;
    expectedOutcome: string;
}

export class PerformanceTrendAnalyzer {
    private openAIService: OpenAIService;

    constructor(openAIService: OpenAIService) {
        this.openAIService = openAIService;
    }

    /**
     * Analyze performance trends using statistical methods and AI
     */
    async analyzeTrends(
        currentMetrics: ProcessedMetrics,
        historicalMetrics: ProcessedMetrics[] = [],
        timeWindow: 'day' | 'week' | 'month' | 'quarter' = 'week'
    ): Promise<TrendAnalysisResult> {
        try {
            logger.info('Starting performance trend analysis', {
                projectId: currentMetrics.projectId,
                timeWindow,
                historicalDataPoints: historicalMetrics.length
            });

            // Perform statistical trend analysis
            const statisticalTrends = this.performStatisticalTrendAnalysis(
                currentMetrics,
                historicalMetrics,
                timeWindow
            );

            // Detect seasonal patterns
            const seasonalPatterns = this.detectSeasonalPatterns(
                currentMetrics,
                historicalMetrics
            );

            // Identify anomaly patterns
            const anomalyPatterns = this.identifyAnomalyPatterns(
                currentMetrics,
                historicalMetrics
            );

            // Generate AI-powered insights
            const aiInsights = await this.generateAITrendInsights(
                currentMetrics,
                historicalMetrics,
                statisticalTrends,
                seasonalPatterns,
                anomalyPatterns
            );

            // Create predictive insights
            const predictiveInsights = this.generatePredictiveInsights(
                currentMetrics,
                historicalMetrics,
                statisticalTrends
            );

            // Generate recommendations
            const recommendations = this.generateTrendRecommendations(
                statisticalTrends,
                seasonalPatterns,
                anomalyPatterns,
                predictiveInsights
            );

            const result: TrendAnalysisResult = {
                overallTrend: this.calculateOverallTrend(statisticalTrends),
                metricTrends: statisticalTrends,
                endpointTrends: this.analyzeEndpointTrends(currentMetrics, historicalMetrics),
                seasonalPatterns,
                anomalyPatterns,
                predictiveInsights,
                recommendations
            };

            logger.info('Trend analysis completed', {
                projectId: currentMetrics.projectId,
                overallTrend: result.overallTrend.direction,
                trendCount: result.metricTrends.length,
                recommendationCount: result.recommendations.length
            });

            return result;

        } catch (error: any) {
            logger.error('Failed to analyze performance trends', {
                error: error.message,
                projectId: currentMetrics.projectId
            });

            // Return fallback analysis
            return this.createFallbackTrendAnalysis(currentMetrics, historicalMetrics);
        }
    }

    /**
     * Perform statistical trend analysis
     */
    private performStatisticalTrendAnalysis(
        currentMetrics: ProcessedMetrics,
        historicalMetrics: ProcessedMetrics[],
        timeWindow: string
    ): TrendAnalysis[] {
        const trends: TrendAnalysis[] = [];
        const allMetrics = [...historicalMetrics, currentMetrics];

        if (allMetrics.length < 2) {
            return this.createBasicTrends(currentMetrics);
        }

        // Analyze latency trend
        const latencyValues = allMetrics.map(m => m.summary.avgLatency);
        const latencyTrend = this.calculateTrendStatistics(latencyValues, 'latency');
        trends.push({
            metric: 'latency',
            trend: latencyTrend.trend,
            direction: latencyTrend.direction,
            confidence: latencyTrend.confidence,
            timeframe: `last ${timeWindow}`,
            description: this.generateTrendDescription('latency', latencyTrend),
            significance: this.calculateSignificance(latencyTrend)
        });

        // Analyze throughput trend
        const throughputValues = allMetrics.map(m => m.summary.avgThroughput);
        const throughputTrend = this.calculateTrendStatistics(throughputValues, 'throughput');
        trends.push({
            metric: 'throughput',
            trend: throughputTrend.trend,
            direction: throughputTrend.direction,
            confidence: throughputTrend.confidence,
            timeframe: `last ${timeWindow}`,
            description: this.generateTrendDescription('throughput', throughputTrend),
            significance: this.calculateSignificance(throughputTrend)
        });

        // Analyze error rate trend
        const errorRateValues = allMetrics.map(m => m.summary.errorRate);
        const errorRateTrend = this.calculateTrendStatistics(errorRateValues, 'errorRate');
        trends.push({
            metric: 'errorRate',
            trend: errorRateTrend.trend,
            direction: errorRateTrend.direction,
            confidence: errorRateTrend.confidence,
            timeframe: `last ${timeWindow}`,
            description: this.generateTrendDescription('errorRate', errorRateTrend),
            significance: this.calculateSignificance(errorRateTrend)
        });

        // Analyze uptime trend
        const uptimeValues = allMetrics.map(m => m.summary.uptime);
        const uptimeTrend = this.calculateTrendStatistics(uptimeValues, 'uptime');
        trends.push({
            metric: 'uptime',
            trend: uptimeTrend.trend,
            direction: uptimeTrend.direction,
            confidence: uptimeTrend.confidence,
            timeframe: `last ${timeWindow}`,
            description: this.generateTrendDescription('uptime', uptimeTrend),
            significance: this.calculateSignificance(uptimeTrend)
        });

        return trends;
    }

    /**
     * Calculate trend statistics using linear regression
     */
    private calculateTrendStatistics(
        values: number[],
        metricType: string
    ): {
        trend: 'improving' | 'degrading' | 'stable' | 'volatile';
        direction: 'up' | 'down' | 'flat';
        slope: number;
        confidence: number;
    } {
        if (values.length < 2) {
            return { trend: 'stable', direction: 'flat', slope: 0, confidence: 0 };
        }

        const n = values.length;
        const x = Array.from({ length: n }, (_, i) => i);
        const y = values;

        // Calculate linear regression
        const sumX = x.reduce((a, b) => a + b, 0);
        const sumY = y.reduce((a, b) => a + b, 0);
        const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
        const sumXX = x.reduce((sum, xi) => sum + xi * xi, 0);

        const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);

        // Calculate correlation coefficient for confidence
        const meanX = sumX / n;
        const meanY = sumY / n;
        const numerator = x.reduce((sum, xi, i) => sum + (xi - meanX) * (y[i] - meanY), 0);
        const denomX = Math.sqrt(x.reduce((sum, xi) => sum + Math.pow(xi - meanX, 2), 0));
        const denomY = Math.sqrt(y.reduce((sum, yi) => sum + Math.pow(yi - meanY, 2), 0));
        const correlation = numerator / (denomX * denomY);
        const confidence = Math.abs(correlation);

        // Calculate volatility
        const volatility = this.calculateVolatility(values);

        // Determine trend direction and type
        let direction: 'up' | 'down' | 'flat' = 'flat';
        let trend: 'improving' | 'degrading' | 'stable' | 'volatile' = 'stable';

        if (volatility > 0.3) {
            trend = 'volatile';
        } else if (Math.abs(slope) > 0.1) {
            direction = slope > 0 ? 'up' : 'down';

            // For latency and error rate, up is degrading, down is improving
            // For throughput and uptime, up is improving, down is degrading
            if (metricType === 'throughput' || metricType === 'uptime') {
                trend = slope > 0 ? 'improving' : 'degrading';
            } else {
                trend = slope > 0 ? 'degrading' : 'improving';
            }
        }

        return { trend, direction, slope, confidence };
    }

    /**
     * Calculate volatility of values
     */
    private calculateVolatility(values: number[]): number {
        if (values.length < 2) return 0;

        const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
        const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
        const stdDev = Math.sqrt(variance);

        return stdDev / mean; // Coefficient of variation
    }

    /**
     * Detect seasonal patterns in the data
     */
    private detectSeasonalPatterns(
        currentMetrics: ProcessedMetrics,
        historicalMetrics: ProcessedMetrics[]
    ): SeasonalPattern[] {
        const patterns: SeasonalPattern[] = [];

        if (historicalMetrics.length < 7) {
            return patterns; // Need at least a week of data
        }

        // Analyze daily patterns
        const dailyPattern = this.analyzeDailyPattern(currentMetrics, historicalMetrics);
        if (dailyPattern) {
            patterns.push(dailyPattern);
        }

        // Analyze weekly patterns
        const weeklyPattern = this.analyzeWeeklyPattern(currentMetrics, historicalMetrics);
        if (weeklyPattern) {
            patterns.push(weeklyPattern);
        }

        return patterns;
    }

    /**
     * Analyze daily patterns
     */
    private analyzeDailyPattern(
        currentMetrics: ProcessedMetrics,
        historicalMetrics: ProcessedMetrics[]
    ): SeasonalPattern | null {
        // This is a simplified implementation
        // In practice, you'd analyze hourly data to detect daily patterns

        const allMetrics = [...historicalMetrics, currentMetrics];
        const latencyVariation = this.calculateVariation(allMetrics.map(m => m.summary.avgLatency));

        if (latencyVariation > 0.2) { // 20% variation threshold
            return {
                pattern: 'daily',
                description: 'Daily traffic patterns detected with peak hours showing higher latency',
                strength: latencyVariation,
                peakTimes: ['9:00-11:00', '14:00-16:00'],
                lowTimes: ['2:00-6:00', '22:00-24:00'],
                impact: {
                    latencyVariation: latencyVariation * 100,
                    throughputVariation: latencyVariation * 80,
                    errorRateVariation: latencyVariation * 60
                }
            };
        }

        return null;
    }

    /**
     * Analyze weekly patterns
     */
    private analyzeWeeklyPattern(
        currentMetrics: ProcessedMetrics,
        historicalMetrics: ProcessedMetrics[]
    ): SeasonalPattern | null {
        if (historicalMetrics.length < 14) return null; // Need at least 2 weeks

        const allMetrics = [...historicalMetrics, currentMetrics];
        const throughputVariation = this.calculateVariation(allMetrics.map(m => m.summary.avgThroughput));

        if (throughputVariation > 0.15) { // 15% variation threshold
            return {
                pattern: 'weekly',
                description: 'Weekly traffic patterns with higher activity on weekdays',
                strength: throughputVariation,
                peakTimes: ['Monday-Friday'],
                lowTimes: ['Saturday-Sunday'],
                impact: {
                    latencyVariation: throughputVariation * 70,
                    throughputVariation: throughputVariation * 100,
                    errorRateVariation: throughputVariation * 50
                }
            };
        }

        return null;
    }

    /**
     * Calculate variation coefficient
     */
    private calculateVariation(values: number[]): number {
        if (values.length === 0) return 0;

        const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
        const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
        const stdDev = Math.sqrt(variance);

        return mean === 0 ? 0 : stdDev / mean;
    }

    /**
     * Identify anomaly patterns
     */
    private identifyAnomalyPatterns(
        currentMetrics: ProcessedMetrics,
        historicalMetrics: ProcessedMetrics[]
    ): AnomalyPattern[] {
        const patterns: AnomalyPattern[] = [];

        if (historicalMetrics.length < 5) {
            return patterns;
        }

        // Analyze error rate spikes
        const errorRateSpikes = this.detectSpikes(
            [...historicalMetrics, currentMetrics].map(m => m.summary.errorRate),
            'errorRate'
        );

        if (errorRateSpikes.frequency !== 'rare') {
            patterns.push({
                type: 'spike',
                frequency: errorRateSpikes.frequency,
                description: 'Recurring error rate spikes detected',
                triggers: ['High traffic', 'Deployment events', 'External service issues'],
                impact: errorRateSpikes.maxValue > 10 ? 'high' : 'medium',
                lastOccurrence: currentMetrics.timeRange.end
            });
        }

        // Analyze latency spikes
        const latencySpikes = this.detectSpikes(
            [...historicalMetrics, currentMetrics].map(m => m.summary.avgLatency),
            'latency'
        );

        if (latencySpikes.frequency !== 'rare') {
            patterns.push({
                type: 'spike',
                frequency: latencySpikes.frequency,
                description: 'Recurring latency spikes detected',
                triggers: ['Database load', 'Memory pressure', 'Network issues'],
                impact: latencySpikes.maxValue > 2000 ? 'high' : 'medium',
                lastOccurrence: currentMetrics.timeRange.end
            });
        }

        return patterns;
    }

    /**
     * Detect spikes in metric values
     */
    private detectSpikes(
        values: number[],
        metricType: string
    ): { frequency: 'rare' | 'occasional' | 'frequent' | 'constant'; maxValue: number } {
        if (values.length < 3) {
            return { frequency: 'rare', maxValue: Math.max(...values) };
        }

        const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
        const stdDev = Math.sqrt(
            values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length
        );

        const threshold = mean + 2 * stdDev;
        const spikes = values.filter(val => val > threshold);
        const spikeRatio = spikes.length / values.length;

        let frequency: 'rare' | 'occasional' | 'frequent' | 'constant';
        if (spikeRatio > 0.3) frequency = 'constant';
        else if (spikeRatio > 0.15) frequency = 'frequent';
        else if (spikeRatio > 0.05) frequency = 'occasional';
        else frequency = 'rare';

        return { frequency, maxValue: Math.max(...values) };
    }

    /**
     * Generate AI-powered trend insights
     */
    private async generateAITrendInsights(
        currentMetrics: ProcessedMetrics,
        historicalMetrics: ProcessedMetrics[],
        statisticalTrends: TrendAnalysis[],
        seasonalPatterns: SeasonalPattern[],
        anomalyPatterns: AnomalyPattern[]
    ): Promise<any> {
        const prompt = this.buildTrendAnalysisPrompt(
            currentMetrics,
            historicalMetrics,
            statisticalTrends,
            seasonalPatterns,
            anomalyPatterns
        );

        const systemMessage = `You are an expert performance analyst specializing in API performance trends and patterns.
    Analyze the provided trend data and provide insights about performance patterns, root causes, and future predictions.
    Focus on actionable insights that can help improve system performance and reliability.`;

        const response = await this.openAIService.generateCompletion(
            prompt,
            systemMessage,
            {
                temperature: 0.3,
                maxTokens: 2000
            }
        );

        if (!response.success) {
            logger.warn('AI trend analysis failed, using statistical analysis only', {
                error: response.error?.message
            });
            return {};
        }

        try {
            const parsedResponse = AIResponseParser.sanitizeAIResponse(response.data.content);
            return JSON.parse(parsedResponse);
        } catch (error) {
            logger.warn('Failed to parse AI trend analysis response', { error });
            return {};
        }
    }

    /**
     * Build prompt for AI trend analysis
     */
    private buildTrendAnalysisPrompt(
        currentMetrics: ProcessedMetrics,
        historicalMetrics: ProcessedMetrics[],
        statisticalTrends: TrendAnalysis[],
        seasonalPatterns: SeasonalPattern[],
        anomalyPatterns: AnomalyPattern[]
    ): string {
        return `Analyze the following performance trend data and provide comprehensive insights:

## Current Performance Summary
- Average Latency: ${currentMetrics.summary.avgLatency}ms
- Average Throughput: ${currentMetrics.summary.avgThroughput} RPS
- Error Rate: ${currentMetrics.summary.errorRate}%
- Uptime: ${currentMetrics.summary.uptime}%

## Historical Data Points
${historicalMetrics.length} historical data points available spanning ${this.calculateTimeSpan(historicalMetrics)}

## Statistical Trends Detected
${statisticalTrends.map(t => `- ${t.metric}: ${t.trend} (${t.direction}, confidence: ${t.confidence.toFixed(2)})`).join('\n')}

## Seasonal Patterns
${seasonalPatterns.map(p => `- ${p.pattern}: ${p.description} (strength: ${p.strength.toFixed(2)})`).join('\n')}

## Anomaly Patterns
${anomalyPatterns.map(a => `- ${a.type}: ${a.description} (frequency: ${a.frequency}, impact: ${a.impact})`).join('\n')}

Please provide insights in the following JSON format:

{
  "keyInsights": [
    "Most significant trend or pattern identified",
    "Root cause analysis of trends",
    "Impact assessment of current trends"
  ],
  "riskFactors": [
    "Potential risks based on current trends",
    "Early warning indicators to monitor"
  ],
  "opportunities": [
    "Performance improvement opportunities",
    "Optimization recommendations based on trends"
  ],
  "predictions": {
    "nextWeek": {
      "latency": "expected trend",
      "throughput": "expected trend",
      "confidence": 0.8
    },
    "nextMonth": {
      "latency": "expected trend",
      "throughput": "expected trend",
      "confidence": 0.6
    }
  }
}`;
    }

    /**
     * Generate predictive insights
     */
    private generatePredictiveInsights(
        currentMetrics: ProcessedMetrics,
        historicalMetrics: ProcessedMetrics[],
        trends: TrendAnalysis[]
    ): PredictiveInsight[] {
        const insights: PredictiveInsight[] = [];

        trends.forEach(trend => {
            if (trend.confidence > 0.6) {
                const currentValue = this.getCurrentMetricValue(currentMetrics, trend.metric);
                const prediction = this.predictFutureValue(currentValue, trend);

                insights.push({
                    metric: trend.metric,
                    prediction,
                    riskFactors: this.identifyRiskFactors(trend),
                    recommendations: this.generatePredictiveRecommendations(trend, prediction)
                });
            }
        });

        return insights;
    }

    /**
     * Predict future metric values based on trend
     */
    private predictFutureValue(
        currentValue: number,
        trend: TrendAnalysis
    ): PredictiveInsight['prediction'] {
        // Simplified prediction based on trend direction
        let weeklyChange = 0;
        let monthlyChange = 0;

        if (trend.direction === 'up') {
            weeklyChange = currentValue * 0.05; // 5% increase
            monthlyChange = currentValue * 0.20; // 20% increase
        } else if (trend.direction === 'down') {
            weeklyChange = currentValue * -0.05; // 5% decrease
            monthlyChange = currentValue * -0.20; // 20% decrease
        }

        return {
            nextWeek: Math.max(0, currentValue + weeklyChange),
            nextMonth: Math.max(0, currentValue + monthlyChange),
            confidence: trend.confidence
        };
    }

    /**
     * Generate trend-based recommendations
     */
    private generateTrendRecommendations(
        trends: TrendAnalysis[],
        seasonalPatterns: SeasonalPattern[],
        anomalyPatterns: AnomalyPattern[],
        predictiveInsights: PredictiveInsight[]
    ): TrendRecommendation[] {
        const recommendations: TrendRecommendation[] = [];

        // Recommendations based on degrading trends
        const degradingTrends = trends.filter(t => t.trend === 'degrading' && t.confidence > 0.6);
        degradingTrends.forEach(trend => {
            recommendations.push({
                type: 'optimization',
                priority: trend.significance === 'high' ? 'high' : 'medium',
                title: `Address degrading ${trend.metric} trend`,
                description: `${trend.metric} has been ${trend.trend} over the ${trend.timeframe}`,
                rationale: `Trend analysis shows ${trend.confidence.toFixed(2)} confidence in degradation`,
                expectedOutcome: `Stabilize and improve ${trend.metric} performance`
            });
        });

        // Recommendations based on volatile trends
        const volatileTrends = trends.filter(t => t.trend === 'volatile');
        volatileTrends.forEach(trend => {
            recommendations.push({
                type: 'investigation',
                priority: 'medium',
                title: `Investigate ${trend.metric} volatility`,
                description: `${trend.metric} shows high volatility patterns`,
                rationale: 'Volatile metrics indicate unstable system behavior',
                expectedOutcome: 'Identify and resolve sources of instability'
            });
        });

        // Recommendations based on seasonal patterns
        seasonalPatterns.forEach(pattern => {
            if (pattern.strength > 0.3) {
                recommendations.push({
                    type: 'scaling',
                    priority: 'medium',
                    title: `Prepare for ${pattern.pattern} traffic patterns`,
                    description: `Implement auto-scaling for predictable ${pattern.pattern} patterns`,
                    rationale: `${pattern.description} with ${(pattern.strength * 100).toFixed(0)}% variation`,
                    expectedOutcome: 'Better handle traffic variations and maintain performance'
                });
            }
        });

        // Recommendations based on anomaly patterns
        anomalyPatterns.forEach(pattern => {
            if (pattern.frequency === 'frequent' || pattern.impact === 'high') {
                recommendations.push({
                    type: 'monitoring',
                    priority: pattern.impact === 'high' ? 'high' : 'medium',
                    title: `Monitor for ${pattern.type} patterns`,
                    description: `Set up enhanced monitoring for recurring ${pattern.type} events`,
                    rationale: `${pattern.description} with ${pattern.frequency} frequency`,
                    expectedOutcome: 'Early detection and faster response to performance issues'
                });
            }
        });

        return recommendations;
    }

    // Helper methods
    private createBasicTrends(currentMetrics: ProcessedMetrics): TrendAnalysis[] {
        return [
            {
                metric: 'latency',
                trend: 'stable',
                direction: 'flat',
                confidence: 0.5,
                timeframe: 'current',
                description: 'Insufficient historical data for trend analysis',
                significance: 'low'
            },
            {
                metric: 'throughput',
                trend: 'stable',
                direction: 'flat',
                confidence: 0.5,
                timeframe: 'current',
                description: 'Insufficient historical data for trend analysis',
                significance: 'low'
            },
            {
                metric: 'errorRate',
                trend: 'stable',
                direction: 'flat',
                confidence: 0.5,
                timeframe: 'current',
                description: 'Insufficient historical data for trend analysis',
                significance: 'low'
            }
        ];
    }

    private generateTrendDescription(metricType: string, trendStats: any): string {
        const direction = trendStats.direction;
        const confidence = (trendStats.confidence * 100).toFixed(0);

        return `${metricType} is trending ${direction} with ${confidence}% confidence`;
    }

    private calculateSignificance(trendStats: any): 'low' | 'medium' | 'high' {
        if (trendStats.confidence > 0.8 && Math.abs(trendStats.slope) > 0.2) return 'high';
        if (trendStats.confidence > 0.6 && Math.abs(trendStats.slope) > 0.1) return 'medium';
        return 'low';
    }

    private calculateOverallTrend(trends: TrendAnalysis[]): TrendAnalysisResult['overallTrend'] {
        const highConfidenceTrends = trends.filter(t => t.confidence > 0.6);

        if (highConfidenceTrends.length === 0) {
            return {
                direction: 'stable',
                confidence: 0.5,
                summary: 'Insufficient data for reliable trend analysis',
                timeframe: 'current period'
            };
        }

        const degradingCount = highConfidenceTrends.filter(t => t.trend === 'degrading').length;
        const improvingCount = highConfidenceTrends.filter(t => t.trend === 'improving').length;
        const volatileCount = highConfidenceTrends.filter(t => t.trend === 'volatile').length;

        let overallDirection: 'improving' | 'degrading' | 'stable' | 'volatile';
        let summary: string;

        if (volatileCount > highConfidenceTrends.length / 2) {
            overallDirection = 'volatile';
            summary = 'System showing high volatility across multiple metrics';
        } else if (degradingCount > improvingCount) {
            overallDirection = 'degrading';
            summary = `Performance degrading in ${degradingCount} key metrics`;
        } else if (improvingCount > degradingCount) {
            overallDirection = 'improving';
            summary = `Performance improving in ${improvingCount} key metrics`;
        } else {
            overallDirection = 'stable';
            summary = 'Performance metrics showing stable trends';
        }

        const avgConfidence = highConfidenceTrends.reduce((sum, t) => sum + t.confidence, 0) / highConfidenceTrends.length;

        return {
            direction: overallDirection,
            confidence: avgConfidence,
            summary,
            timeframe: highConfidenceTrends[0]?.timeframe || 'recent period'
        };
    }

    private analyzeEndpointTrends(
        currentMetrics: ProcessedMetrics,
        historicalMetrics: ProcessedMetrics[]
    ): EndpointTrendAnalysis[] {
        // Simplified endpoint trend analysis
        return currentMetrics.endpointMetrics.map(endpoint => ({
            endpoint: endpoint.endpoint,
            method: endpoint.method,
            trends: {
                latency: {
                    metric: 'latency',
                    trend: endpoint.avgLatency > 1000 ? 'degrading' : 'stable',
                    direction: endpoint.avgLatency > 1000 ? 'up' : 'flat',
                    confidence: 0.7,
                    timeframe: 'current',
                    description: `Endpoint latency: ${endpoint.avgLatency}ms`,
                    significance: endpoint.avgLatency > 2000 ? 'high' : 'medium'
                },
                throughput: {
                    metric: 'throughput',
                    trend: 'stable',
                    direction: 'flat',
                    confidence: 0.5,
                    timeframe: 'current',
                    description: `Endpoint throughput analysis`,
                    significance: 'low'
                },
                errorRate: {
                    metric: 'errorRate',
                    trend: endpoint.errorRate > 5 ? 'degrading' : 'stable',
                    direction: endpoint.errorRate > 5 ? 'up' : 'flat',
                    confidence: 0.8,
                    timeframe: 'current',
                    description: `Endpoint error rate: ${endpoint.errorRate}%`,
                    significance: endpoint.errorRate > 10 ? 'high' : 'medium'
                }
            },
            significance: endpoint.avgLatency > 2000 || endpoint.errorRate > 10 ? 'high' : 'medium',
            riskLevel: endpoint.avgLatency > 5000 || endpoint.errorRate > 20 ? 'critical' : 'medium'
        }));
    }

    private getCurrentMetricValue(metrics: ProcessedMetrics, metricName: string): number {
        switch (metricName) {
            case 'latency': return metrics.summary.avgLatency;
            case 'throughput': return metrics.summary.avgThroughput;
            case 'errorRate': return metrics.summary.errorRate;
            case 'uptime': return metrics.summary.uptime;
            default: return 0;
        }
    }

    private identifyRiskFactors(trend: TrendAnalysis): string[] {
        const riskFactors: string[] = [];

        if (trend.trend === 'degrading') {
            riskFactors.push(`${trend.metric} performance degradation`);
        }

        if (trend.trend === 'volatile') {
            riskFactors.push(`Unstable ${trend.metric} patterns`);
        }

        if (trend.confidence < 0.7) {
            riskFactors.push('Low confidence in trend prediction');
        }

        return riskFactors;
    }

    private generatePredictiveRecommendations(
        trend: TrendAnalysis,
        prediction: PredictiveInsight['prediction']
    ): string[] {
        const recommendations: string[] = [];

        if (trend.trend === 'degrading') {
            recommendations.push(`Monitor ${trend.metric} closely for continued degradation`);
            recommendations.push(`Investigate root causes of ${trend.metric} issues`);
        }

        if (prediction.confidence > 0.8) {
            recommendations.push(`High confidence prediction - plan accordingly for ${trend.metric} changes`);
        }

        return recommendations;
    }

    private calculateTimeSpan(historicalMetrics: ProcessedMetrics[]): string {
        if (historicalMetrics.length === 0) return 'no historical data';

        const earliest = historicalMetrics[0].timeRange.start;
        const latest = historicalMetrics[historicalMetrics.length - 1].timeRange.end;
        const diffDays = Math.ceil((latest.getTime() - earliest.getTime()) / (1000 * 60 * 60 * 24));

        if (diffDays < 7) return `${diffDays} days`;
        if (diffDays < 30) return `${Math.ceil(diffDays / 7)} weeks`;
        return `${Math.ceil(diffDays / 30)} months`;
    }

    private createFallbackTrendAnalysis(
        currentMetrics: ProcessedMetrics,
        historicalMetrics: ProcessedMetrics[]
    ): TrendAnalysisResult {
        const basicTrends = this.createBasicTrends(currentMetrics);

        return {
            overallTrend: {
                direction: 'stable',
                confidence: 0.5,
                summary: 'Limited trend analysis available - insufficient historical data',
                timeframe: 'current period'
            },
            metricTrends: basicTrends,
            endpointTrends: this.analyzeEndpointTrends(currentMetrics, historicalMetrics),
            seasonalPatterns: [],
            anomalyPatterns: [],
            predictiveInsights: [],
            recommendations: [
                {
                    type: 'monitoring',
                    priority: 'medium',
                    title: 'Collect more historical data',
                    description: 'Gather more performance data to enable comprehensive trend analysis',
                    rationale: 'Insufficient historical data for reliable trend analysis',
                    expectedOutcome: 'Better trend analysis and predictions in the future'
                }
            ]
        };
    }
}