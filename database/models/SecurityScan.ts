import { BaseModelClass } from './BaseModel';
import {
    UUID,
    BaseModel,
    ScanType,
    ScanStatus,
    SecurityFinding,
    AIAnalysis
} from './types';
import {
    CreateSecurityScanSchema,
    UpdateSecurityScanSchema,
    SecurityScanSchema
} from './schemas';

export interface SecurityScan extends BaseModel {
    projectId: UUID;
    environmentId: UUID | null;
    scanType: ScanType;
    status: ScanStatus;
    findings: SecurityFinding[];
    overallScore: number | null;
    aiAnalysis: AIAnalysis;
    completedAt: Date | null;
}

export interface CreateSecurityScanData {
    projectId: UUID;
    environmentId?: UUID;
    scanType: ScanType;
}

export interface UpdateSecurityScanData {
    status?: ScanStatus;
    findings?: SecurityFinding[];
    overallScore?: number;
    aiAnalysis?: AIAnalysis;
    completedAt?: Date;
}

class SecurityScanModel extends BaseModelClass<SecurityScan> {
    protected tableName = 'security_scans';
    protected createSchema = CreateSecurityScanSchema;
    protected updateSchema = UpdateSecurityScanSchema;
    protected schema = SecurityScanSchema;

    protected fromRow(row: any): SecurityScan {
        return {
            id: row.id,
            projectId: row.project_id,
            environmentId: row.environment_id,
            scanType: row.scan_type as ScanType,
            status: row.status as ScanStatus,
            findings: row.findings || [],
            overallScore: row.overall_score,
            aiAnalysis: row.ai_analysis || { summary: '', recommendations: [] },
            createdAt: new Date(row.created_at),
            updatedAt: row.updated_at ? new Date(row.updated_at) : undefined,
            completedAt: row.completed_at ? new Date(row.completed_at) : null,
        };
    }

    protected toRow(data: Partial<SecurityScan>): Record<string, any> {
        const row: Record<string, any> = {};

        if (data.projectId !== undefined) row.project_id = data.projectId;
        if (data.environmentId !== undefined) row.environment_id = data.environmentId;
        if (data.scanType !== undefined) row.scan_type = data.scanType;
        if (data.status !== undefined) row.status = data.status;
        if (data.findings !== undefined) row.findings = JSON.stringify(data.findings);
        if (data.overallScore !== undefined) row.overall_score = data.overallScore;
        if (data.aiAnalysis !== undefined) row.ai_analysis = JSON.stringify(data.aiAnalysis);
        if (data.completedAt !== undefined) row.completed_at = data.completedAt;

        return row;
    }

    /**
     * Create a new security scan
     */
    async create(data: CreateSecurityScanData): Promise<SecurityScan> {
        const scanData = {
            ...data,
            status: ScanStatus.PENDING,
            findings: [],
            aiAnalysis: { summary: '', recommendations: [] }
        };

        return super.create(scanData as any);
    }

    /**
     * Find scans by project ID
     */
    async findByProjectId(projectId: UUID): Promise<SecurityScan[]> {
        const result = await this.find({
            filters: { project_id: projectId },
            orderBy: 'created_at',
            orderDirection: 'DESC'
        });
        return result.data;
    }

    /**
     * Find scans by environment ID
     */
    async findByEnvironmentId(environmentId: UUID): Promise<SecurityScan[]> {
        const result = await this.find({
            filters: { environment_id: environmentId },
            orderBy: 'created_at',
            orderDirection: 'DESC'
        });
        return result.data;
    }

    /**
     * Find latest scan for a project
     */
    async findLatestByProjectId(projectId: UUID): Promise<SecurityScan | null> {
        const query = `
      SELECT * FROM ${this.tableName} 
      WHERE project_id = $1 
      ORDER BY created_at DESC 
      LIMIT 1
    `;

        const result = await this.query(query, [projectId]);

        if (result.rows.length === 0) {
            return null;
        }

        return this.fromRow(result.rows[0]);
    }

    /**
     * Find latest completed scan for a project
     */
    async findLatestCompletedByProjectId(projectId: UUID): Promise<SecurityScan | null> {
        const query = `
      SELECT * FROM ${this.tableName} 
      WHERE project_id = $1 AND status = $2
      ORDER BY completed_at DESC 
      LIMIT 1
    `;

        const result = await this.query(query, [projectId, ScanStatus.COMPLETED]);

        if (result.rows.length === 0) {
            return null;
        }

        return this.fromRow(result.rows[0]);
    }

    /**
     * Find running scans
     */
    async findRunningScans(): Promise<SecurityScan[]> {
        const result = await this.find({
            filters: { status: ScanStatus.RUNNING },
            orderBy: 'created_at',
            orderDirection: 'ASC'
        });
        return result.data;
    }

    /**
     * Find pending scans (queue)
     */
    async findPendingScans(): Promise<SecurityScan[]> {
        const result = await this.find({
            filters: { status: ScanStatus.PENDING },
            orderBy: 'created_at',
            orderDirection: 'ASC'
        });
        return result.data;
    }

    /**
     * Update scan status
     */
    async updateStatus(id: UUID, status: ScanStatus): Promise<SecurityScan | null> {
        const updateData: UpdateSecurityScanData = { status };

        if (status === ScanStatus.COMPLETED) {
            updateData.completedAt = new Date();
        }

        return this.update(id, updateData);
    }

    /**
     * Complete scan with results
     */
    async completeScan(
        id: UUID,
        findings: SecurityFinding[],
        overallScore: number,
        aiAnalysis?: AIAnalysis
    ): Promise<SecurityScan | null> {
        return this.update(id, {
            status: ScanStatus.COMPLETED,
            findings,
            overallScore,
            aiAnalysis,
            completedAt: new Date()
        });
    }

    /**
     * Fail scan with error
     */
    async failScan(id: UUID, errorMessage: string): Promise<SecurityScan | null> {
        return this.update(id, {
            status: ScanStatus.FAILED,
            aiAnalysis: {
                summary: `Scan failed: ${errorMessage}`,
                recommendations: ['Retry the scan', 'Check API connectivity', 'Review scan configuration']
            }
        });
    }

    /**
     * Get scan statistics for a project
     */
    async getProjectScanStats(projectId: UUID): Promise<{
        total: number;
        completed: number;
        failed: number;
        averageScore: number | null;
        criticalFindings: number;
        highFindings: number;
        lastScanDate: Date | null;
    }> {
        const queries = [
            // Total scans
            `SELECT COUNT(*) as total FROM ${this.tableName} WHERE project_id = $1`,

            // Completed scans
            `SELECT COUNT(*) as completed FROM ${this.tableName} 
       WHERE project_id = $1 AND status = 'completed'`,

            // Failed scans
            `SELECT COUNT(*) as failed FROM ${this.tableName} 
       WHERE project_id = $1 AND status = 'failed'`,

            // Average score
            `SELECT AVG(overall_score) as avg_score FROM ${this.tableName} 
       WHERE project_id = $1 AND overall_score IS NOT NULL`,

            // Latest scan date
            `SELECT MAX(created_at) as last_scan FROM ${this.tableName} 
       WHERE project_id = $1`
        ];

        const [totalResult, completedResult, failedResult, avgScoreResult, lastScanResult] =
            await Promise.all(queries.map(query => this.query(query, [projectId])));

        // Count critical and high findings from latest completed scan
        const latestScan = await this.findLatestCompletedByProjectId(projectId);
        let criticalFindings = 0;
        let highFindings = 0;

        if (latestScan) {
            criticalFindings = latestScan.findings.filter(f => f.severity === 'critical').length;
            highFindings = latestScan.findings.filter(f => f.severity === 'high').length;
        }

        return {
            total: parseInt(totalResult.rows[0].total),
            completed: parseInt(completedResult.rows[0].completed),
            failed: parseInt(failedResult.rows[0].failed),
            averageScore: avgScoreResult.rows[0].avg_score ?
                parseFloat(avgScoreResult.rows[0].avg_score) : null,
            criticalFindings,
            highFindings,
            lastScanDate: lastScanResult.rows[0].last_scan ?
                new Date(lastScanResult.rows[0].last_scan) : null,
        };
    }

    /**
     * Find scans with critical findings
     */
    async findWithCriticalFindings(): Promise<SecurityScan[]> {
        const query = `
      SELECT * FROM ${this.tableName} 
      WHERE status = 'completed' 
        AND findings::text LIKE '%"severity":"critical"%'
      ORDER BY created_at DESC
    `;

        const result = await this.query(query);
        return result.rows.map(row => this.fromRow(row));
    }

    /**
     * Get scan history with trend analysis
     */
    async getScanHistory(projectId: UUID, limit: number = 10): Promise<Array<SecurityScan & {
        scoreChange?: number;
        findingsChange?: number;
    }>> {
        const scans = await this.find({
            filters: {
                project_id: projectId,
                status: ScanStatus.COMPLETED
            },
            orderBy: 'completed_at',
            orderDirection: 'DESC',
            limit
        });

        const scansWithTrends = scans.data.map((scan, index) => {
            const previousScan = scans.data[index + 1];
            let scoreChange: number | undefined;
            let findingsChange: number | undefined;

            if (previousScan && scan.overallScore && previousScan.overallScore) {
                scoreChange = scan.overallScore - previousScan.overallScore;
                findingsChange = scan.findings.length - previousScan.findings.length;
            }

            return {
                ...scan,
                scoreChange,
                findingsChange
            };
        });

        return scansWithTrends;
    }

    /**
     * Find scans that need AI analysis
     */
    async findNeedingAIAnalysis(): Promise<SecurityScan[]> {
        const query = `
      SELECT * FROM ${this.tableName} 
      WHERE status = 'completed' 
        AND (ai_analysis IS NULL OR ai_analysis->>'summary' = '')
        AND findings IS NOT NULL
      ORDER BY completed_at ASC
    `;

        const result = await this.query(query);
        return result.rows.map(row => this.fromRow(row));
    }

    /**
     * Update AI analysis for a scan
     */
    async updateAIAnalysis(id: UUID, aiAnalysis: AIAnalysis): Promise<SecurityScan | null> {
        return this.update(id, { aiAnalysis });
    }

    /**
     * Delete old scans (cleanup)
     */
    async deleteOldScans(daysOld: number = 90): Promise<number> {
        const query = `
      DELETE FROM ${this.tableName} 
      WHERE created_at < NOW() - INTERVAL '${daysOld} days'
        AND status IN ('completed', 'failed')
    `;

        const result = await this.query(query);
        return result.rowCount;
    }

    /**
     * Get global scan statistics
     */
    async getGlobalStats(): Promise<{
        totalScans: number;
        completedScans: number;
        averageScore: number | null;
        mostCommonFindings: Array<{ category: string; count: number }>;
    }> {
        const queries = [
            // Total scans
            `SELECT COUNT(*) as total FROM ${this.tableName}`,

            // Completed scans
            `SELECT COUNT(*) as completed FROM ${this.tableName} WHERE status = 'completed'`,

            // Average score
            `SELECT AVG(overall_score) as avg_score FROM ${this.tableName} 
       WHERE overall_score IS NOT NULL`
        ];

        const [totalResult, completedResult, avgScoreResult] =
            await Promise.all(queries.map(query => this.query(query)));

        // Get most common finding categories
        const findingsQuery = `
      SELECT 
        jsonb_array_elements(findings)->>'category' as category,
        COUNT(*) as count
      FROM ${this.tableName} 
      WHERE status = 'completed' AND findings IS NOT NULL
      GROUP BY category
      ORDER BY count DESC
      LIMIT 10
    `;

        const findingsResult = await this.query(findingsQuery);

        return {
            totalScans: parseInt(totalResult.rows[0].total),
            completedScans: parseInt(completedResult.rows[0].completed),
            averageScore: avgScoreResult.rows[0].avg_score ?
                parseFloat(avgScoreResult.rows[0].avg_score) : null,
            mostCommonFindings: findingsResult.rows.map((row: any) => ({
                category: row.category,
                count: parseInt(row.count)
            }))
        };
    }
}

export const securityScanModel = new SecurityScanModel();