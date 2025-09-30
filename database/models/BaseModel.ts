import { PoolClient } from 'pg';
import { db } from '../utils/connection';
import { logger } from '../utils/logger';
import { UUID, BaseModel, QueryOptions, PaginatedResult, ValidationResult } from './types';
import { z } from 'zod';

export abstract class BaseModelClass<T extends BaseModel> {
    protected abstract tableName: string;
    protected abstract createSchema: z.ZodSchema<any>;
    protected abstract updateSchema: z.ZodSchema<any>;
    protected abstract schema: z.ZodSchema<T>;

    /**
     * Validate data against a schema
     */
    protected validate<S>(schema: z.ZodSchema<S>, data: unknown): ValidationResult & { data?: S } {
        const result = schema.safeParse(data);

        if (result.success) {
            return {
                isValid: true,
                errors: [],
                data: result.data
            };
        } else {
            return {
                isValid: false,
                errors: result.error.issues.map((err: any) => `${err.path.join('.')}: ${err.message}`)
            };
        }
    }

    /**
     * Convert database row to model instance
     */
    protected abstract fromRow(row: any): T;

    /**
     * Convert model instance to database row
     */
    protected abstract toRow(data: Partial<T>): Record<string, any>;

    /**
     * Create a new record
     */
    async create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T> {
        const validation = this.validate(this.createSchema, data);
        if (!validation.isValid) {
            throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
        }

        const row = this.toRow(validation.data);
        const columns = Object.keys(row);
        const values = Object.values(row);
        const placeholders = values.map((_, index) => `$${index + 1}`).join(', ');

        const query = `
      INSERT INTO ${this.tableName} (${columns.join(', ')})
      VALUES (${placeholders})
      RETURNING *
    `;

        try {
            const result = await db.query(query, values);
            const createdRecord = this.fromRow(result.rows[0]);

            logger.debug(`Created ${this.tableName} record:`, { id: createdRecord.id });
            return createdRecord;
        } catch (error) {
            logger.error(`Failed to create ${this.tableName} record:`, error);
            throw error;
        }
    }

    /**
     * Find a record by ID
     */
    async findById(id: UUID): Promise<T | null> {
        const query = `SELECT * FROM ${this.tableName} WHERE id = $1`;

        try {
            const result = await db.query(query, [id]);

            if (result.rows.length === 0) {
                return null;
            }

            return this.fromRow(result.rows[0]);
        } catch (error) {
            logger.error(`Failed to find ${this.tableName} by ID:`, error);
            throw error;
        }
    }

    /**
     * Find records with optional filtering and pagination
     */
    async find(options: QueryOptions = {}): Promise<PaginatedResult<T>> {
        const {
            limit = 50,
            offset = 0,
            orderBy = 'created_at',
            orderDirection = 'DESC',
            filters = {}
        } = options;

        // Build WHERE clause
        const whereConditions: string[] = [];
        const whereValues: any[] = [];
        let paramIndex = 1;

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== null) {
                whereConditions.push(`${key} = $${paramIndex}`);
                whereValues.push(value);
                paramIndex++;
            }
        });

        const whereClause = whereConditions.length > 0
            ? `WHERE ${whereConditions.join(' AND ')}`
            : '';

        // Count query
        const countQuery = `
      SELECT COUNT(*) as total 
      FROM ${this.tableName} 
      ${whereClause}
    `;

        // Data query
        const dataQuery = `
      SELECT * 
      FROM ${this.tableName} 
      ${whereClause}
      ORDER BY ${orderBy} ${orderDirection}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

        try {
            const [countResult, dataResult] = await Promise.all([
                db.query(countQuery, whereValues),
                db.query(dataQuery, [...whereValues, limit, offset])
            ]);

            const total = parseInt(countResult.rows[0].total);
            const data = dataResult.rows.map((row: any) => this.fromRow(row));
            const page = Math.floor(offset / limit) + 1;

            return {
                data,
                total,
                page,
                pageSize: limit,
                hasNext: offset + limit < total,
                hasPrevious: offset > 0,
            };
        } catch (error) {
            logger.error(`Failed to find ${this.tableName} records:`, error);
            throw error;
        }
    }

    /**
     * Update a record by ID
     */
    async update(id: UUID, data: Partial<Omit<T, 'id' | 'createdAt'>>): Promise<T | null> {
        const validation = this.validate(this.updateSchema, data);
        if (!validation.isValid) {
            throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
        }

        const row = this.toRow(validation.data);
        const updates = Object.keys(row);
        const values = Object.values(row);

        if (updates.length === 0) {
            throw new Error('No valid fields to update');
        }

        const setClause = updates.map((key, index) => `${key} = $${index + 1}`).join(', ');
        const query = `
      UPDATE ${this.tableName} 
      SET ${setClause}, updated_at = NOW()
      WHERE id = $${updates.length + 1}
      RETURNING *
    `;

        try {
            const result = await db.query(query, [...values, id]);

            if (result.rows.length === 0) {
                return null;
            }

            const updatedRecord = this.fromRow(result.rows[0]);
            logger.debug(`Updated ${this.tableName} record:`, { id });
            return updatedRecord;
        } catch (error) {
            logger.error(`Failed to update ${this.tableName} record:`, error);
            throw error;
        }
    }

    /**
     * Delete a record by ID
     */
    async delete(id: UUID): Promise<boolean> {
        const query = `DELETE FROM ${this.tableName} WHERE id = $1`;

        try {
            const result = await db.query(query, [id]);
            const deleted = result.rowCount > 0;

            if (deleted) {
                logger.debug(`Deleted ${this.tableName} record:`, { id });
            }

            return deleted;
        } catch (error) {
            logger.error(`Failed to delete ${this.tableName} record:`, error);
            throw error;
        }
    }

    /**
     * Check if a record exists by ID
     */
    async exists(id: UUID): Promise<boolean> {
        const query = `SELECT 1 FROM ${this.tableName} WHERE id = $1 LIMIT 1`;

        try {
            const result = await db.query(query, [id]);
            return result.rows.length > 0;
        } catch (error) {
            logger.error(`Failed to check if ${this.tableName} record exists:`, error);
            throw error;
        }
    }

    /**
     * Execute a custom query within a transaction
     */
    async transaction<R>(callback: (client: PoolClient) => Promise<R>): Promise<R> {
        return db.transaction(callback);
    }

    /**
     * Execute a raw query
     */
    async query(sql: string, params: any[] = []): Promise<any> {
        return db.query(sql, params);
    }

    /**
     * Bulk insert records
     */
    async bulkCreate(records: Omit<T, 'id' | 'createdAt' | 'updatedAt'>[]): Promise<T[]> {
        if (records.length === 0) {
            return [];
        }

        // Validate all records
        const validatedRecords = records.map(record => {
            const validation = this.validate(this.createSchema, record);
            if (!validation.isValid) {
                throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
            }
            return validation.data;
        });

        return this.transaction(async (client) => {
            const results: T[] = [];

            for (const record of validatedRecords) {
                const row = this.toRow(record);
                const columns = Object.keys(row);
                const values = Object.values(row);
                const placeholders = values.map((_, index) => `$${index + 1}`).join(', ');

                const query = `
          INSERT INTO ${this.tableName} (${columns.join(', ')})
          VALUES (${placeholders})
          RETURNING *
        `;

                const result = await client.query(query, values);
                results.push(this.fromRow(result.rows[0]));
            }

            logger.debug(`Bulk created ${results.length} ${this.tableName} records`);
            return results;
        });
    }

    /**
     * Count records with optional filtering
     */
    async count(filters: Record<string, any> = {}): Promise<number> {
        const whereConditions: string[] = [];
        const whereValues: any[] = [];
        let paramIndex = 1;

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== null) {
                whereConditions.push(`${key} = $${paramIndex}`);
                whereValues.push(value);
                paramIndex++;
            }
        });

        const whereClause = whereConditions.length > 0
            ? `WHERE ${whereConditions.join(' AND ')}`
            : '';

        const query = `SELECT COUNT(*) as total FROM ${this.tableName} ${whereClause}`;

        try {
            const result = await db.query(query, whereValues);
            return parseInt(result.rows[0].total);
        } catch (error) {
            logger.error(`Failed to count ${this.tableName} records:`, error);
            throw error;
        }
    }
}