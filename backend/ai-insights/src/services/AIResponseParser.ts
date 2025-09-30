import Joi from 'joi';
import {
  AIAnalysisResponse,
  Recommendation,
  TrendAnalysis,
  Anomaly,
  AIServiceResponse
} from '../types/analysis';
import { logger } from '../utils/logger';

export class AIResponseParser {
  private static readonly RECOMMENDATION_SCHEMA = Joi.object({
    id: Joi.string().optional(),
    title: Joi.string().required(),
    description: Joi.string().required(),
    category: Joi.string().valid('performance', 'security', 'optimization', 'best-practice').required(),
    priority: Joi.string().valid('low', 'medium', 'high', 'critical').required(),
    impact: Joi.object({
      description: Joi.string().required(),
      estimatedImprovement: Joi.string().required(),
      metrics: Joi.array().items(Joi.string()).required()
    }).required(),
    implementation: Joi.object({
      difficulty: Joi.number().integer().min(1).max(5).required(),
      estimatedTimeHours: Joi.number().positive().required(),
      steps: Joi.array().items(Joi.string()).required(),
      codeExamples: Joi.array().items(Joi.string()).optional()
    }).required(),
    tags: Joi.array().items(Joi.string()).default([])
  });

  private static readonly TREND_ANALYSIS_SCHEMA = Joi.object({
    metric: Joi.string().required(),
    trend: Joi.string().valid('improving', 'degrading', 'stable', 'volatile').required(),
    direction: Joi.string().valid('up', 'down', 'flat').required(),
    confidence: Joi.number().min(0).max(1).required(),
    timeframe: Joi.string().required(),
    description: Joi.string().required(),
    significance: Joi.string().valid('low', 'medium', 'high').required()
  });

  private static readonly ANOMALY_SCHEMA = Joi.object({
    id: Joi.string().optional(),
    type: Joi.string().valid('latency', 'throughput', 'error_rate', 'security', 'resource_usage').required(),
    timestamp: Joi.date().optional(),
    value: Joi.number().required(),
    expectedRange: Joi.object({
      min: Joi.number().required(),
      max: Joi.number().required()
    }).required(),
    severity: Joi.string().valid('low', 'medium', 'high', 'critical').required(),
    description: Joi.string().required(),
    possibleCauses: Joi.array().items(Joi.string()).default([]),
    suggestedActions: Joi.array().items(Joi.string()).default([])
  });

  private static readonly PERFORMANCE_ANALYSIS_SCHEMA = Joi.object({
    summary: Joi.string().required(),
    healthScore: Joi.number().min(0).max(100).required(),
    trends: Joi.array().items(this.TREND_ANALYSIS_SCHEMA).default([]),
    bottlenecks: Joi.array().items(Joi.object({
      type: Joi.string().required(),
      description: Joi.string().required(),
      impact: Joi.string().valid('low', 'medium', 'high').required(),
      affectedEndpoints: Joi.array().items(Joi.string()).default([])
    })).default([]),
    recommendations: Joi.array().items(this.RECOMMENDATION_SCHEMA).default([]),
    benchmarkComparison: Joi.object({
      industry: Joi.string().optional(),
      percentile: Joi.number().min(0).max(100).optional(),
      comparison: Joi.string().valid('above', 'below', 'at average').optional(),
      details: Joi.string().optional()
    }).optional(),
    riskAssessment: Joi.object({
      level: Joi.string().valid('low', 'medium', 'high', 'critical').required(),
      factors: Joi.array().items(Joi.string()).default([]),
      recommendations: Joi.array().items(Joi.string()).default([])
    }).optional()
  });

  private static readonly SECURITY_ANALYSIS_SCHEMA = Joi.object({
    summary: Joi.string().required(),
    securityScore: Joi.number().min(0).max(100).required(),
    riskLevel: Joi.string().valid('low', 'medium', 'high', 'critical').required(),
    threatPrioritization: Joi.array().items(Joi.object({
      findingId: Joi.string().required(),
      severity: Joi.string().valid('low', 'medium', 'high', 'critical').required(),
      priority: Joi.number().integer().positive().required(),
      reasoning: Joi.string().required(),
      businessImpact: Joi.string().required(),
      exploitability: Joi.string().valid('low', 'medium', 'high').required(),
      urgency: Joi.string().valid('immediate', 'within_week', 'within_month').required()
    })).default([]),
    owaspCompliance: Joi.object({
      overallScore: Joi.number().min(0).max(10).required(),
      categories: Joi.array().items(Joi.object({
        category: Joi.string().required(),
        status: Joi.string().valid('compliant', 'partial', 'non_compliant').required(),
        score: Joi.number().min(0).max(10).required(),
        findings: Joi.array().items(Joi.string()).default([]),
        recommendations: Joi.array().items(Joi.string()).default([])
      })).default([])
    }).optional(),
    recommendations: Joi.array().items(this.RECOMMENDATION_SCHEMA).default([]),
    trendAnalysis: Joi.object({
      direction: Joi.string().valid('improving', 'degrading', 'stable').required(),
      keyChanges: Joi.array().items(Joi.string()).default([]),
      securityScoreChange: Joi.string().optional(),
      emergingThreats: Joi.array().items(Joi.string()).default([])
    }).optional(),
    complianceStatus: Joi.object({
      frameworks: Joi.array().items(Joi.string()).default([]),
      overallCompliance: Joi.number().min(0).max(100).required(),
      gaps: Joi.array().items(Joi.string()).default([]),
      nextSteps: Joi.array().items(Joi.string()).default([])
    }).optional()
  });

  static parsePerformanceAnalysis(aiResponse: AIServiceResponse): {
    success: boolean;
    data?: any;
    errors?: string[];
  } {
    if (!aiResponse.success || !aiResponse.data) {
      return {
        success: false,
        errors: ['AI service response was not successful']
      };
    }

    try {
      const parsedData = typeof aiResponse.data === 'string'
        ? JSON.parse(aiResponse.data)
        : aiResponse.data;

      const { error, value } = this.PERFORMANCE_ANALYSIS_SCHEMA.validate(parsedData, {
        abortEarly: false,
        stripUnknown: true
      });

      if (error) {
        const errors = error.details.map(detail => detail.message);
        logger.warn('Performance analysis validation failed', { errors, data: parsedData });

        return {
          success: false,
          errors
        };
      }

      // Add IDs to recommendations if missing
      if (value.recommendations) {
        value.recommendations = value.recommendations.map((rec: any, index: number) => ({
          ...rec,
          id: rec.id || `perf_rec_${Date.now()}_${index}`
        }));
      }

      return {
        success: true,
        data: value
      };

    } catch (parseError: any) {
      logger.error('Failed to parse performance analysis response', {
        error: parseError.message,
        rawData: aiResponse.data
      });

      return {
        success: false,
        errors: [`JSON parsing failed: ${parseError.message}`]
      };
    }
  }

  static parseSecurityAnalysis(aiResponse: AIServiceResponse): {
    success: boolean;
    data?: any;
    errors?: string[];
  } {
    if (!aiResponse.success || !aiResponse.data) {
      return {
        success: false,
        errors: ['AI service response was not successful']
      };
    }

    try {
      const parsedData = typeof aiResponse.data === 'string'
        ? JSON.parse(aiResponse.data)
        : aiResponse.data;

      const { error, value } = this.SECURITY_ANALYSIS_SCHEMA.validate(parsedData, {
        abortEarly: false,
        stripUnknown: true
      });

      if (error) {
        const errors = error.details.map(detail => detail.message);
        logger.warn('Security analysis validation failed', { errors, data: parsedData });

        return {
          success: false,
          errors
        };
      }

      // Add IDs to recommendations if missing
      if (value.recommendations) {
        value.recommendations = value.recommendations.map((rec: any, index: number) => ({
          ...rec,
          id: rec.id || `sec_rec_${Date.now()}_${index}`
        }));
      }

      return {
        success: true,
        data: value
      };

    } catch (parseError: any) {

      logger.error('Failed to parse security analysis response', {
        error: parseError.message,
        rawData: aiResponse.data
      });

      return {
        success: false,
        errors: [`JSON parsing failed: ${parseError.message}`]
      };
    }
  }

  static parseAnomalyDetection(aiResponse: AIServiceResponse): {
    success: boolean;
    data?: any;
    errors?: string[];
  } {
    if (!aiResponse.success || !aiResponse.data) {
      return {
        success: false,
        errors: ['AI service response was not successful']
      };
    }

    try {
      const parsedData = typeof aiResponse.data === 'string'
        ? JSON.parse(aiResponse.data)
        : aiResponse.data;

      const { error, value } = this.ANOMALY_SCHEMA.validate(parsedData, {
        abortEarly: false,
        stripUnknown: true
      });

      if (error) {
        const errors = error.details.map(detail => detail.message);
        logger.warn('Anomaly detection validation failed', { errors, data: parsedData });

        return {
          success: false,
          errors
        };
      }

      return {
        success: true,
        data: value
      };

    } catch (parseError: any) {
      logger.error('Failed to parse anomaly detection response', {
        error: parseError.message,
        rawData: aiResponse.data
      });

      return {
        success: false,
        errors: [`JSON parsing failed: ${parseError.message}`]
      };
    }
  }

  static validateRecommendation(recommendation: any): {
    valid: boolean;
    errors: string[];
  } {
    const { error } = this.RECOMMENDATION_SCHEMA.validate(recommendation);

    if (error) {
      return {
        valid: false,
        errors: error.details.map(detail => detail.message)
      };
    }

    return {
      valid: true,
      errors: []
    };
  }

  static sanitizeAIResponse(response: string): string {
    // Remove potential harmful content from AI responses
    return response
      .replace(/```json\s*/g, '')
      .replace(/```\s*/g, '')
      .replace(/^\s*[\r\n]/gm, '')
      .trim();
  }

  static extractCodeExamples(text: string): string[] {
    const codeBlockRegex = /```[\w]*\n?([\s\S]*?)\n?```/g;
    const matches = [];
    let match;

    while ((match = codeBlockRegex.exec(text)) !== null) {
      matches.push(match[1].trim());
    }

    return matches;
  }

  static formatRecommendationsForDisplay(recommendations: Recommendation[]): any[] {
    return recommendations.map(rec => ({
      ...rec,
      formattedImpact: `${rec.impact.estimatedImprovement} - ${rec.impact.description}`,
      formattedDifficulty: this.getDifficultyLabel(rec.implementation.difficulty),
      formattedTimeEstimate: this.formatTimeEstimate(rec.implementation.estimatedTimeHours),
      priorityScore: this.calculatePriorityScore(rec)
    }));
  }

  private static getDifficultyLabel(difficulty: number): string {
    const labels = {
      1: 'Very Easy',
      2: 'Easy',
      3: 'Medium',
      4: 'Hard',
      5: 'Very Hard'
    };
    return labels[difficulty as keyof typeof labels] || 'Unknown';
  }

  private static formatTimeEstimate(hours: number): string {
    if (hours < 1) {
      return `${Math.round(hours * 60)} minutes`;
    } else if (hours < 8) {
      return `${hours} hours`;
    } else {
      const days = Math.round(hours / 8);
      return `${days} day${days > 1 ? 's' : ''}`;
    }
  }

  private static calculatePriorityScore(recommendation: Recommendation): number {
    const priorityWeights = { low: 1, medium: 2, high: 3, critical: 4 };
    const difficultyWeights = { 1: 5, 2: 4, 3: 3, 4: 2, 5: 1 };

    const priorityWeight = priorityWeights[recommendation.priority];
    const difficultyWeight = difficultyWeights[recommendation.implementation.difficulty];

    return (priorityWeight * 2) + difficultyWeight;
  }
}