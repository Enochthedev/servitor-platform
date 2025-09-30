import { BaseModelClass } from './BaseModel';
import {
    UUID,
    BaseModel,
    PublicShowcaseSettings
} from './types';
import {
    CreateAPIProjectSchema,
    UpdateAPIProjectSchema,
    APIProjectSchema
} from './schemas';

export interface APIProject extends BaseModel {
    userId: UUID;
    name: string;
    description: string | null;
    baseUrl: string;
    publicShowcase: PublicShowcaseSettings;
}

export interface CreateAPIProjectData {
    name: string;
    description?: string;
    baseUrl: string;
    publicShowcase?: PublicShowcaseSettings;
}

export interface UpdateAPIProjectData {
    name?: string;
    description?: string;
    baseUrl?: string;
    publicShowcase?: PublicShowcaseSettings;
}

class APIProjectModel extends BaseModelClass<APIProject> {
    protected tableName = 'api_projects';
    protected createSchema = CreateAPIProjectSchema;
    protected updateSchema = UpdateAPIProjectSchema;
    protected schema = APIProjectSchema;

    protected fromRow(row: any): APIProject {
        return {
            id: row.id,
            userId: row.user_id,
            name: row.name,
            description: row.description,
            baseUrl: row.base_url,
            publicShowcase: row.public_showcase || { enabled: false },
            createdAt: new Date(row.created_at),
            updatedAt: new Date(row.updated_at),
        };
    }

    protected toRow(data: Partial<APIProject>): Record<string, any> {
        const row: Record<string, any> = {};

        if (data.userId !== undefined) row.user_id = data.userId;
        if (data.name !== undefined) row.name = data.name;
        if (data.description !== undefined) row.description = data.description;
        if (data.baseUrl !== undefined) row.base_url = data.baseUrl;
        if (data.publicShowcase !== undefined) {
            row.public_showcase = JSON.stringify(data.publicShowcase);
        }

        return row;
    }

    /**
     * Create a new API project for a user
     */
    async createForUser(userId: UUID, data: CreateAPIProjectData): Promise<APIProject> {
        const projectData = {
            ...data,
            userId,
            publicShowcase: data.publicShowcase || { enabled: false }
        };

        return super.create(projectData as any);
    }

    /**
     * Find projects by user ID
     */
    async findByUserId(userId: UUID): Promise<APIProject[]> {
        const result = await this.find({
            filters: { user_id: userId },
            orderBy: 'created_at',
            orderDirection: 'DESC'
        });
        return result.data;
    }

    /**
     * Find projects with public showcase enabled
     */
    async findPublicShowcases(): Promise<APIProject[]> {
        const query = `
      SELECT * FROM ${this.tableName} 
      WHERE public_showcase->>'enabled' = 'true'
      ORDER BY created_at DESC
    `;

        const result = await this.query(query);
        return result.rows.map((row: any) => this.fromRow(row));
    }

    /**
     * Find project by user ID and project ID (for authorization)
     */
    async findByUserAndId(userId: UUID, projectId: UUID): Promise<APIProject | null> {
        const query = `
      SELECT * FROM ${this.tableName} 
      WHERE id = $1 AND user_id = $2
    `;

        const result = await this.query(query, [projectId, userId]);

        if (result.rows.length === 0) {
            return null;
        }

        return this.fromRow(result.rows[0]);
    }

    /**
     * Update public showcase settings
     */
    async updatePublicShowcase(
        id: UUID,
        showcaseSettings: PublicShowcaseSettings
    ): Promise<APIProject | null> {
        return this.update(id, { publicShowcase: showcaseSettings });
    }

    /**
     * Search projects by name or description
     */
    async search(query: string, userId?: UUID): Promise<APIProject[]> {
        let sql = `
      SELECT * FROM ${this.tableName} 
      WHERE (name ILIKE $1 OR description ILIKE $1)
    `;
        const params = [`%${query}%`];

        if (userId) {
            sql += ` AND user_id = $2`;
            params.push(userId);
        }

        sql += ` ORDER BY name ASC`;

        const result = await this.query(sql, params);
        return result.rows.map((row: any) => this.fromRow(row));
    }

    /**
     * Get project statistics for a user
     */
    async getUserProjectStats(userId: UUID): Promise<{
        total: number;
        publicShowcases: number;
        recentlyCreated: number;
    }> {
        const queries = [
            // Total projects
            `SELECT COUNT(*) as total FROM ${this.tableName} WHERE user_id = $1`,

            // Public showcases
            `SELECT COUNT(*) as public FROM ${this.tableName} 
       WHERE user_id = $1 AND public_showcase->>'enabled' = 'true'`,

            // Recently created (last 30 days)
            `SELECT COUNT(*) as recent FROM ${this.tableName} 
       WHERE user_id = $1 AND created_at >= NOW() - INTERVAL '30 days'`
        ];

        const [totalResult, publicResult, recentResult] = await Promise.all(
            queries.map(query => this.query(query, [userId]))
        );

        return {
            total: parseInt(totalResult.rows[0].total),
            publicShowcases: parseInt(publicResult.rows[0].public),
            recentlyCreated: parseInt(recentResult.rows[0].recent),
        };
    }

    /**
     * Get projects with their environment count
     */
    async findWithEnvironmentCount(userId?: UUID): Promise<Array<APIProject & { environmentCount: number }>> {
        let sql = `
      SELECT p.*, COUNT(e.id) as environment_count
      FROM ${this.tableName} p
      LEFT JOIN environments e ON p.id = e.project_id
    `;
        const params: any[] = [];

        if (userId) {
            sql += ` WHERE p.user_id = $1`;
            params.push(userId);
        }

        sql += `
      GROUP BY p.id, p.user_id, p.name, p.description, p.base_url, p.public_showcase, p.created_at, p.updated_at
      ORDER BY p.created_at DESC
    `;

        const result = await this.query(sql, params);

        return result.rows.map((row: any) => ({
            ...this.fromRow(row),
            environmentCount: parseInt(row.environment_count)
        }));
    }

    /**
     * Check if user owns the project
     */
    async isOwnedByUser(projectId: UUID, userId: UUID): Promise<boolean> {
        const query = `SELECT 1 FROM ${this.tableName} WHERE id = $1 AND user_id = $2`;
        const result = await this.query(query, [projectId, userId]);
        return result.rows.length > 0;
    }

    /**
     * Get project with user information
     */
    async findWithUser(projectId: UUID): Promise<(APIProject & { user: { name: string; email: string } }) | null> {
        const query = `
      SELECT p.*, u.name as user_name, u.email as user_email
      FROM ${this.tableName} p
      JOIN users u ON p.user_id = u.id
      WHERE p.id = $1
    `;

        const result = await this.query(query, [projectId]);

        if (result.rows.length === 0) {
            return null;
        }

        const row = result.rows[0];
        return {
            ...this.fromRow(row),
            user: {
                name: row.user_name,
                email: row.user_email
            }
        };
    }

    /**
     * Bulk update public showcase status
     */
    async bulkUpdateShowcaseStatus(projectIds: UUID[], enabled: boolean): Promise<number> {
        if (projectIds.length === 0) {
            return 0;
        }

        const placeholders = projectIds.map((_, index) => `$${index + 1}`).join(', ');
        const query = `
      UPDATE ${this.tableName} 
      SET public_showcase = jsonb_set(public_showcase, '{enabled}', $${projectIds.length + 1}::jsonb),
          updated_at = NOW()
      WHERE id IN (${placeholders})
    `;

        const result = await this.query(query, [...projectIds, JSON.stringify(enabled)]);
        return result.rowCount;
    }

    /**
     * Get projects that need attention (no recent activity)
     */
    async findInactiveProjects(userId: UUID, daysSinceLastActivity: number = 30): Promise<APIProject[]> {
        const query = `
      SELECT DISTINCT p.*
      FROM ${this.tableName} p
      LEFT JOIN test_results tr ON p.id = tr.project_id AND tr.start_time >= NOW() - INTERVAL '${daysSinceLastActivity} days'
      LEFT JOIN security_scans ss ON p.id = ss.project_id AND ss.created_at >= NOW() - INTERVAL '${daysSinceLastActivity} days'
      WHERE p.user_id = $1 
        AND tr.id IS NULL 
        AND ss.id IS NULL
      ORDER BY p.updated_at DESC
    `;

        const result = await this.query(query, [userId]);
        return result.rows.map((row: any) => this.fromRow(row));
    }
}

export const apiProjectModel = new APIProjectModel();