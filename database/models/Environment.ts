import { BaseModelClass } from './BaseModel';
import {
    UUID,
    BaseModel,
    AuthConfiguration
} from './types';
import {
    CreateEnvironmentSchema,
    UpdateEnvironmentSchema,
    EnvironmentSchema
} from './schemas';

export interface Environment extends BaseModel {
    projectId: UUID;
    name: string;
    baseUrl: string;
    authConfig: AuthConfiguration;
    isActive: boolean;
}

export interface CreateEnvironmentData {
    name: string;
    baseUrl: string;
    authConfig?: AuthConfiguration;
    isActive?: boolean;
}

export interface UpdateEnvironmentData {
    name?: string;
    baseUrl?: string;
    authConfig?: AuthConfiguration;
    isActive?: boolean;
}

class EnvironmentModel extends BaseModelClass<Environment> {
    protected tableName = 'environments';
    protected createSchema = CreateEnvironmentSchema;
    protected updateSchema = UpdateEnvironmentSchema;
    protected schema = EnvironmentSchema;

    protected fromRow(row: any): Environment {
        return {
            id: row.id,
            projectId: row.project_id,
            name: row.name,
            baseUrl: row.base_url,
            authConfig: row.auth_config || {},
            isActive: row.is_active,
            createdAt: new Date(row.created_at),
            updatedAt: row.updated_at ? new Date(row.updated_at) : undefined,
        };
    }

    protected toRow(data: Partial<Environment>): Record<string, any> {
        const row: Record<string, any> = {};

        if (data.projectId !== undefined) row.project_id = data.projectId;
        if (data.name !== undefined) row.name = data.name;
        if (data.baseUrl !== undefined) row.base_url = data.baseUrl;
        if (data.authConfig !== undefined) {
            row.auth_config = JSON.stringify(data.authConfig);
        }
        if (data.isActive !== undefined) row.is_active = data.isActive;

        return row;
    }

    /**
     * Create a new environment for a project
     */
    async createForProject(projectId: UUID, data: CreateEnvironmentData): Promise<Environment> {
        const environmentData = {
            ...data,
            projectId,
            authConfig: data.authConfig || {},
            isActive: data.isActive !== undefined ? data.isActive : true
        };

        return super.create(environmentData as any);
    }

    /**
     * Find environments by project ID
     */
    async findByProjectId(projectId: UUID): Promise<Environment[]> {
        const result = await this.find({
            filters: { project_id: projectId },
            orderBy: 'name',
            orderDirection: 'ASC'
        });
        return result.data;
    }

    /**
     * Find active environments by project ID
     */
    async findActiveByProjectId(projectId: UUID): Promise<Environment[]> {
        const result = await this.find({
            filters: {
                project_id: projectId,
                is_active: true
            },
            orderBy: 'name',
            orderDirection: 'ASC'
        });
        return result.data;
    }

    /**
     * Find environment by project ID and environment ID
     */
    async findByProjectAndId(projectId: UUID, environmentId: UUID): Promise<Environment | null> {
        const query = `
      SELECT * FROM ${this.tableName} 
      WHERE id = $1 AND project_id = $2
    `;

        const result = await this.query(query, [environmentId, projectId]);

        if (result.rows.length === 0) {
            return null;
        }

        return this.fromRow(result.rows[0]);
    }

    /**
     * Find environment by project ID and name
     */
    async findByProjectAndName(projectId: UUID, name: string): Promise<Environment | null> {
        const query = `
      SELECT * FROM ${this.tableName} 
      WHERE project_id = $1 AND name = $2
    `;

        const result = await this.query(query, [projectId, name]);

        if (result.rows.length === 0) {
            return null;
        }

        return this.fromRow(result.rows[0]);
    }

    /**
     * Check if environment name is unique within a project
     */
    async isNameUniqueInProject(
        projectId: UUID,
        name: string,
        excludeEnvironmentId?: UUID
    ): Promise<boolean> {
        let query = `
      SELECT 1 FROM ${this.tableName} 
      WHERE project_id = $1 AND name = $2
    `;
        const params = [projectId, name];

        if (excludeEnvironmentId) {
            query += ` AND id != $3`;
            params.push(excludeEnvironmentId);
        }

        const result = await this.query(query, params);
        return result.rows.length === 0;
    }

    /**
     * Toggle environment active status
     */
    async toggleActive(id: UUID): Promise<Environment | null> {
        const environment = await this.findById(id);
        if (!environment) {
            return null;
        }

        return this.update(id, { isActive: !environment.isActive });
    }

    /**
     * Update authentication configuration
     */
    async updateAuthConfig(id: UUID, authConfig: AuthConfiguration): Promise<Environment | null> {
        return this.update(id, { authConfig });
    }

    /**
     * Get environments with their test and scan counts
     */
    async findWithActivityCounts(projectId: UUID): Promise<Array<Environment & {
        testCount: number;
        scanCount: number;
        lastTestDate?: Date;
        lastScanDate?: Date;
    }>> {
        const query = `
      SELECT 
        e.*,
        COUNT(DISTINCT tr.id) as test_count,
        COUNT(DISTINCT ss.id) as scan_count,
        MAX(tr.start_time) as last_test_date,
        MAX(ss.created_at) as last_scan_date
      FROM ${this.tableName} e
      LEFT JOIN test_results tr ON e.id = tr.environment_id
      LEFT JOIN security_scans ss ON e.id = ss.environment_id
      WHERE e.project_id = $1
      GROUP BY e.id, e.project_id, e.name, e.base_url, e.auth_config, e.is_active, e.created_at
      ORDER BY e.name ASC
    `;

        const result = await this.query(query, [projectId]);

        return result.rows.map(row => ({
            ...this.fromRow(row),
            testCount: parseInt(row.test_count),
            scanCount: parseInt(row.scan_count),
            lastTestDate: row.last_test_date ? new Date(row.last_test_date) : undefined,
            lastScanDate: row.last_scan_date ? new Date(row.last_scan_date) : undefined,
        }));
    }

    /**
     * Find environments that need health checks
     */
    async findNeedingHealthCheck(hoursThreshold: number = 24): Promise<Environment[]> {
        const query = `
      SELECT DISTINCT e.*
      FROM ${this.tableName} e
      LEFT JOIN test_results tr ON e.id = tr.environment_id 
        AND tr.start_time >= NOW() - INTERVAL '${hoursThreshold} hours'
      WHERE e.is_active = true 
        AND tr.id IS NULL
      ORDER BY e.created_at ASC
    `;

        const result = await this.query(query);
        return result.rows.map(row => this.fromRow(row));
    }

    /**
     * Get environment statistics for a project
     */
    async getProjectEnvironmentStats(projectId: UUID): Promise<{
        total: number;
        active: number;
        inactive: number;
        byName: Record<string, number>;
    }> {
        const queries = [
            // Total environments
            `SELECT COUNT(*) as total FROM ${this.tableName} WHERE project_id = $1`,

            // Active environments
            `SELECT COUNT(*) as active FROM ${this.tableName} 
       WHERE project_id = $1 AND is_active = true`,

            // Environments by name (common patterns)
            `SELECT name, COUNT(*) as count FROM ${this.tableName} 
       WHERE project_id = $1 GROUP BY name ORDER BY count DESC`
        ];

        const [totalResult, activeResult, nameResult] = await Promise.all(
            queries.map(query => this.query(query, [projectId]))
        );

        const total = parseInt(totalResult.rows[0].total);
        const active = parseInt(activeResult.rows[0].active);

        const byName = nameResult.rows.reduce((acc: Record<string, number>, row: any) => {
            acc[row.name] = parseInt(row.count);
            return acc;
        }, {});

        return {
            total,
            active,
            inactive: total - active,
            byName,
        };
    }

    /**
     * Bulk update environment status
     */
    async bulkUpdateStatus(environmentIds: UUID[], isActive: boolean): Promise<number> {
        if (environmentIds.length === 0) {
            return 0;
        }

        const placeholders = environmentIds.map((_, index) => `$${index + 1}`).join(', ');
        const query = `
      UPDATE ${this.tableName} 
      SET is_active = $${environmentIds.length + 1}
      WHERE id IN (${placeholders})
    `;

        const result = await this.query(query, [...environmentIds, isActive]);
        return result.rowCount;
    }

    /**
     * Find environments with similar base URLs (for duplicate detection)
     */
    async findSimilarUrls(baseUrl: string, projectId?: UUID): Promise<Environment[]> {
        // Extract domain from URL for comparison
        const urlPattern = baseUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '');

        let query = `
      SELECT * FROM ${this.tableName} 
      WHERE base_url ILIKE $1
    `;
        const params = [`%${urlPattern}%`];

        if (projectId) {
            query += ` AND project_id = $2`;
            params.push(projectId);
        }

        query += ` ORDER BY created_at DESC`;

        const result = await this.query(query, params);
        return result.rows.map(row => this.fromRow(row));
    }

    /**
     * Delete environments by project ID (cascade delete)
     */
    async deleteByProjectId(projectId: UUID): Promise<number> {
        const query = `DELETE FROM ${this.tableName} WHERE project_id = $1`;
        const result = await this.query(query, [projectId]);
        return result.rowCount;
    }
}

export const environmentModel = new EnvironmentModel();