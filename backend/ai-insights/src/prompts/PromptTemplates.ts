import { AIPromptTemplate } from '../types/analysis';

export class PromptTemplates {
    static readonly PERFORMANCE_ANALYSIS: AIPromptTemplate = {
        id: 'performance_analysis_v1',
        name: 'Performance Analysis',
        category: 'performance',
        version: '1.0.0',
        description: 'Analyzes API performance metrics and generates insights',
        variables: ['metrics_summary', 'endpoint_metrics', 'time_series_data', 'anomalies'],
        template: `Analyze the following API performance data and provide comprehensive insights:

## Performance Summary
- Total Requests: {{total_requests}}
- Average Latency: {{avg_latency}}ms
- P95 Latency: {{p95_latency}}ms
- P99 Latency: {{p99_latency}}ms
- Average Throughput: {{avg_throughput}} RPS
- Peak Throughput: {{peak_throughput}} RPS
- Error Rate: {{error_rate}}%
- Uptime: {{uptime}}%

## Endpoint Performance
{{endpoint_metrics}}

## Detected Anomalies
{{anomalies}}

## Time Series Trends
{{time_series_data}}

Please provide a comprehensive analysis including:
1. Overall performance health assessment
2. Key performance trends and patterns
3. Identified bottlenecks and performance issues
4. Comparison to industry benchmarks (if applicable)
5. Specific, actionable optimization recommendations
6. Risk assessment for current performance levels

Format your response as JSON with this structure:
{
  "summary": "Concise overall assessment of API performance health",
  "healthScore": 85,
  "trends": [
    {
      "metric": "latency",
      "trend": "improving|degrading|stable|volatile",
      "direction": "up|down|flat",
      "confidence": 0.85,
      "timeframe": "last 24 hours",
      "description": "Detailed trend description",
      "significance": "low|medium|high"
    }
  ],
  "bottlenecks": [
    {
      "type": "endpoint|database|network|cpu|memory",
      "description": "Detailed bottleneck description",
      "impact": "high|medium|low",
      "affectedEndpoints": ["/api/users", "/api/orders"]
    }
  ],
  "recommendations": [
    {
      "title": "Optimize database queries",
      "description": "Detailed recommendation description",
      "category": "performance",
      "priority": "high|medium|low|critical",
      "impact": {
        "description": "Expected improvement description",
        "estimatedImprovement": "30% latency reduction",
        "metrics": ["latency", "throughput"]
      },
      "implementation": {
        "difficulty": 3,
        "estimatedTimeHours": 8,
        "steps": ["Step 1", "Step 2", "Step 3"],
        "codeExamples": ["SELECT * FROM users WHERE id = $1"]
      },
      "tags": ["database", "optimization", "sql"]
    }
  ],
  "benchmarkComparison": {
    "industry": "e-commerce|saas|fintech|general",
    "percentile": 75,
    "comparison": "above|below|at average",
    "details": "Comparison details"
  },
  "riskAssessment": {
    "level": "low|medium|high|critical",
    "factors": ["High error rate on critical endpoints"],
    "recommendations": ["Implement circuit breakers"]
  }
}`
    };

    static readonly SECURITY_ANALYSIS: AIPromptTemplate = {
        id: 'security_analysis_v1',
        name: 'Security Analysis',
        category: 'security',
        version: '1.0.0',
        description: 'Analyzes security findings and generates threat assessments',
        variables: ['security_findings', 'scan_results', 'compliance_status'],
        template: `Analyze the following security scan results and provide comprehensive security insights:

## Security Scan Results
- Overall Security Score: {{security_score}}/100
- Total Findings: {{total_findings}}
- Critical: {{critical_count}}
- High: {{high_count}}
- Medium: {{medium_count}}
- Low: {{low_count}}

## Detailed Findings
{{security_findings}}

## OWASP Compliance Status
{{compliance_status}}

## Previous Scan Comparison
{{previous_scan_data}}

Please provide a comprehensive security analysis including:
1. Overall security posture assessment
2. Threat prioritization and risk analysis
3. OWASP Top 10 compliance evaluation
4. Specific remediation recommendations
5. Security trend analysis
6. Compliance and regulatory considerations

Format your response as JSON with this structure:
{
  "summary": "Overall security posture assessment",
  "securityScore": 75,
  "riskLevel": "low|medium|high|critical",
  "threatPrioritization": [
    {
      "findingId": "sql_injection_001",
      "severity": "critical",
      "priority": 1,
      "reasoning": "Why this threat should be prioritized",
      "businessImpact": "Potential data breach affecting user data",
      "exploitability": "high|medium|low",
      "urgency": "immediate|within_week|within_month"
    }
  ],
  "owaspCompliance": {
    "overallScore": 7.5,
    "categories": [
      {
        "category": "A01:2021 – Broken Access Control",
        "status": "compliant|partial|non_compliant",
        "score": 8.0,
        "findings": ["Finding IDs related to this category"],
        "recommendations": ["Specific recommendations"]
      }
    ]
  },
  "recommendations": [
    {
      "title": "Implement input validation",
      "description": "Add comprehensive input validation to prevent injection attacks",
      "category": "security",
      "priority": "critical",
      "impact": {
        "description": "Prevents SQL injection and XSS attacks",
        "estimatedRiskReduction": "80%",
        "metrics": ["security_score", "vulnerability_count"]
      },
      "implementation": {
        "difficulty": 2,
        "estimatedTimeHours": 16,
        "steps": ["Implement validation middleware", "Add sanitization", "Update tests"],
        "codeExamples": ["const sanitized = validator.escape(input);"]
      },
      "tags": ["input-validation", "injection-prevention"]
    }
  ],
  "trendAnalysis": {
    "direction": "improving|degrading|stable",
    "keyChanges": ["New vulnerabilities introduced", "Fixed issues"],
    "securityScoreChange": "+5 points since last scan",
    "emergingThreats": ["New attack vectors identified"]
  },
  "complianceStatus": {
    "frameworks": ["OWASP", "PCI-DSS", "SOC2"],
    "overallCompliance": 85,
    "gaps": ["Missing security headers", "Weak authentication"],
    "nextSteps": ["Implement missing controls"]
  }
}`
    };

    static readonly OPTIMIZATION_RECOMMENDATIONS: AIPromptTemplate = {
        id: 'optimization_recommendations_v1',
        name: 'Optimization Recommendations',
        category: 'optimization',
        version: '1.0.0',
        description: 'Generates specific optimization recommendations based on performance and security data',
        variables: ['performance_data', 'security_data', 'stack_info', 'current_architecture'],
        template: `Based on the following performance and security analysis, generate specific optimization recommendations:

## Performance Analysis Results
{{performance_analysis}}

## Security Analysis Results
{{security_analysis}}

## Technology Stack
{{stack_info}}

## Current Architecture
{{architecture_info}}

## Resource Constraints
{{resource_constraints}}

Generate optimization recommendations that are:
1. Specific and actionable
2. Prioritized by impact and effort
3. Tailored to the technology stack
4. Include implementation guidance
5. Consider resource constraints

Format your response as JSON with this structure:
{
  "executiveSummary": "High-level summary of optimization opportunities",
  "prioritizedRecommendations": [
    {
      "id": "opt_001",
      "title": "Implement database connection pooling",
      "description": "Detailed description of the optimization",
      "category": "performance|security|cost|scalability",
      "priority": "critical|high|medium|low",
      "impact": {
        "performance": "30% latency reduction",
        "security": "Reduced attack surface",
        "cost": "$500/month savings",
        "scalability": "2x capacity increase"
      },
      "effort": {
        "difficulty": 3,
        "estimatedHours": 16,
        "skillsRequired": ["Database administration", "Node.js"],
        "resourcesNeeded": ["1 backend developer", "DBA consultation"]
      },
      "implementation": {
        "phases": [
          {
            "phase": "Planning",
            "duration": "2 days",
            "tasks": ["Analyze current connections", "Choose pooling library"]
          }
        ],
        "codeExamples": [
          {
            "language": "javascript",
            "description": "Connection pool setup",
            "code": "const pool = new Pool({ max: 20, idleTimeoutMillis: 30000 });"
          }
        ],
        "configurationChanges": [
          {
            "file": "database.js",
            "changes": "Add connection pooling configuration"
          }
        ],
        "testingStrategy": "Load test with 1000 concurrent connections",
        "rollbackPlan": "Keep old connection method as fallback"
      },
      "risks": [
        {
          "risk": "Connection pool exhaustion",
          "mitigation": "Implement proper monitoring and alerting",
          "probability": "low"
        }
      ],
      "dependencies": ["Database upgrade", "Monitoring setup"],
      "successMetrics": [
        "Average latency < 100ms",
        "Connection errors < 0.1%",
        "CPU usage reduction > 20%"
      ],
      "tags": ["database", "performance", "connections"]
    }
  ],
  "quickWins": [
    {
      "title": "Enable gzip compression",
      "effort": "1 hour",
      "impact": "40% bandwidth reduction",
      "implementation": "Add compression middleware"
    }
  ],
  "longTermStrategy": {
    "goals": ["Achieve sub-100ms latency", "99.9% uptime", "Zero critical vulnerabilities"],
    "roadmap": [
      {
        "quarter": "Q1 2024",
        "focus": "Performance optimization",
        "milestones": ["Database optimization", "Caching implementation"]
      }
    ],
    "architecturalChanges": [
      "Microservices migration",
      "Event-driven architecture",
      "API gateway implementation"
    ]
  },
  "costBenefitAnalysis": {
    "totalImplementationCost": "$50,000",
    "expectedSavings": "$20,000/year",
    "roi": "40%",
    "paybackPeriod": "2.5 years"
  }
}`
    };

    static readonly ANOMALY_DETECTION: AIPromptTemplate = {
        id: 'anomaly_detection_v1',
        name: 'Anomaly Detection Analysis',
        category: 'performance',
        version: '1.0.0',
        description: 'Analyzes detected anomalies and provides root cause analysis',
        variables: ['anomaly_data', 'historical_context', 'system_events'],
        template: `Analyze the following anomalies detected in the API performance data:

## Detected Anomalies
{{anomaly_data}}

## Historical Context
{{historical_context}}

## System Events Timeline
{{system_events}}

## Deployment History
{{deployment_history}}

Provide comprehensive anomaly analysis including:
1. Root cause analysis for each anomaly
2. Correlation between anomalies and system events
3. Impact assessment
4. Recommended immediate actions
5. Prevention strategies

Format your response as JSON with this structure:
{
  "summary": "Overall anomaly analysis summary",
  "anomalyAnalysis": [
    {
      "anomalyId": "anom_001",
      "type": "latency_spike",
      "rootCauseAnalysis": {
        "primaryCause": "Database connection timeout",
        "contributingFactors": ["High traffic", "Inefficient query"],
        "confidence": 0.85,
        "evidence": ["Connection pool exhaustion logs", "Query execution times"]
      },
      "impactAssessment": {
        "severity": "high",
        "affectedUsers": 1500,
        "businessImpact": "20% increase in cart abandonment",
        "duration": "15 minutes",
        "financialImpact": "$5,000 estimated revenue loss"
      },
      "correlations": [
        {
          "event": "deployment_v2.1.3",
          "correlation": 0.92,
          "description": "Anomaly started 5 minutes after deployment"
        }
      ],
      "immediateActions": [
        "Rollback deployment",
        "Scale database connections",
        "Enable circuit breaker"
      ],
      "preventionStrategies": [
        "Implement canary deployments",
        "Add database connection monitoring",
        "Set up automated rollback triggers"
      ]
    }
  ],
  "patterns": [
    {
      "pattern": "Weekly traffic spike anomalies",
      "frequency": "Every Monday 9 AM",
      "description": "Consistent latency spikes during peak hours",
      "recommendation": "Implement auto-scaling based on time patterns"
    }
  ],
  "recommendations": [
    {
      "title": "Implement anomaly alerting",
      "priority": "high",
      "description": "Set up real-time anomaly detection and alerting",
      "implementation": "Use statistical models to detect deviations"
    }
  ]
}`
    };

    static getTemplate(templateId: string): AIPromptTemplate | null {
        const templates = [
            this.PERFORMANCE_ANALYSIS,
            this.SECURITY_ANALYSIS,
            this.OPTIMIZATION_RECOMMENDATIONS,
            this.ANOMALY_DETECTION
        ];

        return templates.find(template => template.id === templateId) || null;
    }

    static getAllTemplates(): AIPromptTemplate[] {
        return [
            this.PERFORMANCE_ANALYSIS,
            this.SECURITY_ANALYSIS,
            this.OPTIMIZATION_RECOMMENDATIONS,
            this.ANOMALY_DETECTION
        ];
    }

    static renderTemplate(template: AIPromptTemplate, variables: Record<string, any>): string {
        let rendered = template.template;

        // Replace template variables
        for (const [key, value] of Object.entries(variables)) {
            const placeholder = `{{${key}}}`;
            const replacement = typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);
            rendered = rendered.replace(new RegExp(placeholder, 'g'), replacement);
        }

        return rendered;
    }

    static validateTemplateVariables(template: AIPromptTemplate, variables: Record<string, any>): {
        valid: boolean;
        missingVariables: string[];
    } {
        const missingVariables = template.variables.filter(variable => !(variable in variables));

        return {
            valid: missingVariables.length === 0,
            missingVariables
        };
    }
}