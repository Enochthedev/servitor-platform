import { SecurityFinding, SecurityScan, ComplianceStatus } from './security';

export interface SecurityReport {
    id: string;
    scanId: string;
    projectId: string;
    environment: string;
    generatedAt: Date;
    executiveSummary: ExecutiveSummary;
    detailedFindings: DetailedFindingsSection;
    complianceReport: ComplianceReport;
    recommendations: RecommendationSection;
    riskAssessment: RiskAssessment;
    appendices: Appendices;
}

export interface ExecutiveSummary {
    overallScore: number;
    riskLevel: 'Low' | 'Medium' | 'High' | 'Critical';
    totalFindings: number;
    criticalIssues: number;
    highPriorityIssues: number;
    keyFindings: string[];
    businessImpact: string;
    recommendedActions: string[];
}

export interface DetailedFindingsSection {
    findingsByCategory: CategoryFindings[];
    findingsBySeverity: SeverityFindings[];
    findingsByEndpoint: EndpointFindings[];
    technicalDetails: TechnicalDetail[];
}

export interface CategoryFindings {
    category: string;
    count: number;
    findings: SecurityFinding[];
    description: string;
    impact: string;
}

export interface SeverityFindings {
    severity: 'critical' | 'high' | 'medium' | 'low';
    count: number;
    findings: SecurityFinding[];
    averageConfidence: number;
}

export interface EndpointFindings {
    endpoint: string;
    method: string;
    count: number;
    findings: SecurityFinding[];
    riskScore: number;
}

export interface TechnicalDetail {
    findingId: string;
    technicalDescription: string;
    exploitScenario: string;
    proofOfConcept: string;
    remediationSteps: string[];
    references: string[];
}

export interface ComplianceReport {
    owaspTop10: OwaspCompliance;
    securityHeaders: HeaderCompliance;
    dataProtection: DataProtectionCompliance;
    overallCompliance: number;
}

export interface OwaspCompliance {
    score: number;
    compliantCategories: string[];
    nonCompliantCategories: string[];
    details: OwaspCategoryDetail[];
}

export interface OwaspCategoryDetail {
    category: string;
    compliant: boolean;
    findings: SecurityFinding[];
    recommendation: string;
}

export interface HeaderCompliance {
    score: number;
    implementedHeaders: string[];
    missingHeaders: string[];
    insecureHeaders: string[];
    recommendations: string[];
}

export interface DataProtectionCompliance {
    encryptionInTransit: boolean;
    encryptionAtRest: boolean;
    dataLeakageRisk: 'Low' | 'Medium' | 'High';
    privacyIssues: string[];
}

export interface RecommendationSection {
    immediate: PrioritizedRecommendation[];
    shortTerm: PrioritizedRecommendation[];
    longTerm: PrioritizedRecommendation[];
    resourceRequirements: ResourceRequirement[];
}

export interface PrioritizedRecommendation {
    id: string;
    title: string;
    description: string;
    priority: 'Critical' | 'High' | 'Medium' | 'Low';
    effort: 'Low' | 'Medium' | 'High';
    impact: 'Low' | 'Medium' | 'High';
    timeframe: string;
    relatedFindings: string[];
    implementationSteps: string[];
}

export interface ResourceRequirement {
    type: 'Development' | 'Security' | 'Infrastructure' | 'Training';
    description: string;
    estimatedHours: number;
    skillsRequired: string[];
}

export interface RiskAssessment {
    overallRisk: 'Low' | 'Medium' | 'High' | 'Critical';
    riskFactors: RiskFactor[];
    businessImpact: BusinessImpact;
    likelihood: AttackLikelihood;
    riskMatrix: RiskMatrixEntry[];
}

export interface RiskFactor {
    factor: string;
    impact: 'Low' | 'Medium' | 'High';
    description: string;
    mitigation: string;
}

export interface BusinessImpact {
    dataBreachRisk: 'Low' | 'Medium' | 'High';
    reputationalRisk: 'Low' | 'Medium' | 'High';
    financialRisk: 'Low' | 'Medium' | 'High';
    operationalRisk: 'Low' | 'Medium' | 'High';
    complianceRisk: 'Low' | 'Medium' | 'High';
}

export interface AttackLikelihood {
    overall: 'Low' | 'Medium' | 'High';
    factors: {
        exposureLevel: 'Low' | 'Medium' | 'High';
        attackerMotivation: 'Low' | 'Medium' | 'High';
        exploitComplexity: 'Low' | 'Medium' | 'High';
        existingControls: 'Strong' | 'Moderate' | 'Weak';
    };
}

export interface RiskMatrixEntry {
    finding: string;
    likelihood: 'Low' | 'Medium' | 'High';
    impact: 'Low' | 'Medium' | 'High';
    riskLevel: 'Low' | 'Medium' | 'High' | 'Critical';
}

export interface Appendices {
    scanConfiguration: any;
    rawFindings: SecurityFinding[];
    methodology: string;
    toolsUsed: string[];
    limitations: string[];
    glossary: GlossaryEntry[];
}

export interface GlossaryEntry {
    term: string;
    definition: string;
}