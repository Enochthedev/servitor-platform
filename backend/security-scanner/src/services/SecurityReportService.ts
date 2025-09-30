import { SecurityFinding, SecurityScan } from '../types/security';
import {
  SecurityReport,
  ExecutiveSummary,
  DetailedFindingsSection,
  ComplianceReport,
  RecommendationSection,
  RiskAssessment,
  Appendices,
  CategoryFindings,
  SeverityFindings,
  EndpointFindings,
  TechnicalDetail,
  OwaspCompliance,
  HeaderCompliance,
  DataProtectionCompliance,
  PrioritizedRecommendation,
  ResourceRequirement,
  RiskFactor,
  BusinessImpact,
  AttackLikelihood,
  RiskMatrixEntry,
  OwaspCategoryDetail,
  GlossaryEntry
} from '../types/report';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';

export class SecurityReportService {
  async generateReport(scan: SecurityScan): Promise<SecurityReport> {
    logger.info(`Generating security report for scan ${scan.id}`);

    const report: SecurityReport = {
      id: uuidv4(),
      scanId: scan.id,
      projectId: scan.projectId,
      environment: scan.environment,
      generatedAt: new Date(),
      executiveSummary: this.generateExecutiveSummary(scan),
      detailedFindings: this.generateDetailedFindings(scan.findings),
      complianceReport: this.generateComplianceReport(scan.findings),
      recommendations: this.generateRecommendations(scan.findings),
      riskAssessment: this.generateRiskAssessment(scan.findings),
      appendices: this.generateAppendices(scan)
    };

    logger.info(`Security report ${report.id} generated successfully`);
    return report;
  }

  private generateExecutiveSummary(scan: SecurityScan): ExecutiveSummary {
    const findings = scan.findings;
    const criticalCount = findings.filter(f => f.severity === 'critical').length;
    const highCount = findings.filter(f => f.severity === 'high').length;

    const riskLevel = this.calculateOverallRiskLevel(scan.overallScore, criticalCount, highCount);
    const keyFindings = this.extractKeyFindings(findings);
    const businessImpact = this.assessBusinessImpact(findings);
    const recommendedActions = this.getTopRecommendations(findings);

    return {
      overallScore: scan.overallScore,
      riskLevel,
      totalFindings: findings.length,
      criticalIssues: criticalCount,
      highPriorityIssues: highCount,
      keyFindings,
      businessImpact,
      recommendedActions
    };
  }

  private calculateOverallRiskLevel(score: number, criticalCount: number, highCount: number): 'Low' | 'Medium' | 'High' | 'Critical' {
    if (criticalCount > 0 || score < 40) return 'Critical';
    if (highCount > 2 || score < 60) return 'High';
    if (highCount > 0 || score < 80) return 'Medium';
    return 'Low';
  }

  private extractKeyFindings(findings: SecurityFinding[]): string[] {
    return findings
      .filter(f => f.severity === 'critical' || f.severity === 'high')
      .sort((a, b) => {
        const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
        return severityOrder[b.severity] - severityOrder[a.severity];
      })
      .slice(0, 5)
      .map(f => `${f.category}: ${f.title}`);
  }

  private assessBusinessImpact(findings: SecurityFinding[]): string {
    const criticalCount = findings.filter(f => f.severity === 'critical').length;
    const highCount = findings.filter(f => f.severity === 'high').length;

    if (criticalCount > 0) {
      return 'Critical security vulnerabilities pose immediate risk to data confidentiality, integrity, and availability. Immediate remediation required to prevent potential data breaches and system compromise.';
    }

    if (highCount > 0) {
      return 'High-severity security issues present significant risk to the application and user data. These vulnerabilities could be exploited by attackers to gain unauthorized access or compromise system security.';
    }

    return 'The application demonstrates good security practices with only minor issues identified. Continue monitoring and addressing medium and low-priority findings to maintain security posture.';
  }

  private getTopRecommendations(findings: SecurityFinding[]): string[] {
    const recommendations = new Set<string>();

    const categories = [...new Set(findings.map(f => f.category))];

    for (const category of categories) {
      const categoryFindings = findings.filter(f => f.category === category);
      const highSeverityCount = categoryFindings.filter(f => f.severity === 'critical' || f.severity === 'high').length;

      if (highSeverityCount > 0) {
        switch (category) {
          case 'SQL Injection':
            recommendations.add('Implement parameterized queries and input validation');
            break;
          case 'Cross-Site Scripting (XSS)':
            recommendations.add('Implement output encoding and Content Security Policy');
            break;
          case 'Security Headers':
            recommendations.add('Configure security headers (CSP, HSTS, X-Frame-Options)');
            break;
          case 'Broken Access Control':
            recommendations.add('Review and strengthen authentication and authorization mechanisms');
            break;
          case 'Cryptographic Failures':
            recommendations.add('Implement HTTPS and proper encryption for sensitive data');
            break;
        }
      }
    }

    return Array.from(recommendations).slice(0, 5);
  }

  calculateSecurityScore(findings: SecurityFinding[]): number {
    if (findings.length === 0) {
      return 100;
    }

    let totalDeduction = 0;
    const severityWeights = {
      critical: 25,
      high: 15,
      medium: 8,
      low: 3
    };

    for (const finding of findings) {
      totalDeduction += severityWeights[finding.severity] * finding.confidence;
    }

    const maxDeduction = 95;
    const actualDeduction = Math.min(totalDeduction, maxDeduction);

    return Math.round(100 - actualDeduction);
  }

  private generateDetailedFindings(findings: SecurityFinding[]): DetailedFindingsSection {
    return {
      findingsByCategory: this.groupFindingsByCategory(findings),
      findingsBySeverity: this.groupFindingsBySeverity(findings),
      findingsByEndpoint: this.groupFindingsByEndpoint(findings),
      technicalDetails: this.generateTechnicalDetails(findings)
    };
  }

  private groupFindingsByCategory(findings: SecurityFinding[]): CategoryFindings[] {
    const categories = [...new Set(findings.map(f => f.category))];

    return categories.map(category => {
      const categoryFindings = findings.filter(f => f.category === category);

      return {
        category,
        count: categoryFindings.length,
        findings: categoryFindings,
        description: this.getCategoryDescription(category),
        impact: this.getCategoryImpact(category)
      };
    });
  }

  private getCategoryDescription(category: string): string {
    const descriptions: Record<string, string> = {
      'SQL Injection': 'SQL injection vulnerabilities occur when user input is not properly sanitized before being used in database queries.',
      'Cross-Site Scripting (XSS)': 'XSS vulnerabilities allow attackers to inject malicious scripts into web pages viewed by other users.',
      'Security Headers': 'Missing or misconfigured security headers can leave applications vulnerable to various attacks.',
      'Broken Access Control': 'Access control failures allow unauthorized users to access restricted functionality or data.',
      'Cryptographic Failures': 'Weak or missing encryption can expose sensitive data to unauthorized access.',
      'Server-Side Request Forgery': 'SSRF vulnerabilities allow attackers to make requests to internal systems through the application.',
      'Security Misconfiguration': 'Insecure default configurations or exposed sensitive information can be exploited by attackers.'
    };

    return descriptions[category] || 'Security vulnerability requiring attention.';
  }

  private getCategoryImpact(category: string): string {
    const impacts: Record<string, string> = {
      'SQL Injection': 'Data breach, unauthorized data access, data manipulation, system compromise',
      'Cross-Site Scripting (XSS)': 'Session hijacking, credential theft, malicious content injection, user impersonation',
      'Security Headers': 'Clickjacking, MIME sniffing attacks, protocol downgrade attacks',
      'Broken Access Control': 'Unauthorized data access, privilege escalation, data manipulation',
      'Cryptographic Failures': 'Data interception, man-in-the-middle attacks, sensitive data exposure',
      'Server-Side Request Forgery': 'Internal network scanning, data exfiltration, service abuse',
      'Security Misconfiguration': 'Information disclosure, unauthorized access, system compromise'
    };

    return impacts[category] || 'Potential security compromise';
  }

  private groupFindingsBySeverity(findings: SecurityFinding[]): SeverityFindings[] {
    const severities: Array<'critical' | 'high' | 'medium' | 'low'> = ['critical', 'high', 'medium', 'low'];

    return severities.map(severity => {
      const severityFindings = findings.filter(f => f.severity === severity);
      const averageConfidence = severityFindings.length > 0
        ? severityFindings.reduce((sum, f) => sum + f.confidence, 0) / severityFindings.length
        : 0;

      return {
        severity,
        count: severityFindings.length,
        findings: severityFindings,
        averageConfidence
      };
    });
  }

  private groupFindingsByEndpoint(findings: SecurityFinding[]): EndpointFindings[] {
    const endpointMap = new Map<string, SecurityFinding[]>();

    findings.forEach(finding => {
      const key = `${finding.method} ${finding.endpoint}`;
      if (!endpointMap.has(key)) {
        endpointMap.set(key, []);
      }
      endpointMap.get(key)!.push(finding);
    });

    return Array.from(endpointMap.entries()).map(([key, endpointFindings]) => {
      const [method, endpoint] = key.split(' ', 2);
      const riskScore = this.calculateEndpointRiskScore(endpointFindings);

      return {
        endpoint,
        method,
        count: endpointFindings.length,
        findings: endpointFindings,
        riskScore
      };
    }).sort((a, b) => b.riskScore - a.riskScore);
  }

  private calculateEndpointRiskScore(findings: SecurityFinding[]): number {
    const severityWeights = { critical: 10, high: 7, medium: 4, low: 1 };

    return findings.reduce((score, finding) => {
      return score + (severityWeights[finding.severity] * finding.confidence);
    }, 0);
  }

  private generateTechnicalDetails(findings: SecurityFinding[]): TechnicalDetail[] {
    return findings
      .filter(f => f.severity === 'critical' || f.severity === 'high')
      .map(finding => ({
        findingId: finding.id,
        technicalDescription: this.generateTechnicalDescription(finding),
        exploitScenario: this.generateExploitScenario(finding),
        proofOfConcept: this.generateProofOfConcept(finding),
        remediationSteps: this.generateRemediationSteps(finding),
        references: this.generateReferences(finding)
      }));
  }

  private generateTechnicalDescription(finding: SecurityFinding): string {
    const baseDescription = finding.description;
    const technicalContext = this.getTechnicalContext(finding.category);

    return `${baseDescription}\n\nTechnical Context: ${technicalContext}`;
  }

  private getTechnicalContext(category: string): string {
    const contexts: Record<string, string> = {
      'SQL Injection': 'This vulnerability occurs when user-supplied input is directly concatenated into SQL queries without proper sanitization or parameterization.',
      'Cross-Site Scripting (XSS)': 'This vulnerability allows injection of malicious client-side scripts into web pages, which are then executed in the context of other users\' browsers.',
      'Security Headers': 'Missing security headers leave the application vulnerable to various client-side attacks and reduce the effectiveness of browser security features.',
      'Broken Access Control': 'Insufficient access controls allow users to access resources or perform actions beyond their intended permissions.',
      'Server-Side Request Forgery': 'The application accepts user-controlled URLs and makes server-side requests without proper validation, potentially accessing internal resources.'
    };

    return contexts[category] || 'Security vulnerability requiring technical remediation.';
  }

  private generateExploitScenario(finding: SecurityFinding): string {
    const scenarios: Record<string, string> = {
      'SQL Injection': 'An attacker could craft malicious SQL payloads in user input fields to extract sensitive data, modify database records, or gain administrative access to the database.',
      'Cross-Site Scripting (XSS)': 'An attacker could inject malicious JavaScript code that executes in victim browsers, potentially stealing session cookies, redirecting users to malicious sites, or performing actions on behalf of the user.',
      'Security Headers': 'An attacker could exploit the missing security headers to perform clickjacking attacks, MIME sniffing attacks, or force the application to load over insecure HTTP.',
      'Broken Access Control': 'An attacker could manipulate request parameters or URLs to access unauthorized resources, escalate privileges, or perform administrative functions.',
      'Server-Side Request Forgery': 'An attacker could provide internal URLs to scan internal networks, access cloud metadata services, or interact with internal services not intended for external access.'
    };

    return scenarios[finding.category] || 'An attacker could exploit this vulnerability to compromise application security.';
  }

  private generateProofOfConcept(finding: SecurityFinding): string {
    if (finding.evidence) {
      return `Evidence from scan: ${finding.evidence}`;
    }

    return `To reproduce this finding, test the ${finding.endpoint} endpoint using the ${finding.method} method with appropriate payloads for ${finding.category} vulnerabilities.`;
  }

  private generateRemediationSteps(finding: SecurityFinding): string[] {
    const steps: Record<string, string[]> = {
      'SQL Injection': [
        'Replace dynamic SQL queries with parameterized queries or prepared statements',
        'Implement input validation and sanitization',
        'Use stored procedures where appropriate',
        'Apply principle of least privilege to database accounts',
        'Enable SQL query logging and monitoring'
      ],
      'Cross-Site Scripting (XSS)': [
        'Implement output encoding for all user-generated content',
        'Use Content Security Policy (CSP) headers',
        'Validate and sanitize all user inputs',
        'Use secure coding frameworks that automatically handle XSS prevention',
        'Implement proper session management'
      ],
      'Security Headers': [
        'Configure Content-Security-Policy header with appropriate directives',
        'Implement Strict-Transport-Security (HSTS) header',
        'Add X-Frame-Options header to prevent clickjacking',
        'Set X-Content-Type-Options to nosniff',
        'Configure Referrer-Policy header'
      ],
      'Broken Access Control': [
        'Implement proper authentication and authorization checks',
        'Use role-based access control (RBAC)',
        'Validate user permissions on server-side for every request',
        'Implement session management best practices',
        'Log and monitor access control failures'
      ],
      'Server-Side Request Forgery': [
        'Implement URL validation and allowlisting',
        'Use network segmentation to restrict internal access',
        'Validate and sanitize all user-provided URLs',
        'Implement proper error handling to avoid information disclosure',
        'Use DNS resolution restrictions'
      ]
    };

    return steps[finding.category] || [
      'Review the specific vulnerability details',
      'Implement appropriate security controls',
      'Test the fix thoroughly',
      'Monitor for similar issues'
    ];
  }

  private generateReferences(finding: SecurityFinding): string[] {
    const references: string[] = [];

    if (finding.cweId) {
      references.push(`CWE-${finding.cweId.replace('CWE-', '')}: https://cwe.mitre.org/data/definitions/${finding.cweId.replace('CWE-', '')}.html`);
    }

    const categoryReferences: Record<string, string[]> = {
      'SQL Injection': [
        'OWASP SQL Injection: https://owasp.org/www-community/attacks/SQL_Injection',
        'OWASP SQL Injection Prevention: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html'
      ],
      'Cross-Site Scripting (XSS)': [
        'OWASP XSS: https://owasp.org/www-community/attacks/xss/',
        'OWASP XSS Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html'
      ],
      'Security Headers': [
        'OWASP Secure Headers Project: https://owasp.org/www-project-secure-headers/',
        'Mozilla Security Headers: https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers#security'
      ]
    };

    const categoryRefs = categoryReferences[finding.category];
    if (categoryRefs) {
      references.push(...categoryRefs);
    }

    return references;
  }

  private generateComplianceReport(findings: SecurityFinding[]): ComplianceReport {
    const owaspCompliance = this.generateOwaspCompliance(findings);
    const headerCompliance = this.generateHeaderCompliance(findings);
    const dataProtection = this.generateDataProtectionCompliance(findings);

    const overallCompliance = Math.round(
      (owaspCompliance.score + headerCompliance.score + (dataProtection.encryptionInTransit ? 100 : 0)) / 3
    );

    return {
      owaspTop10: owaspCompliance,
      securityHeaders: headerCompliance,
      dataProtection,
      overallCompliance
    };
  }

  private generateOwaspCompliance(findings: SecurityFinding[]): OwaspCompliance {
    const owaspCategories = [
      'Broken Access Control',
      'Cryptographic Failures',
      'Injection',
      'Insecure Design',
      'Security Misconfiguration',
      'Vulnerable and Outdated Components',
      'Identification and Authentication Failures',
      'Software and Data Integrity Failures',
      'Security Logging and Monitoring Failures',
      'Server-Side Request Forgery'
    ];

    const details: OwaspCategoryDetail[] = owaspCategories.map(category => {
      const categoryFindings = findings.filter(f =>
        f.category.toLowerCase().includes(category.toLowerCase()) ||
        this.mapCategoryToOwasp(f.category) === category
      );

      const compliant = categoryFindings.length === 0 ||
        categoryFindings.every(f => f.severity === 'low');

      return {
        category,
        compliant,
        findings: categoryFindings,
        recommendation: this.getOwaspRecommendation(category, compliant)
      };
    });

    const compliantCategories = details.filter(d => d.compliant).map(d => d.category);
    const nonCompliantCategories = details.filter(d => !d.compliant).map(d => d.category);
    const score = Math.round((compliantCategories.length / owaspCategories.length) * 100);

    return {
      score,
      compliantCategories,
      nonCompliantCategories,
      details
    };
  }

  private mapCategoryToOwasp(category: string): string {
    const mapping: Record<string, string> = {
      'SQL Injection': 'Injection',
      'Cross-Site Scripting (XSS)': 'Injection',
      'Broken Access Control': 'Broken Access Control',
      'Cryptographic Failures': 'Cryptographic Failures',
      'Security Misconfiguration': 'Security Misconfiguration',
      'Authentication Failures': 'Identification and Authentication Failures',
      'Server-Side Request Forgery': 'Server-Side Request Forgery'
    };

    return mapping[category] || 'Security Misconfiguration';
  }

  private getOwaspRecommendation(category: string, compliant: boolean): string {
    if (compliant) {
      return `Continue monitoring for ${category} vulnerabilities and maintain current security practices.`;
    }

    const recommendations: Record<string, string> = {
      'Broken Access Control': 'Implement proper authentication, authorization, and access controls throughout the application.',
      'Cryptographic Failures': 'Ensure all sensitive data is encrypted in transit and at rest using strong cryptographic algorithms.',
      'Injection': 'Use parameterized queries, input validation, and output encoding to prevent injection attacks.',
      'Insecure Design': 'Implement security by design principles and threat modeling in the development process.',
      'Security Misconfiguration': 'Review and harden all security configurations, remove default accounts, and keep software updated.',
      'Vulnerable and Outdated Components': 'Maintain an inventory of components and regularly update to patched versions.',
      'Identification and Authentication Failures': 'Implement strong authentication mechanisms, session management, and multi-factor authentication.',
      'Software and Data Integrity Failures': 'Implement integrity checks, secure update mechanisms, and supply chain security.',
      'Security Logging and Monitoring Failures': 'Implement comprehensive logging, monitoring, and incident response procedures.',
      'Server-Side Request Forgery': 'Validate and restrict server-side requests, implement network segmentation.'
    };

    return recommendations[category] || 'Address the identified security vulnerabilities in this category.';
  }

  private generateHeaderCompliance(findings: SecurityFinding[]): HeaderCompliance {
    const headerFindings = findings.filter(f => f.category.includes('Security Headers'));
    const missingHeaders = headerFindings
      .filter(f => f.title.includes('Missing'))
      .map(f => f.title.replace('Missing Security Header: ', ''));
    const insecureHeaders = headerFindings
      .filter(f => f.title.includes('Insecure'))
      .map(f => f.title);

    const requiredHeaders = [
      'Content-Security-Policy',
      'Strict-Transport-Security',
      'X-Frame-Options',
      'X-Content-Type-Options'
    ];

    const implementedHeaders = requiredHeaders.filter(h => !missingHeaders.includes(h));
    const score = Math.max(0, 100 - (missingHeaders.length * 20) - (insecureHeaders.length * 10));

    return {
      score,
      implementedHeaders,
      missingHeaders,
      insecureHeaders,
      recommendations: this.getHeaderRecommendations(missingHeaders, insecureHeaders)
    };
  }

  private getHeaderRecommendations(missing: string[], insecure: string[]): string[] {
    const recommendations: string[] = [];

    if (missing.includes('Content-Security-Policy')) {
      recommendations.push('Implement Content Security Policy to prevent XSS attacks');
    }
    if (missing.includes('Strict-Transport-Security')) {
      recommendations.push('Enable HSTS to enforce HTTPS connections');
    }
    if (missing.includes('X-Frame-Options')) {
      recommendations.push('Set X-Frame-Options to prevent clickjacking attacks');
    }
    if (missing.includes('X-Content-Type-Options')) {
      recommendations.push('Set X-Content-Type-Options to prevent MIME sniffing');
    }

    if (insecure.length > 0) {
      recommendations.push('Review and strengthen insecure header configurations');
    }

    return recommendations;
  }

  private generateDataProtectionCompliance(findings: SecurityFinding[]): DataProtectionCompliance {
    const cryptoFindings = findings.filter(f =>
      f.category.includes('Cryptographic') ||
      f.title.includes('HTTPS') ||
      f.title.includes('TLS')
    );

    const encryptionInTransit = !cryptoFindings.some(f =>
      f.title.includes('HTTP') && !f.title.includes('HTTPS')
    );

    const encryptionAtRest = true; // Placeholder - would need database/storage analysis

    const dataLeakageRisk = this.assessDataLeakageRisk(findings);
    const privacyIssues = this.identifyPrivacyIssues(findings);

    return {
      encryptionInTransit,
      encryptionAtRest,
      dataLeakageRisk,
      privacyIssues
    };
  }

  private assessDataLeakageRisk(findings: SecurityFinding[]): 'Low' | 'Medium' | 'High' {
    const highRiskFindings = findings.filter(f =>
      f.category.includes('Injection') ||
      f.category.includes('Access Control') ||
      f.severity === 'critical'
    );

    if (highRiskFindings.length > 2) return 'High';
    if (highRiskFindings.length > 0) return 'Medium';
    return 'Low';
  }

  private identifyPrivacyIssues(findings: SecurityFinding[]): string[] {
    const issues: string[] = [];

    const infoDisclosureFindings = findings.filter(f =>
      f.category.includes('Information Disclosure') ||
      f.title.includes('verbose') ||
      f.title.includes('disclosure')
    );

    if (infoDisclosureFindings.length > 0) {
      issues.push('Potential information disclosure through error messages');
    }

    const accessControlFindings = findings.filter(f =>
      f.category.includes('Access Control')
    );

    if (accessControlFindings.length > 0) {
      issues.push('Insufficient access controls may expose user data');
    }

    return issues;
  }

  private generateRecommendations(findings: SecurityFinding[]): RecommendationSection {
    const allRecommendations = this.createPrioritizedRecommendations(findings);

    return {
      immediate: allRecommendations.filter(r => r.priority === 'Critical'),
      shortTerm: allRecommendations.filter(r => r.priority === 'High'),
      longTerm: allRecommendations.filter(r => r.priority === 'Medium' || r.priority === 'Low'),
      resourceRequirements: this.estimateResourceRequirements(allRecommendations)
    };
  }

  private createPrioritizedRecommendations(findings: SecurityFinding[]): PrioritizedRecommendation[] {
    const recommendationMap = new Map<string, PrioritizedRecommendation>();

    findings.forEach(finding => {
      const key = finding.category;
      if (!recommendationMap.has(key)) {
        recommendationMap.set(key, {
          id: uuidv4(),
          title: `Address ${finding.category} Vulnerabilities`,
          description: finding.recommendation,
          priority: this.mapSeverityToPriority(finding.severity),
          effort: this.estimateEffort(finding.category),
          impact: this.estimateImpact(finding.severity),
          timeframe: this.estimateTimeframe(finding.severity),
          relatedFindings: [finding.id],
          implementationSteps: this.generateRemediationSteps(finding)
        });
      } else {
        const existing = recommendationMap.get(key)!;
        existing.relatedFindings.push(finding.id);
        if (this.getSeverityWeight(finding.severity) > this.getPriorityWeight(existing.priority)) {
          existing.priority = this.mapSeverityToPriority(finding.severity);
        }
      }
    });

    return Array.from(recommendationMap.values())
      .sort((a, b) => this.getPriorityWeight(b.priority) - this.getPriorityWeight(a.priority));
  }

  private mapSeverityToPriority(severity: string): 'Critical' | 'High' | 'Medium' | 'Low' {
    const mapping: Record<string, 'Critical' | 'High' | 'Medium' | 'Low'> = {
      critical: 'Critical',
      high: 'High',
      medium: 'Medium',
      low: 'Low'
    };
    return mapping[severity] || 'Low';
  }

  private getSeverityWeight(severity: string): number {
    const weights: Record<string, number> = {
      critical: 4,
      high: 3,
      medium: 2,
      low: 1
    };
    return weights[severity] || 0;
  }

  private getPriorityWeight(priority: string): number {
    const weights: Record<string, number> = {
      Critical: 4,
      High: 3,
      Medium: 2,
      Low: 1
    };
    return weights[priority] || 0;
  }

  private estimateEffort(category: string): 'Low' | 'Medium' | 'High' {
    const effortMap: Record<string, 'Low' | 'Medium' | 'High'> = {
      'Security Headers': 'Low',
      'Cross-Site Scripting (XSS)': 'Medium',
      'SQL Injection': 'High',
      'Broken Access Control': 'High',
      'Cryptographic Failures': 'Medium',
      'Server-Side Request Forgery': 'Medium'
    };
    return effortMap[category] || 'Medium';
  }

  private estimateImpact(severity: string): 'Low' | 'Medium' | 'High' {
    const impactMap: Record<string, 'Low' | 'Medium' | 'High'> = {
      critical: 'High',
      high: 'High',
      medium: 'Medium',
      low: 'Low'
    };
    return impactMap[severity] || 'Medium';
  }

  private estimateTimeframe(severity: string): string {
    const timeframes: Record<string, string> = {
      critical: 'Immediate (1-3 days)',
      high: 'Short-term (1-2 weeks)',
      medium: 'Medium-term (1-4 weeks)',
      low: 'Long-term (1-3 months)'
    };
    return timeframes[severity] || 'Medium-term';
  }

  private estimateResourceRequirements(recommendations: PrioritizedRecommendation[]): ResourceRequirement[] {
    const requirements: ResourceRequirement[] = [];

    const devHours = recommendations.reduce((total, rec) => {
      const effortHours = { Low: 8, Medium: 24, High: 80 };
      return total + effortHours[rec.effort];
    }, 0);

    requirements.push({
      type: 'Development',
      description: 'Developer time to implement security fixes',
      estimatedHours: devHours,
      skillsRequired: ['Secure Coding', 'Web Security', 'Database Security']
    });

    const securityHours = Math.ceil(devHours * 0.3);
    requirements.push({
      type: 'Security',
      description: 'Security expert review and validation',
      estimatedHours: securityHours,
      skillsRequired: ['Security Testing', 'Vulnerability Assessment', 'Code Review']
    });

    return requirements;
  }

  private generateRiskAssessment(findings: SecurityFinding[]): RiskAssessment {
    const overallRisk = this.calculateOverallRisk(findings);
    const riskFactors = this.identifyRiskFactors(findings);
    const businessImpact = this.assessBusinessImpactDetailed(findings);
    const likelihood = this.assessAttackLikelihood(findings);
    const riskMatrix = this.createRiskMatrix(findings);

    return {
      overallRisk,
      riskFactors,
      businessImpact,
      likelihood,
      riskMatrix
    };
  }

  private calculateOverallRisk(findings: SecurityFinding[]): 'Low' | 'Medium' | 'High' | 'Critical' {
    const criticalCount = findings.filter(f => f.severity === 'critical').length;
    const highCount = findings.filter(f => f.severity === 'high').length;

    if (criticalCount > 0) return 'Critical';
    if (highCount > 2) return 'High';
    if (highCount > 0 || findings.length > 10) return 'Medium';
    return 'Low';
  }

  private identifyRiskFactors(findings: SecurityFinding[]): RiskFactor[] {
    const factors: RiskFactor[] = [];

    const categories = [...new Set(findings.map(f => f.category))];

    categories.forEach(category => {
      const categoryFindings = findings.filter(f => f.category === category);
      const highSeverityCount = categoryFindings.filter(f => f.severity === 'critical' || f.severity === 'high').length;

      if (highSeverityCount > 0) {
        factors.push({
          factor: category,
          impact: highSeverityCount > 2 ? 'High' : highSeverityCount > 1 ? 'Medium' : 'Low',
          description: this.getCategoryDescription(category),
          mitigation: this.getCategoryMitigation(category)
        });
      }
    });

    return factors;
  }

  private getCategoryMitigation(category: string): string {
    const mitigations: Record<string, string> = {
      'SQL Injection': 'Implement parameterized queries and input validation',
      'Cross-Site Scripting (XSS)': 'Use output encoding and Content Security Policy',
      'Security Headers': 'Configure appropriate security headers',
      'Broken Access Control': 'Implement proper authentication and authorization',
      'Cryptographic Failures': 'Use HTTPS and strong encryption'
    };

    return mitigations[category] || 'Implement appropriate security controls';
  }

  private assessBusinessImpactDetailed(findings: SecurityFinding[]): BusinessImpact {
    const criticalFindings = findings.filter(f => f.severity === 'critical');
    const highFindings = findings.filter(f => f.severity === 'high');

    const hasDataExposureRisk = findings.some(f =>
      f.category.includes('Injection') ||
      f.category.includes('Access Control')
    );

    return {
      dataBreachRisk: criticalFindings.length > 0 ? 'High' : hasDataExposureRisk ? 'Medium' : 'Low',
      reputationalRisk: criticalFindings.length > 0 ? 'High' : highFindings.length > 0 ? 'Medium' : 'Low',
      financialRisk: criticalFindings.length > 1 ? 'High' : criticalFindings.length > 0 ? 'Medium' : 'Low',
      operationalRisk: findings.length > 10 ? 'High' : findings.length > 5 ? 'Medium' : 'Low',
      complianceRisk: criticalFindings.length > 0 ? 'High' : highFindings.length > 0 ? 'Medium' : 'Low'
    };
  }

  private assessAttackLikelihood(findings: SecurityFinding[]): AttackLikelihood {
    const criticalCount = findings.filter(f => f.severity === 'critical').length;
    const publicEndpoints = findings.filter(f => !f.endpoint.includes('admin')).length;

    const exposureLevel: 'Low' | 'Medium' | 'High' = publicEndpoints > 5 ? 'High' : publicEndpoints > 2 ? 'Medium' : 'Low';
    const attackerMotivation: 'Low' | 'Medium' | 'High' = criticalCount > 0 ? 'High' : 'Medium';
    const exploitComplexity: 'Low' | 'Medium' | 'High' = criticalCount > 0 ? 'Low' : 'Medium';
    const existingControls: 'Strong' | 'Moderate' | 'Weak' = criticalCount > 0 ? 'Weak' : findings.length > 5 ? 'Moderate' : 'Strong';

    const overall: 'Low' | 'Medium' | 'High' = criticalCount > 0 ? 'High' : findings.length > 5 ? 'Medium' : 'Low';

    return {
      overall,
      factors: {
        exposureLevel,
        attackerMotivation,
        exploitComplexity,
        existingControls
      }
    };
  }

  private createRiskMatrix(findings: SecurityFinding[]): RiskMatrixEntry[] {
    return findings
      .filter(f => f.severity === 'critical' || f.severity === 'high')
      .map(finding => ({
        finding: finding.title,
        likelihood: this.assessFindingLikelihood(finding),
        impact: this.mapSeverityToImpact(finding.severity),
        riskLevel: this.calculateRiskLevel(
          this.assessFindingLikelihood(finding),
          this.mapSeverityToImpact(finding.severity)
        )
      }));
  }

  private assessFindingLikelihood(finding: SecurityFinding): 'Low' | 'Medium' | 'High' {
    if (finding.confidence > 0.8 && finding.category.includes('Injection')) return 'High';
    if (finding.confidence > 0.6) return 'Medium';
    return 'Low';
  }

  private mapSeverityToImpact(severity: string): 'Low' | 'Medium' | 'High' {
    const mapping: Record<string, 'Low' | 'Medium' | 'High'> = {
      critical: 'High',
      high: 'High',
      medium: 'Medium',
      low: 'Low'
    };
    return mapping[severity] || 'Low';
  }

  private calculateRiskLevel(likelihood: string, impact: string): 'Low' | 'Medium' | 'High' | 'Critical' {
    if (likelihood === 'High' && impact === 'High') return 'Critical';
    if ((likelihood === 'High' && impact === 'Medium') || (likelihood === 'Medium' && impact === 'High')) return 'High';
    if (likelihood === 'Medium' && impact === 'Medium') return 'Medium';
    return 'Low';
  }

  private generateAppendices(scan: SecurityScan): Appendices {
    return {
      scanConfiguration: {
        scanId: scan.id,
        projectId: scan.projectId,
        environment: scan.environment,
        scanType: scan.scanType,
        createdAt: scan.createdAt,
        completedAt: scan.completedAt
      },
      rawFindings: scan.findings,
      methodology: this.getMethodologyDescription(),
      toolsUsed: [
        'SQL Injection Scanner',
        'XSS Scanner',
        'Security Header Analyzer',
        'OWASP Compliance Checker'
      ],
      limitations: [
        'Automated scanning may not detect all vulnerability types',
        'Manual verification recommended for critical findings',
        'Business logic vulnerabilities require manual testing',
        'Scan results are point-in-time and may change with code updates'
      ],
      glossary: this.generateGlossary()
    };
  }

  private getMethodologyDescription(): string {
    return `This security assessment was conducted using automated scanning tools that test for common web application vulnerabilities. The methodology includes:

1. Endpoint Discovery: Automatic identification of API endpoints through documentation parsing and common path testing
2. Vulnerability Scanning: Systematic testing for SQL injection, XSS, and other OWASP Top 10 vulnerabilities
3. Security Configuration Analysis: Review of security headers and configuration settings
4. Compliance Assessment: Evaluation against OWASP Top 10 and security best practices
5. Risk Assessment: Analysis of potential business impact and likelihood of exploitation

The scan results are prioritized based on severity, confidence level, and potential business impact.`;
  }

  private generateGlossary(): GlossaryEntry[] {
    return [
      {
        term: 'SQL Injection',
        definition: 'A code injection technique that exploits vulnerabilities in database queries to access or manipulate data.'
      },
      {
        term: 'Cross-Site Scripting (XSS)',
        definition: 'A vulnerability that allows attackers to inject malicious scripts into web pages viewed by other users.'
      },
      {
        term: 'OWASP',
        definition: 'Open Web Application Security Project - a nonprofit organization focused on improving software security.'
      },
      {
        term: 'CSP',
        definition: 'Content Security Policy - a security header that helps prevent XSS attacks by controlling resource loading.'
      },
      {
        term: 'HSTS',
        definition: 'HTTP Strict Transport Security - a security header that enforces HTTPS connections.'
      },
      {
        term: 'CWE',
        definition: 'Common Weakness Enumeration - a community-developed list of software and hardware weakness types.'
      },
      {
        term: 'SSRF',
        definition: 'Server-Side Request Forgery - a vulnerability that allows attackers to make requests from the server to internal resources.'
      }
    ];
  }

  async exportReportAsJson(report: SecurityReport): Promise<string> {
    return JSON.stringify(report, null, 2);
  }

  async exportReportSummary(report: SecurityReport): Promise<any> {
    return {
      id: report.id,
      scanId: report.scanId,
      projectId: report.projectId,
      environment: report.environment,
      generatedAt: report.generatedAt,
      overallScore: report.executiveSummary.overallScore,
      riskLevel: report.executiveSummary.riskLevel,
      totalFindings: report.executiveSummary.totalFindings,
      criticalIssues: report.executiveSummary.criticalIssues,
      highPriorityIssues: report.executiveSummary.highPriorityIssues,
      complianceScore: report.complianceReport.overallCompliance,
      topRecommendations: report.recommendations.immediate.slice(0, 3).map(r => r.title)
    };
  }
}