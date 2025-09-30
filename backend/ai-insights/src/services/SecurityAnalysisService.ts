import { OpenAIService } from './OpenAIService';
import { PromptTemplates } from '../prompts/PromptTemplates';
import {
  SecurityFinding,
  AIAnalysisResponse,
  Recommendation,
  TrendAnalysis,
  Anomaly,
  AIServiceConfig
} from '../types/analysis';
import { logger } from '../utils/logger';

export interface SecurityAnalysisRequest {
  projectId: string;
  findings: SecurityFinding[];
  previousScanData?: SecurityScanHistory;
  complianceRequirements?: string[];
  businessContext?: {
    industry: string;
    dataTypes: string[];
    userBase: number;
  };
}

export interface SecurityScanHistory {
  previousScore: number;
  previousFindings: SecurityFinding[];
  scanDate: Date;
  trends: SecurityTrend[];
}

export interface SecurityTrend {
  metric: 'vulnerability_count' | 'security_score' | 'compliance_score';
  direction: 'improving' | 'degrading' | 'stable';
  changePercent: number;
  timeframe: string;
}

export interface ThreatPrioritization {
  findingId: string;
  priority: number;
  reasoning: string;
  businessImpact: string;
  exploitability: 'high' | 'medium' | 'low';
  urgency: 'immediate' | 'within_week' | 'within_month';
  riskScore: number;
}

export interface SecurityAnomalyDetection {
  anomalies: SecurityAnomaly[];
  patterns: SecurityPattern[];
  riskAssessment: RiskAssessment;
}

export interface SecurityAnomaly {
  id: string;
  type: 'new_vulnerability_type' | 'severity_spike' | 'endpoint_concentration' | 'unusual_pattern';
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  detectedAt: Date;
  affectedEndpoints: string[];
  possibleCauses: string[];
  recommendedActions: string[];
}

export interface SecurityPattern {
  pattern: string;
  frequency: string;
  description: string;
  riskLevel: 'low' | 'medium' | 'high';
  recommendation: string;
}

export interface RiskAssessment {
  overallRisk: 'low' | 'medium' | 'high' | 'critical';
  factors: string[];
  mitigationStrategies: string[];
  complianceImpact: string;
}

export class SecurityAnalysisService {
  private openAIService: OpenAIService;

  constructor(config: AIServiceConfig) {
    this.openAIService = new OpenAIService(config);
  }

  async analyzeSecurityFindings(request: SecurityAnalysisRequest): Promise<AIAnalysisResponse> {
    const startTime = Date.now();

    try {
      logger.info('Starting security analysis', {
        projectId: request.projectId,
        findingsCount: request.findings.length
      });

      // Perform threat prioritization
      const threatPrioritization = await this.prioritizeThreats(request.findings, request.businessContext);

      // Generate security recommendations
      const recommendations = await this.generateSecurityRecommendations(
        request.findings,
        threatPrioritization,
        request.complianceRequirements
      );

      // Analyze security trends if historical data is available
      const trends = request.previousScanData
        ? await this.analyzeSecurityTrends(request.findings, request.previousScanData)
        : [];

      // Detect security anomalies
      const anomalyDetection = await this.detectSecurityAnomalies(request.findings, request.previousScanData);

      // Generate comprehensive AI analysis
      const aiAnalysis = await this.generateComprehensiveAnalysis({
        findings: request.findings,
        threatPrioritization,
        recommendations,
        trends,
        anomalies: anomalyDetection.anomalies,
        businessContext: request.businessContext,
        complianceRequirements: request.complianceRequirements
      });

      const processingTime = Date.now() - startTime;

      logger.info('Security analysis completed', {
        projectId: request.projectId,
        processingTimeMs: processingTime,
        recommendationsCount: recommendations.length,
        threatsIdentified: threatPrioritization.length
      });

      return {
        analysisId: `sec_analysis_${Date.now()}`,
        projectId: request.projectId,
        dataType: 'security',
        insights: {
          summary: aiAnalysis.summary,
          recommendations,
          trends,
          anomalies: anomalyDetection.anomalies.map(a => ({
            id: a.id,
            type: 'security' as const,
            timestamp: a.detectedAt,
            value: 1,
            expectedRange: { min: 0, max: 0 },
            severity: a.severity,
            description: a.description,
            possibleCauses: a.possibleCauses,
            suggestedActions: a.recommendedActions
          }))
        },
        confidence: aiAnalysis.confidence,
        generatedAt: new Date(),
        metadata: {
          modelUsed: aiAnalysis.modelUsed,
          tokensUsed: aiAnalysis.tokensUsed,
          processingTimeMs: processingTime
        }
      };

    } catch (error: any) {
      logger.error('Security analysis failed', {
        projectId: request.projectId,
        error: error.message,
        processingTimeMs: Date.now() - startTime
      });

      throw new Error(`Security analysis failed: ${error.message}`);
    }
  }

  async prioritizeThreats(
    findings: SecurityFinding[],
    businessContext?: SecurityAnalysisRequest['businessContext']
  ): Promise<ThreatPrioritization[]> {
    if (findings.length === 0) {
      return Promise.resolve([]);
    }

    const prompt = this.buildThreatPrioritizationPrompt(findings, businessContext);

    const response = await this.openAIService.generateStructuredAnalysis<{
      threatPrioritization: ThreatPrioritization[];
    }>(
      prompt,
      'You are a cybersecurity expert specializing in threat assessment and risk prioritization. Analyze security findings and prioritize them based on business impact, exploitability, and urgency.',
      {
        type: 'object',
        required: ['threatPrioritization'],
        properties: {
          threatPrioritization: {
            type: 'array',
            items: {
              type: 'object',
              required: ['findingId', 'priority', 'reasoning', 'businessImpact', 'exploitability', 'urgency', 'riskScore'],
              properties: {
                findingId: { type: 'string' },
                priority: { type: 'number' },
                reasoning: { type: 'string' },
                businessImpact: { type: 'string' },
                exploitability: { type: 'string', enum: ['high', 'medium', 'low'] },
                urgency: { type: 'string', enum: ['immediate', 'within_week', 'within_month'] },
                riskScore: { type: 'number' }
              }
            }
          }
        }
      },
      { temperature: 0.3, maxTokens: 2000 }
    );

    if (!response.success || !response.data) {
      logger.error('Failed to prioritize threats', { error: response.error });
      return Promise.resolve(this.fallbackThreatPrioritization(findings));
    }

    return response.data.threatPrioritization;
  }

  async generateSecurityRecommendations(
    findings: SecurityFinding[],
    threatPrioritization: ThreatPrioritization[],
    complianceRequirements?: string[]
  ): Promise<Recommendation[]> {
    if (findings.length === 0) {
      return [];
    }

    const prompt = this.buildSecurityRecommendationsPrompt(
      findings,
      threatPrioritization,
      complianceRequirements
    );

    const response = await this.openAIService.generateStructuredAnalysis<{
      recommendations: Recommendation[];
    }>(
      prompt,
      'You are a security consultant providing actionable remediation recommendations. Focus on practical, implementable solutions that address the highest priority security risks.',
      {
        type: 'object',
        required: ['recommendations'],
        properties: {
          recommendations: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'title', 'description', 'category', 'priority', 'impact', 'implementation', 'tags'],
              properties: {
                id: { type: 'string' },
                title: { type: 'string' },
                description: { type: 'string' },
                category: { type: 'string', enum: ['security', 'compliance', 'best-practice'] },
                priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
                impact: {
                  type: 'object',
                  required: ['description', 'estimatedImprovement', 'metrics'],
                  properties: {
                    description: { type: 'string' },
                    estimatedImprovement: { type: 'string' },
                    metrics: { type: 'array', items: { type: 'string' } }
                  }
                },
                implementation: {
                  type: 'object',
                  required: ['difficulty', 'estimatedTimeHours', 'steps'],
                  properties: {
                    difficulty: { type: 'number', minimum: 1, maximum: 5 },
                    estimatedTimeHours: { type: 'number' },
                    steps: { type: 'array', items: { type: 'string' } },
                    codeExamples: { type: 'array', items: { type: 'string' } }
                  }
                },
                tags: { type: 'array', items: { type: 'string' } }
              }
            }
          }
        }
      },
      { temperature: 0.4, maxTokens: 3000 }
    );

    if (!response.success || !response.data) {
      logger.error('Failed to generate security recommendations', { error: response.error });
      return this.fallbackSecurityRecommendations(findings);
    }

    return response.data.recommendations.map((rec: any, index: number) => ({
      ...rec,
      id: rec.id || `sec_rec_${index + 1}`
    }));
  }

  async analyzeSecurityTrends(
    currentFindings: SecurityFinding[],
    previousScanData: SecurityScanHistory
  ): Promise<TrendAnalysis[]> {
    const prompt = this.buildSecurityTrendsPrompt(currentFindings, previousScanData);

    const response = await this.openAIService.generateStructuredAnalysis<{
      trends: TrendAnalysis[];
    }>(
      prompt,
      'You are a security analyst specializing in trend analysis. Compare current and historical security data to identify meaningful trends and patterns.',
      {
        type: 'object',
        required: ['trends'],
        properties: {
          trends: {
            type: 'array',
            items: {
              type: 'object',
              required: ['metric', 'trend', 'direction', 'confidence', 'timeframe', 'description', 'significance'],
              properties: {
                metric: { type: 'string' },
                trend: { type: 'string', enum: ['improving', 'degrading', 'stable', 'volatile'] },
                direction: { type: 'string', enum: ['up', 'down', 'flat'] },
                confidence: { type: 'number', minimum: 0, maximum: 1 },
                timeframe: { type: 'string' },
                description: { type: 'string' },
                significance: { type: 'string', enum: ['low', 'medium', 'high'] }
              }
            }
          }
        }
      },
      { temperature: 0.3, maxTokens: 1500 }
    );

    if (!response.success || !response.data) {
      logger.error('Failed to analyze security trends', { error: response.error });
      return this.fallbackSecurityTrends(currentFindings, previousScanData);
    }

    return response.data.trends;
  }

  async detectSecurityAnomalies(
    findings: SecurityFinding[],
    previousScanData?: SecurityScanHistory
  ): Promise<SecurityAnomalyDetection> {
    // Statistical anomaly detection
    const statisticalAnomalies = this.detectStatisticalAnomalies(findings, previousScanData);

    // Pattern-based anomaly detection
    const patternAnomalies = this.detectPatternAnomalies(findings);

    // AI-powered anomaly analysis
    const aiAnomalies = await this.detectAIAnomalies(findings, previousScanData);

    const allAnomalies = [...statisticalAnomalies, ...patternAnomalies, ...aiAnomalies];
    const patterns = this.identifySecurityPatterns(findings);
    const riskAssessment = this.assessOverallRisk(findings, allAnomalies);

    return {
      anomalies: allAnomalies,
      patterns,
      riskAssessment
    };
  }

  private buildThreatPrioritizationPrompt(
    findings: SecurityFinding[],
    businessContext?: SecurityAnalysisRequest['businessContext']
  ): string {
    const findingsData = findings.map(f => ({
      id: f.id,
      severity: f.severity,
      category: f.category,
      title: f.title,
      description: f.description,
      endpoint: f.endpoint,
      cweId: f.cweId,
      evidence: f.evidence
    }));

    const contextInfo = businessContext ? `
Business Context:
- Industry: ${businessContext.industry}
- Data Types: ${businessContext.dataTypes.join(', ')}
- User Base: ${businessContext.userBase} users
` : '';

    return `Analyze and prioritize the following security findings based on business impact, exploitability, and urgency:

${contextInfo}

Security Findings:
${JSON.stringify(findingsData, null, 2)}

For each finding, provide:
1. Priority ranking (1 = highest priority)
2. Detailed reasoning for the priority
3. Business impact assessment
4. Exploitability level (high/medium/low)
5. Urgency classification (immediate/within_week/within_month)
6. Overall risk score (1-100)

Consider factors such as:
- Potential for data breach
- Ease of exploitation
- Business criticality of affected endpoints
- Compliance implications
- Potential financial impact
- Reputation damage risk`;
  }

  private buildSecurityRecommendationsPrompt(
    findings: SecurityFinding[],
    threatPrioritization: ThreatPrioritization[],
    complianceRequirements?: string[]
  ): string {
    const prioritizedFindings = findings
      .map(f => ({
        ...f,
        priority: threatPrioritization.find(t => t.findingId === f.id)?.priority || 999
      }))
      .sort((a, b) => a.priority - b.priority);

    const complianceInfo = complianceRequirements?.length ? `
Compliance Requirements: ${complianceRequirements.join(', ')}
` : '';

    return `Generate specific, actionable security recommendations based on the following prioritized findings:

${complianceInfo}

Prioritized Security Findings:
${JSON.stringify(prioritizedFindings, null, 2)}

Threat Prioritization:
${JSON.stringify(threatPrioritization, null, 2)}

For each recommendation, provide:
1. Clear, actionable title
2. Detailed implementation description
3. Expected security improvement
4. Implementation difficulty (1-5 scale)
5. Estimated time to implement
6. Step-by-step implementation guide
7. Code examples where applicable
8. Relevant tags for categorization

Focus on:
- Highest priority threats first
- Practical, implementable solutions
- Cost-effective security improvements
- Compliance alignment
- Long-term security posture improvement`;
  }

  private buildSecurityTrendsPrompt(
    currentFindings: SecurityFinding[],
    previousScanData: SecurityScanHistory
  ): string {
    const currentStats = this.calculateSecurityStats(currentFindings);
    const previousStats = this.calculateSecurityStats(previousScanData.previousFindings);

    return `Analyze security trends by comparing current and previous scan results:

Current Scan Results:
- Total Findings: ${currentStats.total}
- Critical: ${currentStats.critical}
- High: ${currentStats.high}
- Medium: ${currentStats.medium}
- Low: ${currentStats.low}
- Categories: ${JSON.stringify(currentStats.categories)}

Previous Scan Results (${previousScanData.scanDate.toISOString()}):
- Total Findings: ${previousStats.total}
- Critical: ${previousStats.critical}
- High: ${previousStats.high}
- Medium: ${previousStats.medium}
- Low: ${previousStats.low}
- Categories: ${JSON.stringify(previousStats.categories)}
- Previous Score: ${previousScanData.previousScore}

Identify trends in:
1. Overall security posture
2. Vulnerability counts by severity
3. New vulnerability categories
4. Resolved vs. new issues
5. Security score changes
6. Compliance improvements/degradations

Provide confidence levels and significance assessments for each trend.`;
  }
  private detectStatisticalAnomalies(
    findings: SecurityFinding[],
    previousScanData?: SecurityScanHistory
  ): SecurityAnomaly[] {
    const anomalies: SecurityAnomaly[] = [];

    if (!previousScanData) {
      return anomalies;
    }

    const currentStats = this.calculateSecurityStats(findings);
    const previousStats = this.calculateSecurityStats(previousScanData.previousFindings);

    // Detect severity spikes
    const criticalIncrease = currentStats.critical - previousStats.critical;
    if (criticalIncrease > 2) {
      anomalies.push({
        id: `anom_critical_spike_${Date.now()}`,
        type: 'severity_spike',
        description: `Significant increase in critical vulnerabilities: +${criticalIncrease}`,
        severity: 'critical',
        detectedAt: new Date(),
        affectedEndpoints: findings
          .filter(f => f.severity === 'critical')
          .map(f => f.endpoint),
        possibleCauses: [
          'New code deployment with security issues',
          'Configuration changes',
          'Updated security scanning rules'
        ],
        recommendedActions: [
          'Review recent deployments',
          'Audit configuration changes',
          'Prioritize critical vulnerability fixes'
        ]
      });
    }

    // Detect new vulnerability types
    const currentCategories = new Set(findings.map(f => f.category));
    const previousCategories = new Set(previousScanData.previousFindings.map(f => f.category));
    const newCategories = [...currentCategories].filter(c => !previousCategories.has(c));

    if (newCategories.length > 0) {
      anomalies.push({
        id: `anom_new_vuln_types_${Date.now()}`,
        type: 'new_vulnerability_type',
        description: `New vulnerability categories detected: ${newCategories.join(', ')}`,
        severity: 'medium',
        detectedAt: new Date(),
        affectedEndpoints: findings
          .filter(f => newCategories.includes(f.category))
          .map(f => f.endpoint),
        possibleCauses: [
          'New attack vectors introduced',
          'Enhanced security scanning capabilities',
          'Changes in application architecture'
        ],
        recommendedActions: [
          'Investigate new vulnerability types',
          'Update security policies',
          'Enhance monitoring for new attack vectors'
        ]
      });
    }

    return anomalies;
  }

  private detectPatternAnomalies(findings: SecurityFinding[]): SecurityAnomaly[] {
    const anomalies: SecurityAnomaly[] = [];

    // Detect endpoint concentration anomalies
    const endpointCounts = findings.reduce((acc, f) => {
      acc[f.endpoint] = (acc[f.endpoint] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const maxCount = Math.max(...Object.values(endpointCounts));
    const avgCount = Object.values(endpointCounts).reduce((a, b) => a + b, 0) / Object.keys(endpointCounts).length;

    if (maxCount > avgCount * 3) {
      const concentratedEndpoint = Object.entries(endpointCounts)
        .find(([, count]) => count === maxCount)?.[0];

      if (concentratedEndpoint) {
        anomalies.push({
          id: `anom_endpoint_concentration_${Date.now()}`,
          type: 'endpoint_concentration',
          description: `High concentration of vulnerabilities in endpoint: ${concentratedEndpoint} (${maxCount} findings)`,
          severity: 'high',
          detectedAt: new Date(),
          affectedEndpoints: [concentratedEndpoint],
          possibleCauses: [
            'Complex endpoint with multiple attack vectors',
            'Insufficient input validation',
            'Legacy code with security debt'
          ],
          recommendedActions: [
            'Prioritize security review of this endpoint',
            'Implement comprehensive input validation',
            'Consider endpoint refactoring'
          ]
        });
      }
    }

    return anomalies;
  }

  private async detectAIAnomalies(
    findings: SecurityFinding[],
    previousScanData?: SecurityScanHistory
  ): Promise<SecurityAnomaly[]> {
    if (!previousScanData || findings.length === 0) {
      return [];
    }

    const prompt = `Analyze the following security data for unusual patterns or anomalies:

Current Findings:
${JSON.stringify(findings.slice(0, 20), null, 2)} ${findings.length > 20 ? `... and ${findings.length - 20} more` : ''}

Previous Scan Data:
${JSON.stringify(previousScanData.previousFindings.slice(0, 10), null, 2)} ${previousScanData.previousFindings.length > 10 ? `... and ${previousScanData.previousFindings.length - 10} more` : ''}

Identify any unusual patterns, anomalies, or concerning trends that might indicate:
1. Systematic security issues
2. Attack patterns
3. Configuration problems
4. Unusual vulnerability clustering

Focus on patterns that might not be obvious from simple statistical analysis.`;

    const response = await this.openAIService.generateStructuredAnalysis<{
      anomalies: Omit<SecurityAnomaly, 'id' | 'detectedAt'>[];
    }>(
      prompt,
      'You are a cybersecurity expert specializing in anomaly detection. Identify unusual patterns in security scan data.',
      {
        type: 'object',
        required: ['anomalies'],
        properties: {
          anomalies: {
            type: 'array',
            items: {
              type: 'object',
              required: ['type', 'description', 'severity', 'affectedEndpoints', 'possibleCauses', 'recommendedActions'],
              properties: {
                type: { type: 'string' },
                description: { type: 'string' },
                severity: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
                affectedEndpoints: { type: 'array', items: { type: 'string' } },
                possibleCauses: { type: 'array', items: { type: 'string' } },
                recommendedActions: { type: 'array', items: { type: 'string' } }
              }
            }
          }
        }
      },
      { temperature: 0.4, maxTokens: 1500 }
    );

    if (!response.success || !response.data) {
      return [];
    }

    return response.data.anomalies.map((anomaly: any, index: number) => ({
      ...anomaly,
      id: `ai_anom_${Date.now()}_${index}`,
      detectedAt: new Date(),
      type: anomaly.type as SecurityAnomaly['type']
    }));
  }
  private identifySecurityPatterns(findings: SecurityFinding[]): SecurityPattern[] {
    const patterns: SecurityPattern[] = [];

    // Analyze category patterns
    const categoryFreq = findings.reduce((acc, f) => {
      acc[f.category] = (acc[f.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    Object.entries(categoryFreq).forEach(([category, count]) => {
      if (count >= 3) {
        patterns.push({
          pattern: `Recurring ${category} vulnerabilities`,
          frequency: `${count} occurrences`,
          description: `Multiple instances of ${category} vulnerabilities detected across different endpoints`,
          riskLevel: count >= 5 ? 'high' : 'medium',
          recommendation: `Implement systematic ${category} prevention measures`
        });
      }
    });

    // Analyze endpoint patterns
    const endpointPatterns = findings.reduce((acc, f) => {
      const pathSegments = f.endpoint.split('/').filter(Boolean);
      pathSegments.forEach(segment => {
        if (segment.startsWith(':') || segment.includes('{')) return; // Skip parameters
        acc[segment] = (acc[segment] || 0) + 1;
      });
      return acc;
    }, {} as Record<string, number>);

    Object.entries(endpointPatterns).forEach(([segment, count]) => {
      if (count >= 3) {
        patterns.push({
          pattern: `Vulnerabilities in /${segment}/* endpoints`,
          frequency: `${count} affected endpoints`,
          description: `Multiple vulnerabilities found in endpoints containing /${segment}/`,
          riskLevel: count >= 5 ? 'high' : 'medium',
          recommendation: `Review security implementation for /${segment}/ endpoint family`
        });
      }
    });

    return patterns;
  }

  private assessOverallRisk(findings: SecurityFinding[], anomalies: SecurityAnomaly[]): RiskAssessment {
    const stats = this.calculateSecurityStats(findings);
    const criticalAnomalies = anomalies.filter(a => a.severity === 'critical').length;
    const highAnomalies = anomalies.filter(a => a.severity === 'high').length;

    let overallRisk: RiskAssessment['overallRisk'] = 'low';
    const factors: string[] = [];
    const mitigationStrategies: string[] = [];

    if (stats.critical > 0 || criticalAnomalies > 0) {
      overallRisk = 'critical';
      factors.push(`${stats.critical} critical vulnerabilities`);
      if (criticalAnomalies > 0) {
        factors.push(`${criticalAnomalies} critical security anomalies`);
      }
      mitigationStrategies.push('Immediate remediation of critical vulnerabilities');
      mitigationStrategies.push('Emergency security review');
    } else if (stats.high > 3 || highAnomalies > 1) {
      overallRisk = 'high';
      factors.push(`${stats.high} high-severity vulnerabilities`);
      if (highAnomalies > 0) {
        factors.push(`${highAnomalies} high-severity anomalies`);
      }
      mitigationStrategies.push('Prioritize high-severity vulnerability fixes');
      mitigationStrategies.push('Implement additional security controls');
    } else if (stats.medium > 5) {
      overallRisk = 'medium';
      factors.push(`${stats.medium} medium-severity vulnerabilities`);
      mitigationStrategies.push('Systematic remediation of medium-severity issues');
      mitigationStrategies.push('Enhance security testing processes');
    }

    const complianceImpact = overallRisk === 'critical' || overallRisk === 'high'
      ? 'High risk of compliance violations and potential regulatory penalties'
      : 'Manageable compliance risk with proper remediation';

    return {
      overallRisk,
      factors,
      mitigationStrategies,
      complianceImpact
    };
  }

  private async generateComprehensiveAnalysis(data: {
    findings: SecurityFinding[];
    threatPrioritization: ThreatPrioritization[];
    recommendations: Recommendation[];
    trends: TrendAnalysis[];
    anomalies: SecurityAnomaly[];
    businessContext?: SecurityAnalysisRequest['businessContext'];
    complianceRequirements?: string[];
  }): Promise<{ summary: string; confidence: number; modelUsed: string; tokensUsed: number }> {
    const template = PromptTemplates.getTemplate('security_analysis_v1');
    if (!template) {
      throw new Error('Security analysis template not found');
    }

    const variables = {
      security_score: this.calculateOverallSecurityScore(data.findings),
      total_findings: data.findings.length,
      critical_count: data.findings.filter(f => f.severity === 'critical').length,
      high_count: data.findings.filter(f => f.severity === 'high').length,
      medium_count: data.findings.filter(f => f.severity === 'medium').length,
      low_count: data.findings.filter(f => f.severity === 'low').length,
      security_findings: JSON.stringify(data.findings.slice(0, 10), null, 2),
      compliance_status: JSON.stringify({
        requirements: data.complianceRequirements || [],
        overallCompliance: this.calculateComplianceScore(data.findings)
      }, null, 2),
      previous_scan_data: JSON.stringify(data.trends, null, 2)
    };

    const prompt = PromptTemplates.renderTemplate(template, variables);

    const response = await this.openAIService.generateStructuredAnalysis<{
      summary: string;
      securityScore: number;
      riskLevel: string;
      confidence: number;
    }>(
      prompt,
      'You are a senior cybersecurity consultant providing comprehensive security analysis. Focus on actionable insights and clear risk communication.',
      {
        type: 'object',
        required: ['summary', 'securityScore', 'riskLevel', 'confidence'],
        properties: {
          summary: { type: 'string' },
          securityScore: { type: 'number', minimum: 0, maximum: 100 },
          riskLevel: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
          confidence: { type: 'number', minimum: 0, maximum: 1 }
        }
      },
      { temperature: 0.3, maxTokens: 1000 }
    );

    if (!response.success || !response.data) {
      return {
        summary: 'Security analysis completed with limited AI insights due to processing error.',
        confidence: 0.5,
        modelUsed: 'fallback',
        tokensUsed: 0
      };
    }

    return {
      summary: response.data.summary,
      confidence: response.data.confidence,
      modelUsed: response.metadata.modelUsed,
      tokensUsed: response.metadata.tokensUsed
    };
  }
  // Fallback methods for when AI analysis fails
  private fallbackThreatPrioritization(findings: SecurityFinding[]): ThreatPrioritization[] {
    return findings
      .map((finding, index) => ({
        findingId: finding.id,
        priority: this.calculatePriorityScore(finding),
        reasoning: `Prioritized based on severity (${finding.severity}) and category (${finding.category})`,
        businessImpact: this.assessBusinessImpact(finding),
        exploitability: this.assessExploitability(finding),
        urgency: this.assessUrgency(finding),
        riskScore: this.calculateRiskScore(finding)
      }))
      .sort((a, b) => a.priority - b.priority);
  }

  private fallbackSecurityRecommendations(findings: SecurityFinding[]): Recommendation[] {
    const recommendations: Recommendation[] = [];
    const categories = [...new Set(findings.map(f => f.category))];

    categories.forEach((category, index) => {
      const categoryFindings = findings.filter(f => f.category === category);
      const highestSeverity = this.getHighestSeverity(categoryFindings);

      recommendations.push({
        id: `fallback_rec_${index + 1}`,
        title: `Address ${category} vulnerabilities`,
        description: `Implement security measures to address ${categoryFindings.length} ${category} vulnerabilities`,
        category: 'security',
        priority: this.mapSeverityToPriority(highestSeverity),
        impact: {
          description: `Reduces ${category} attack surface`,
          estimatedImprovement: `${Math.min(categoryFindings.length * 10, 50)}% risk reduction`,
          metrics: ['security_score', 'vulnerability_count']
        },
        implementation: {
          difficulty: this.estimateDifficulty(category),
          estimatedTimeHours: categoryFindings.length * 4,
          steps: [
            `Review all ${category} findings`,
            'Implement appropriate security controls',
            'Test security improvements',
            'Update security documentation'
          ]
        },
        tags: [category.toLowerCase().replace(/\s+/g, '-'), 'security', 'vulnerability']
      });
    });

    return recommendations;
  }

  private fallbackSecurityTrends(
    currentFindings: SecurityFinding[],
    previousScanData: SecurityScanHistory
  ): TrendAnalysis[] {
    const currentStats = this.calculateSecurityStats(currentFindings);
    const previousStats = this.calculateSecurityStats(previousScanData.previousFindings);

    const trends: TrendAnalysis[] = [];

    // Vulnerability count trend
    const totalChange = currentStats.total - previousStats.total;
    trends.push({
      metric: 'total_vulnerabilities',
      trend: totalChange > 0 ? 'degrading' : totalChange < 0 ? 'improving' : 'stable',
      direction: totalChange > 0 ? 'up' : totalChange < 0 ? 'down' : 'flat',
      confidence: 0.8,
      timeframe: 'since last scan',
      description: `Total vulnerabilities ${totalChange > 0 ? 'increased' : totalChange < 0 ? 'decreased' : 'remained stable'} by ${Math.abs(totalChange)}`,
      significance: Math.abs(totalChange) > 5 ? 'high' : Math.abs(totalChange) > 2 ? 'medium' : 'low'
    });

    // Critical vulnerabilities trend
    const criticalChange = currentStats.critical - previousStats.critical;
    if (criticalChange !== 0) {
      trends.push({
        metric: 'critical_vulnerabilities',
        trend: criticalChange > 0 ? 'degrading' : 'improving',
        direction: criticalChange > 0 ? 'up' : 'down',
        confidence: 0.9,
        timeframe: 'since last scan',
        description: `Critical vulnerabilities ${criticalChange > 0 ? 'increased' : 'decreased'} by ${Math.abs(criticalChange)}`,
        significance: 'high'
      });
    }

    return trends;
  }

  // Helper methods
  private calculateSecurityStats(findings: SecurityFinding[]) {
    const stats = {
      total: findings.length,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      categories: {} as Record<string, number>
    };

    findings.forEach(finding => {
      stats[finding.severity]++;
      stats.categories[finding.category] = (stats.categories[finding.category] || 0) + 1;
    });

    return stats;
  }

  private calculateOverallSecurityScore(findings: SecurityFinding[]): number {
    if (findings.length === 0) return 100;

    const stats = this.calculateSecurityStats(findings);
    let score = 100;

    score -= stats.critical * 25;
    score -= stats.high * 15;
    score -= stats.medium * 8;
    score -= stats.low * 3;

    return Math.max(0, score);
  }

  private calculateComplianceScore(findings: SecurityFinding[]): number {
    // Simplified compliance scoring based on OWASP categories
    const owaspCategories = new Set(findings.map(f => f.owaspCategory).filter(Boolean));
    const maxCategories = 10; // OWASP Top 10

    return Math.max(0, 100 - (owaspCategories.size / maxCategories) * 100);
  }

  private calculatePriorityScore(finding: SecurityFinding): number {
    const severityScores = { critical: 1, high: 2, medium: 3, low: 4 };
    return severityScores[finding.severity] || 5;
  }

  private assessBusinessImpact(finding: SecurityFinding): string {
    const impactMap = {
      critical: 'Potential for complete system compromise and data breach',
      high: 'Significant risk of data exposure or system disruption',
      medium: 'Moderate risk of security incident',
      low: 'Limited security risk with minimal business impact'
    };
    return impactMap[finding.severity] || 'Unknown business impact';
  }

  private assessExploitability(finding: SecurityFinding): 'high' | 'medium' | 'low' {
    const exploitabilityMap = {
      critical: 'high' as const,
      high: 'high' as const,
      medium: 'medium' as const,
      low: 'low' as const
    };
    return exploitabilityMap[finding.severity] || 'medium';
  }

  private assessUrgency(finding: SecurityFinding): 'immediate' | 'within_week' | 'within_month' {
    const urgencyMap = {
      critical: 'immediate' as const,
      high: 'within_week' as const,
      medium: 'within_month' as const,
      low: 'within_month' as const
    };
    return urgencyMap[finding.severity] || 'within_month';
  }

  private calculateRiskScore(finding: SecurityFinding): number {
    const severityScores = { critical: 90, high: 70, medium: 50, low: 30 };
    return severityScores[finding.severity] || 25;
  }

  private getHighestSeverity(findings: SecurityFinding[]): SecurityFinding['severity'] {
    const severityOrder = ['critical', 'high', 'medium', 'low'];
    for (const severity of severityOrder) {
      if (findings.some(f => f.severity === severity)) {
        return severity as SecurityFinding['severity'];
      }
    }
    return 'low';
  }

  private mapSeverityToPriority(severity: SecurityFinding['severity']): Recommendation['priority'] {
    const priorityMap = {
      critical: 'critical' as const,
      high: 'high' as const,
      medium: 'medium' as const,
      low: 'low' as const
    };
    return priorityMap[severity] || 'low';
  }

  private estimateDifficulty(category: string): 1 | 2 | 3 | 4 | 5 {
    const difficultyMap: Record<string, 1 | 2 | 3 | 4 | 5> = {
      'SQL Injection': 3,
      'Cross-Site Scripting': 2,
      'Authentication': 4,
      'Authorization': 4,
      'Security Headers': 1,
      'Input Validation': 2,
      'Cryptography': 5,
      'Session Management': 3
    };
    return difficultyMap[category] || 3;
  }
}