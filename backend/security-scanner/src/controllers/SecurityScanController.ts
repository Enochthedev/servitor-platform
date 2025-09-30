import { FastifyRequest, FastifyReply } from 'fastify';
import { SecurityScannerService } from '../services/SecurityScannerService';
import { SecurityReportService } from '../services/SecurityReportService';
import { ScanConfiguration } from '../types/security';
import { logger } from '../utils/logger';
import { z } from 'zod';

const scanRequestSchema = z.object({
    projectId: z.string().uuid(),
    environment: z.string().min(1),
    baseUrl: z.string().url(),
    endpoints: z.array(z.object({
        path: z.string(),
        method: z.string(),
        parameters: z.array(z.object({
            name: z.string(),
            type: z.enum(['query', 'body', 'header', 'path']),
            required: z.boolean(),
            example: z.string().optional()
        })).optional(),
        headers: z.record(z.string()).optional(),
        expectedStatus: z.number().optional()
    })).optional(),
    authConfig: z.object({
        type: z.enum(['none', 'bearer', 'basic', 'apikey']),
        token: z.string().optional(),
        username: z.string().optional(),
        password: z.string().optional(),
        apiKey: z.string().optional(),
        headerName: z.string().optional()
    }).optional(),
    scanDepth: z.enum(['basic', 'comprehensive']).default('basic'),
    timeout: z.number().default(30000)
});

const scanParamsSchema = z.object({
    scanId: z.string().uuid()
});

const projectParamsSchema = z.object({
    projectId: z.string().uuid()
});

export class SecurityScanController {
    private securityScannerService: SecurityScannerService;
    private reportService: SecurityReportService;

    constructor() {
        this.securityScannerService = new SecurityScannerService();
        this.reportService = new SecurityReportService();
    }

    async startScan(request: FastifyRequest, reply: FastifyReply) {
        try {
            const config = scanRequestSchema.parse(request.body);

            logger.info(`Starting security scan for project ${config.projectId}`);

            // Create scan record
            const scan = await this.securityScannerService.createScan(config);

            // Start scan asynchronously
            this.runScanAsync(scan.id, config);

            reply.status(202).send({
                scanId: scan.id,
                status: 'queued',
                message: 'Security scan has been queued and will start shortly'
            });

        } catch (error) {
            logger.error('Error starting security scan:', error);

            if (error instanceof z.ZodError) {
                reply.status(400).send({
                    error: 'Invalid request data',
                    details: error.errors
                });
            } else {
                reply.status(500).send({
                    error: 'Internal server error',
                    message: 'Failed to start security scan'
                });
            }
        }
    }

    async getScan(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { scanId } = scanParamsSchema.parse(request.params);

            const scan = await this.securityScannerService.getScanById(scanId);

            if (!scan) {
                reply.status(404).send({
                    error: 'Scan not found',
                    message: `Security scan with ID ${scanId} was not found`
                });
                return;
            }

            reply.send(scan);

        } catch (error) {
            logger.error('Error retrieving security scan:', error);

            if (error instanceof z.ZodError) {
                reply.status(400).send({
                    error: 'Invalid scan ID',
                    details: error.errors
                });
            } else {
                reply.status(500).send({
                    error: 'Internal server error',
                    message: 'Failed to retrieve security scan'
                });
            }
        }
    }

    async getProjectScans(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { projectId } = projectParamsSchema.parse(request.params);

            const scans = await this.securityScannerService.getScansByProject(projectId);

            reply.send({
                projectId,
                scans,
                total: scans.length
            });

        } catch (error) {
            logger.error('Error retrieving project scans:', error);

            if (error instanceof z.ZodError) {
                reply.status(400).send({
                    error: 'Invalid project ID',
                    details: error.errors
                });
            } else {
                reply.status(500).send({
                    error: 'Internal server error',
                    message: 'Failed to retrieve project scans'
                });
            }
        }
    }

    async getScanFindings(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { scanId } = scanParamsSchema.parse(request.params);
            const query = request.query as any;

            const scan = await this.securityScannerService.getScanById(scanId);

            if (!scan) {
                reply.status(404).send({
                    error: 'Scan not found',
                    message: `Security scan with ID ${scanId} was not found`
                });
                return;
            }

            let findings = scan.findings;

            // Apply filters
            if (query.severity) {
                findings = this.securityScannerService.filterFindingsBySeverity(findings, query.severity);
            }

            if (query.category) {
                findings = this.securityScannerService.filterFindingsByCategory(findings, query.category);
            }

            if (query.endpoint) {
                findings = this.securityScannerService.getFindingsByEndpoint(findings, query.endpoint);
            }

            // Pagination
            const page = parseInt(query.page) || 1;
            const limit = parseInt(query.limit) || 50;
            const offset = (page - 1) * limit;

            const paginatedFindings = findings.slice(offset, offset + limit);

            reply.send({
                scanId,
                findings: paginatedFindings,
                pagination: {
                    page,
                    limit,
                    total: findings.length,
                    pages: Math.ceil(findings.length / limit)
                },
                filters: {
                    severity: query.severity,
                    category: query.category,
                    endpoint: query.endpoint
                }
            });

        } catch (error) {
            logger.error('Error retrieving scan findings:', error);

            if (error instanceof z.ZodError) {
                reply.status(400).send({
                    error: 'Invalid request parameters',
                    details: error.errors
                });
            } else {
                reply.status(500).send({
                    error: 'Internal server error',
                    message: 'Failed to retrieve scan findings'
                });
            }
        }
    }

    async getScanSummary(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { scanId } = scanParamsSchema.parse(request.params);

            const scan = await this.securityScannerService.getScanById(scanId);

            if (!scan) {
                reply.status(404).send({
                    error: 'Scan not found',
                    message: `Security scan with ID ${scanId} was not found`
                });
                return;
            }

            const categories = this.securityScannerService.getUniqueCategories(scan.findings);

            const summary = {
                scanId,
                overallScore: scan.overallScore,
                status: scan.status,
                createdAt: scan.createdAt,
                completedAt: scan.completedAt,
                findings: {
                    total: scan.findings.length,
                    critical: scan.findings.filter(f => f.severity === 'critical').length,
                    high: scan.findings.filter(f => f.severity === 'high').length,
                    medium: scan.findings.filter(f => f.severity === 'medium').length,
                    low: scan.findings.filter(f => f.severity === 'low').length
                },
                categories,
                topFindings: scan.findings
                    .sort((a, b) => {
                        const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
                        return severityOrder[b.severity] - severityOrder[a.severity];
                    })
                    .slice(0, 5)
            };

            reply.send(summary);

        } catch (error) {
            logger.error('Error retrieving scan summary:', error);

            if (error instanceof z.ZodError) {
                reply.status(400).send({
                    error: 'Invalid scan ID',
                    details: error.errors
                });
            } else {
                reply.status(500).send({
                    error: 'Internal server error',
                    message: 'Failed to retrieve scan summary'
                });
            }
        }
    }

    private async runScanAsync(scanId: string, config: ScanConfiguration) {
        try {
            await this.securityScannerService.updateScanStatus(scanId, 'running');

            const result = await this.securityScannerService.runScan(config);

            await this.securityScannerService.completeScan(scanId, result);

            logger.info(`Security scan ${scanId} completed successfully`);

        } catch (error) {
            logger.error(`Security scan ${scanId} failed:`, error);

            await this.securityScannerService.updateScanStatus(
                scanId,
                'failed',
                error instanceof Error ? error.message : 'Unknown error'
            );
        }
    }

    async generateReport(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { scanId } = scanParamsSchema.parse(request.params);

            const scan = await this.securityScannerService.getScanById(scanId);

            if (!scan) {
                reply.status(404).send({
                    error: 'Scan not found',
                    message: `Security scan with ID ${scanId} was not found`
                });
                return;
            }

            if (scan.status !== 'completed') {
                reply.status(400).send({
                    error: 'Scan not completed',
                    message: 'Cannot generate report for incomplete scan'
                });
                return;
            }

            const report = await this.reportService.generateReport(scan);

            reply.send(report);

        } catch (error) {
            logger.error('Error generating security report:', error);

            if (error instanceof z.ZodError) {
                reply.status(400).send({
                    error: 'Invalid scan ID',
                    details: error.errors
                });
            } else {
                reply.status(500).send({
                    error: 'Internal server error',
                    message: 'Failed to generate security report'
                });
            }
        }
    }

    async getReportSummary(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { scanId } = scanParamsSchema.parse(request.params);

            const scan = await this.securityScannerService.getScanById(scanId);

            if (!scan) {
                reply.status(404).send({
                    error: 'Scan not found',
                    message: `Security scan with ID ${scanId} was not found`
                });
                return;
            }

            if (scan.status !== 'completed') {
                reply.status(400).send({
                    error: 'Scan not completed',
                    message: 'Cannot generate report for incomplete scan'
                });
                return;
            }

            const report = await this.reportService.generateReport(scan);
            const summary = await this.reportService.exportReportSummary(report);

            reply.send(summary);

        } catch (error) {
            logger.error('Error generating report summary:', error);

            if (error instanceof z.ZodError) {
                reply.status(400).send({
                    error: 'Invalid scan ID',
                    details: error.errors
                });
            } else {
                reply.status(500).send({
                    error: 'Internal server error',
                    message: 'Failed to generate report summary'
                });
            }
        }
    }
}