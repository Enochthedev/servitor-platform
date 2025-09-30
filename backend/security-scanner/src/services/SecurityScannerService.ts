import { SecurityFinding, SecurityScan, ScanConfiguration, ScanResult, Endpoint } from '../types/security';
import { SqlInjectionScanner } from '../scanners/SqlInjectionScanner';
import { XssScanner } from '../scanners/XssScanner';
import { SecurityHeaderScanner } from '../scanners/SecurityHeaderScanner';
import { OwaspComplianceChecker } from '../scanners/OwaspComplianceChecker';
import { EndpointDiscoveryService } from './EndpointDiscoveryService';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';

export class SecurityScannerService {
    private sqlInjectionScanner: SqlInjectionScanner;
    private xssScanner: XssScanner;
    private headerScanner: SecurityHeaderScanner;
    private owaspChecker: OwaspComplianceChecker;
    private endpointDiscovery: EndpointDiscoveryService;

    constructor() {
        this.sqlInjectionScanner = new SqlInjectionScanner();
        this.xssScanner = new XssScanner();
        this.headerScanner = new SecurityHeaderScanner();
        this.owaspChecker = new OwaspComplianceChecker();
        this.endpointDiscovery = new EndpointDiscoveryService();
    }

    async runScan(config: ScanConfiguration): Promise<ScanResult> {
        const startTime = Date.now();
        logger.info(`Starting security scan for project ${config.projectId}`);

        try {
            // Discover endpoints if not provided
            let endpoints = config.endpoints;
            if (!endpoints || endpoints.length === 0) {
                logger.info('No endpoints provided, attempting discovery');
                endpoints = await this.endpointDiscovery.discoverEndpoints(config.baseUrl);
                logger.info(`Discovered ${endpoints.length} endpoints`);
            }

            if (endpoints.length === 0) {
                throw new Error('No endpoints found to scan');
            }

            // Run all security scanners
            const allFindings: SecurityFinding[] = [];

            // SQL Injection scan
            logger.info('Running SQL injection scan');
            const sqlFindings = await this.sqlInjectionScanner.scan(
                config.baseUrl,
                endpoints,
                config.authConfig
            );
            allFindings.push(...sqlFindings);

            // XSS scan
            logger.info('Running XSS scan');
            const xssFindings = await this.xssScanner.scan(
                config.baseUrl,
                endpoints,
                config.authConfig
            );
            allFindings.push(...xssFindings);

            // Security headers scan
            logger.info('Running security headers scan');
            const headerFindings = await this.headerScanner.scan(
                config.baseUrl,
                endpoints,
                config.authConfig
            );
            allFindings.push(...headerFindings);

            // OWASP compliance check
            logger.info('Running OWASP compliance check');
            const owaspFindings = await this.owaspChecker.scan(
                config.baseUrl,
                endpoints,
                config.authConfig
            );
            allFindings.push(...owaspFindings);

            // Calculate overall security score
            const overallScore = this.calculateOverallScore(allFindings);

            // Generate compliance status
            const complianceStatus = this.owaspChecker.generateComplianceReport(allFindings);

            // Create scan summary
            const summary = this.createScanSummary(allFindings, complianceStatus);

            const scanDuration = Date.now() - startTime;

            logger.info(`Security scan completed in ${scanDuration}ms. Found ${allFindings.length} findings with score ${overallScore}`);

            return {
                findings: allFindings,
                overallScore,
                scanDuration,
                endpointsScanned: endpoints.length,
                summary
            };

        } catch (error) {
            logger.error('Security scan failed:', error);
            throw error;
        }
    }

    private calculateOverallScore(findings: SecurityFinding[]): number {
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

        // Cap the deduction to prevent negative scores
        const maxDeduction = 95;
        const actualDeduction = Math.min(totalDeduction, maxDeduction);

        return Math.round(100 - actualDeduction);
    }

    private createScanSummary(findings: SecurityFinding[], complianceStatus: any) {
        const criticalCount = findings.filter(f => f.severity === 'critical').length;
        const highCount = findings.filter(f => f.severity === 'high').length;
        const mediumCount = findings.filter(f => f.severity === 'medium').length;
        const lowCount = findings.filter(f => f.severity === 'low').length;

        return {
            criticalCount,
            highCount,
            mediumCount,
            lowCount,
            totalFindings: findings.length,
            complianceStatus
        };
    }

    async createScan(config: ScanConfiguration): Promise<SecurityScan> {
        const scan: SecurityScan = {
            id: uuidv4(),
            projectId: config.projectId,
            environment: config.environment,
            scanType: 'automated',
            status: 'pending',
            findings: [],
            overallScore: 0,
            createdAt: new Date()
        };

        // In a real implementation, this would be stored in a database
        logger.info(`Created security scan ${scan.id} for project ${config.projectId}`);

        return scan;
    }

    async updateScanStatus(scanId: string, status: SecurityScan['status'], errorMessage?: string): Promise<void> {
        // In a real implementation, this would update the database
        logger.info(`Updated scan ${scanId} status to ${status}${errorMessage ? ` with error: ${errorMessage}` : ''}`);
    }

    async completeScan(scanId: string, result: ScanResult): Promise<SecurityScan> {
        const completedScan: SecurityScan = {
            id: scanId,
            projectId: '', // Would be retrieved from database
            environment: '', // Would be retrieved from database
            scanType: 'automated',
            status: 'completed',
            findings: result.findings,
            overallScore: result.overallScore,
            createdAt: new Date(), // Would be retrieved from database
            completedAt: new Date()
        };

        logger.info(`Completed security scan ${scanId} with ${result.findings.length} findings`);

        return completedScan;
    }

    async getScanById(scanId: string): Promise<SecurityScan | null> {
        // In a real implementation, this would query the database
        logger.info(`Retrieving scan ${scanId}`);
        return null;
    }

    async getScansByProject(projectId: string): Promise<SecurityScan[]> {
        // In a real implementation, this would query the database
        logger.info(`Retrieving scans for project ${projectId}`);
        return [];
    }

    filterFindingsBySeverity(findings: SecurityFinding[], severity: SecurityFinding['severity']): SecurityFinding[] {
        return findings.filter(finding => finding.severity === severity);
    }

    filterFindingsByCategory(findings: SecurityFinding[], category: string): SecurityFinding[] {
        return findings.filter(finding => finding.category.toLowerCase().includes(category.toLowerCase()));
    }

    getFindingsByEndpoint(findings: SecurityFinding[], endpoint: string): SecurityFinding[] {
        return findings.filter(finding => finding.endpoint === endpoint);
    }

    getUniqueCategories(findings: SecurityFinding[]): string[] {
        return [...new Set(findings.map(finding => finding.category))];
    }

    getSecurityTrends(scans: SecurityScan[]): any {
        // Calculate security trends over time
        const sortedScans = scans.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

        return {
            scoreHistory: sortedScans.map(scan => ({
                date: scan.createdAt,
                score: scan.overallScore
            })),
            findingsTrend: sortedScans.map(scan => ({
                date: scan.createdAt,
                total: scan.findings.length,
                critical: scan.findings.filter(f => f.severity === 'critical').length,
                high: scan.findings.filter(f => f.severity === 'high').length
            }))
        };
    }
}