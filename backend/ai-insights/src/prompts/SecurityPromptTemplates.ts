import { AIPromptTemplate } from '../types/analysis';

export class SecurityPromptTemplates {
    static readonly THREAT_PRIORITIZATION: AIPromptTemplate = {
        id: 'threat_prioritization_v1',
        name: 'Threat Prioritization',
        category: 'security',
        version: '1.0.0',
        description: 'Prioritizes security threats based on business impact and exploitability',
        variables: ['security_findings', 'business_context', 'compliance_requirements'],
        template: `As a cybersecurity expert, analyze and prioritize the following security findings based on business impact, exploitability, and urgency.

## Security Findings
{{security_findings}}

## Business Context
{{business_context}}

## Compliance Requirements
{{compliance_requirements}}

For each finding, consider:
1. **Exploitability**: How easily can this vulnerability be exploited?
2. **Business Impact**: What would be the consequences of successful exploitation?
3. **Data Sensitivity**: What type of data could be compromised?
4. **Compliance Risk**: Does this violate regulatory requirements?
5. **Attack Surface**: How exposed is this vulnerability?
6. **Remediation Complexity**: How difficult is it to fix?

Provide a prioritized list with detailed reasoning for each threat's ranking.

Response format:
{
  "threatPrioritization": [
    {
      "findingId": "finding_id",
      "priority": 1,
      "reasoning": "Detailed explanation of why this threat is prioritized at this level",
      "businessImpact": "Specific business consequences of exploitation",
      "exploitability": "high|medium|low",
      "urgency": "immediate|within_week|within_month",
      "riskScore": 95,
      "attackVector": "Description of how this could be exploited",
      "dataAtRisk": "Types of data that could be compromised",
      "complianceImpact": "Regulatory implications"
    }
  ]
}`
    };

    static readonly SECURITY_RECOMMENDATIONS: AIPromptTemplate = {
        id: 'security_recommendations_v1',
        name: 'Security Recommendations',
        category: 'security',
        version: '1.0.0',
        description: 'Generates actionable security remediation recommendations',
        variables: ['prioritized_findings', 'threat_analysis', 'technology_stack', 'compliance_requirements'],
        template: `Generate specific, actionable security recommendations based on the prioritized security findings.

## Prioritized Security Findings
{{prioritized_findings}}

## Threat Analysis
{{threat_analysis}}

## Technology Stack
{{technology_stack}}

## Compliance Requirements
{{compliance_requirements}}

For each recommendation, provide:
1. **Clear Action**: What exactly needs to be done
2. **Implementation Steps**: Detailed step-by-step guide
3. **Code Examples**: Specific code snippets where applicable
4. **Testing Strategy**: How to verify the fix works
5. **Rollback Plan**: How to revert if issues arise
6. **Monitoring**: How to detect if the issue recurs

Focus on:
- Highest priority threats first
- Practical, implementable solutions
- Stack-specific best practices
- Compliance alignment
- Cost-effective approaches
- Long-term security improvements

Response format:
{
  "recommendations": [
    {
      "id": "rec_001",
      "title": "Implement Input Validation for SQL Injection Prevention",
      "description": "Add comprehensive input validation and parameterized queries",
      "category": "security",
      "priority": "critical",
      "addressesFindings": ["finding_1", "finding_3"],
      "impact": {
        "description": "Eliminates SQL injection attack vectors",
        "estimatedImprovement": "90% reduction in injection risk",
        "metrics": ["security_score", "vulnerability_count"],
        "complianceImprovement": "Addresses PCI-DSS requirement 6.5.1"
      },
      "implementation": {
        "difficulty": 3,
        "estimatedTimeHours": 16,
        "skillsRequired": ["Backend development", "Database security"],
        "steps": [
          "Audit all database queries for dynamic SQL",
          "Replace concatenated queries with parameterized statements",
          "Implement input validation middleware",
          "Add SQL injection detection in WAF",
          "Create automated tests for injection attempts"
        ],
        "codeExamples": [
          {
            "language": "javascript",
            "description": "Parameterized query example",
            "before": "const query = \`SELECT * FROM users WHERE id = '\${userId}'\`;",
            "after": "const query = 'SELECT * FROM users WHERE id = $1'; const result = await db.query(query, [userId]);"
          }
        ],
        "testingStrategy": "Use automated security testing tools and manual penetration testing",
        "rollbackPlan": "Keep original queries commented for quick rollback if needed"
      },
      "monitoring": {
        "metrics": ["Failed SQL injection attempts", "Database error rates"],
        "alerts": ["Unusual database query patterns", "Input validation failures"],
        "tools": ["WAF logs", "Database monitoring", "Application logs"]
      },
      "tags": ["sql-injection", "input-validation", "database-security"]
    }
  ]
}`
    };

    static readonly SECURITY_ANOMALY_DETECTION: AIPromptTemplate = {
        id: 'security_anomaly_detection_v1',
        name: 'Security Anomaly Detection',
        category: 'security',
        version: '1.0.0',
        description: 'Detects unusual patterns and anomalies in security scan data',
        variables: ['current_findings', 'historical_data', 'system_events', 'deployment_history'],
        template: `Analyze the security scan data for unusual patterns, anomalies, or concerning trends that might indicate systematic issues or attack patterns.

## Current Security Findings
{{current_findings}}

## Historical Security Data
{{historical_data}}

## Recent System Events
{{system_events}}

## Deployment History
{{deployment_history}}

Look for:
1. **Statistical Anomalies**: Unusual spikes or patterns in vulnerability counts
2. **Clustering Patterns**: Vulnerabilities concentrated in specific areas
3. **Temporal Patterns**: Timing correlations with deployments or events
4. **Attack Signatures**: Patterns that might indicate targeted attacks
5. **Regression Patterns**: Previously fixed issues reappearing
6. **Systematic Issues**: Root causes affecting multiple endpoints

Focus on patterns that might not be obvious from simple statistical analysis but could indicate:
- Systematic security weaknesses
- Targeted attack attempts
- Configuration drift
- Development process issues
- Infrastructure problems

Response format:
{
  "anomalies": [
    {
      "type": "severity_spike|new_vulnerability_type|endpoint_concentration|temporal_pattern|systematic_issue",
      "description": "Detailed description of the anomaly",
      "severity": "low|medium|high|critical",
      "confidence": 0.85,
      "affectedEndpoints": ["/api/users", "/api/orders"],
      "timeframe": "Last 7 days",
      "possibleCauses": [
        "Recent deployment introduced new vulnerabilities",
        "Configuration changes weakened security posture"
      ],
      "recommendedActions": [
        "Review recent code changes",
        "Audit configuration management",
        "Implement additional monitoring"
      ],
      "correlations": [
        {
          "event": "deployment_v2.1.0",
          "correlation": 0.92,
          "description": "Anomaly started 2 hours after deployment"
        }
      ]
    }
  ],
  "patterns": [
    {
      "pattern": "Weekly vulnerability spikes",
      "frequency": "Every Tuesday",
      "description": "Consistent increase in vulnerabilities detected on Tuesdays",
      "riskLevel": "medium",
      "recommendation": "Investigate Tuesday deployment schedule"
    }
  ]
}`
    };

    static readonly COMPLIANCE_ANALYSIS: AIPromptTemplate = {
        id: 'compliance_analysis_v1',
        name: 'Compliance Analysis',
        category: 'security',
        version: '1.0.0',
        description: 'Analyzes security findings against compliance frameworks',
        variables: ['security_findings', 'compliance_frameworks', 'industry_context', 'current_controls'],
        template: `Analyze the security findings against the specified compliance frameworks and provide a comprehensive compliance assessment.

## Security Findings
{{security_findings}}

## Compliance Frameworks
{{compliance_frameworks}}

## Industry Context
{{industry_context}}

## Current Security Controls
{{current_controls}}

Analyze compliance against:
- **OWASP Top 10**: Map findings to OWASP categories
- **PCI-DSS**: Payment card industry requirements
- **SOC 2**: Service organization controls
- **GDPR/CCPA**: Data privacy regulations
- **HIPAA**: Healthcare data protection
- **SOX**: Financial reporting controls
- **ISO 27001**: Information security management

For each framework, assess:
1. Current compliance status
2. Gaps and violations
3. Risk levels
4. Remediation priorities
5. Implementation roadmap

Response format:
{
  "overallCompliance": {
    "score": 75,
    "status": "partial_compliance",
    "criticalGaps": 3,
    "riskLevel": "medium"
  },
  "frameworkAnalysis": [
    {
      "framework": "OWASP Top 10 2021",
      "overallScore": 7.2,
      "status": "partial_compliance",
      "categories": [
        {
          "category": "A01:2021 – Broken Access Control",
          "status": "compliant|partial|non_compliant",
          "score": 8.5,
          "findings": ["finding_2", "finding_5"],
          "gaps": [
            "Missing authorization checks on admin endpoints",
            "Insufficient role-based access controls"
          ],
          "recommendations": [
            "Implement comprehensive RBAC",
            "Add authorization middleware to all endpoints"
          ],
          "priority": "high"
        }
      ]
    }
  ],
  "complianceRoadmap": [
    {
      "phase": "Immediate (0-30 days)",
      "priority": "critical",
      "actions": [
        "Fix critical OWASP A01 violations",
        "Implement missing authentication controls"
      ],
      "estimatedEffort": "80 hours",
      "complianceImprovement": "15 points"
    }
  ],
  "riskAssessment": {
    "regulatoryRisk": "high|medium|low",
    "auditRisk": "high|medium|low",
    "financialRisk": "Potential fines up to $50,000",
    "reputationalRisk": "Medium risk of compliance violations becoming public"
  }
}`
    };

    static readonly SECURITY_TREND_ANALYSIS: AIPromptTemplate = {
        id: 'security_trend_analysis_v1',
        name: 'Security Trend Analysis',
        category: 'security',
        version: '1.0.0',
        description: 'Analyzes security trends over time to identify patterns and predict future risks',
        variables: ['current_scan', 'historical_scans', 'industry_trends', 'threat_intelligence'],
        template: `Analyze security trends by comparing current and historical scan results to identify meaningful patterns and predict future security risks.

## Current Scan Results
{{current_scan}}

## Historical Scan Data
{{historical_scans}}

## Industry Security Trends
{{industry_trends}}

## Threat Intelligence
{{threat_intelligence}}

Analyze trends in:
1. **Vulnerability Counts**: Changes in total and severity-based counts
2. **Category Trends**: Shifts in vulnerability types
3. **Security Score**: Overall security posture changes
4. **Remediation Velocity**: How quickly issues are being fixed
5. **New vs. Recurring**: Pattern of new issues vs. regressions
6. **Seasonal Patterns**: Time-based vulnerability patterns
7. **Attack Surface**: Changes in exposed endpoints and services

Provide insights on:
- Security posture trajectory
- Emerging threat patterns
- Remediation effectiveness
- Process improvements needed
- Predictive risk assessment

Response format:
{
  "trendSummary": {
    "overallDirection": "improving|degrading|stable|volatile",
    "securityScoreChange": "+15 points over 3 months",
    "keyTrends": [
      "Significant reduction in SQL injection vulnerabilities",
      "Increase in configuration-related issues"
    ],
    "riskTrajectory": "decreasing|increasing|stable"
  },
  "trends": [
    {
      "metric": "critical_vulnerabilities",
      "trend": "improving",
      "direction": "down",
      "confidence": 0.9,
      "timeframe": "last 6 months",
      "description": "Critical vulnerabilities decreased from 8 to 2",
      "significance": "high",
      "changeRate": "-75% over 6 months",
      "prediction": "Likely to reach zero critical vulnerabilities within 2 months"
    }
  ],
  "patterns": [
    {
      "pattern": "Post-deployment vulnerability spikes",
      "frequency": "After 60% of deployments",
      "description": "New vulnerabilities often introduced during deployments",
      "impact": "medium",
      "recommendation": "Implement pre-deployment security scanning"
    }
  ],
  "predictions": [
    {
      "timeframe": "next 3 months",
      "prediction": "Security score likely to improve by 10-15 points",
      "confidence": 0.75,
      "assumptions": [
        "Current remediation velocity maintained",
        "No major architectural changes"
      ],
      "risks": [
        "New compliance requirements could introduce gaps",
        "Increased attack sophistication in industry"
      ]
    }
  ],
  "recommendations": [
    {
      "category": "process_improvement",
      "title": "Implement shift-left security",
      "description": "Move security testing earlier in development cycle",
      "expectedImpact": "30% reduction in production vulnerabilities",
      "priority": "high"
    }
  ]
}`
    };

    static readonly INCIDENT_RESPONSE_ANALYSIS: AIPromptTemplate = {
        id: 'incident_response_analysis_v1',
        name: 'Incident Response Analysis',
        category: 'security',
        version: '1.0.0',
        description: 'Analyzes security findings to provide incident response guidance',
        variables: ['critical_findings', 'system_context', 'business_impact', 'available_resources'],
        template: `Analyze critical security findings and provide incident response guidance including immediate actions, containment strategies, and recovery procedures.

## Critical Security Findings
{{critical_findings}}

## System Context
{{system_context}}

## Business Impact Assessment
{{business_impact}}

## Available Resources
{{available_resources}}

Provide incident response guidance for:
1. **Immediate Actions**: What to do right now
2. **Containment**: How to prevent further damage
3. **Investigation**: How to understand the scope
4. **Recovery**: How to restore normal operations
5. **Communication**: Who to notify and when
6. **Documentation**: What to record for analysis

Consider:
- Severity and exploitability of findings
- Business criticality of affected systems
- Available technical resources
- Regulatory notification requirements
- Customer impact and communication needs

Response format:
{
  "incidentClassification": {
    "severity": "critical|high|medium|low",
    "category": "data_breach|system_compromise|service_disruption|compliance_violation",
    "urgency": "immediate|urgent|normal",
    "businessImpact": "high|medium|low"
  },
  "immediateActions": [
    {
      "action": "Isolate affected systems",
      "priority": 1,
      "timeframe": "Within 15 minutes",
      "owner": "Security team",
      "description": "Disconnect affected servers from network to prevent lateral movement"
    }
  ],
  "containmentStrategy": {
    "shortTerm": [
      "Block suspicious IP addresses",
      "Disable compromised user accounts",
      "Enable additional logging"
    ],
    "longTerm": [
      "Implement additional security controls",
      "Update security policies",
      "Enhance monitoring capabilities"
    ]
  },
  "investigationPlan": [
    {
      "phase": "Initial Assessment",
      "duration": "2-4 hours",
      "activities": [
        "Determine scope of compromise",
        "Identify affected data and systems",
        "Collect initial evidence"
      ],
      "deliverables": ["Initial incident report", "Scope assessment"]
    }
  ],
  "recoveryProcedures": [
    {
      "step": "System restoration",
      "description": "Restore systems from clean backups",
      "prerequisites": ["Vulnerability patched", "Security controls verified"],
      "estimatedTime": "4-8 hours",
      "riskLevel": "medium"
    }
  ],
  "communicationPlan": {
    "internal": [
      {
        "audience": "Executive team",
        "timeframe": "Within 1 hour",
        "content": "High-level incident summary and business impact"
      }
    ],
    "external": [
      {
        "audience": "Customers",
        "timeframe": "Within 24 hours",
        "content": "Service impact notification",
        "condition": "If customer data potentially affected"
      }
    ],
    "regulatory": [
      {
        "authority": "Data Protection Authority",
        "timeframe": "Within 72 hours",
        "condition": "If personal data breach confirmed"
      }
    ]
  },
  "lessonsLearned": [
    {
      "finding": "Vulnerability existed for 30 days before detection",
      "rootCause": "Insufficient automated scanning frequency",
      "improvement": "Increase scan frequency to daily",
      "owner": "Security team",
      "timeline": "Within 2 weeks"
    }
  ]
}`
    };

    static getTemplate(templateId: string): AIPromptTemplate | null {
        const templates = [
            this.THREAT_PRIORITIZATION,
            this.SECURITY_RECOMMENDATIONS,
            this.SECURITY_ANOMALY_DETECTION,
            this.COMPLIANCE_ANALYSIS,
            this.SECURITY_TREND_ANALYSIS,
            this.INCIDENT_RESPONSE_ANALYSIS
        ];

        return templates.find(template => template.id === templateId) || null;
    }

    static getAllTemplates(): AIPromptTemplate[] {
        return [
            this.THREAT_PRIORITIZATION,
            this.SECURITY_RECOMMENDATIONS,
            this.SECURITY_ANOMALY_DETECTION,
            this.COMPLIANCE_ANALYSIS,
            this.SECURITY_TREND_ANALYSIS,
            this.INCIDENT_RESPONSE_ANALYSIS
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