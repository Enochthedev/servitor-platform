import { PoolClient } from 'pg';
import { db } from '../utils/connection';
import { logger } from '../utils/logger';
import {
    UUID,
    MetricData,
    QueryOptions,
    PaginatedResult
} from './types';
import {
    CreateMetricDataSchema,
    MetricDataSchema,
    validateSchema
} from './schemas';

export interface CreateMetricDataInput {
    projectId: UUID;
    environment: string;
    endpoint: string;
    method: string;
    statusCode?: number;
    latencyMs?: number;
    throughputRps?: number;
    errorRate?: number;
    cpuUsage?: number;
    memoryUsageMb?: number;
    responseSizeKb?: number;
    userAgent?: string;
    ipAddress?: string;
    traceId?: string;
}

export interface MetricQueryOptions extends QueryOptions {
    startTime?: Date;
    endTime?: Date;
    environment?: string;
    endpoint?: string;
    method?: string;
    aggregation?: 'raw' | 'hourly' | 'daily';
}

export interface MetricAggregation {
    time: Date;
    projectId: UUID;
    environment: string;
    endpoint: string;
    method: string;
    avgLatencyMs: number;
    maxLatencyMs: number;
    minLatencyMs: number;
    avgThroughputRps: number;
    avgErrorRate: number;
    avgCpuUsage: number;
    avgMemoryUsageMb: number;
    sampleCount: number;
}

class MetricDataModel {
    private tableName = 'metrics';

    /**
     * Validate metric data
     */
    private validate(data: unknown) {
        return validateSchema(CreateMetricDataSchema, data);
    }

    /**
     * Convert database row to MetricData
     */
    private fromRow(row: any): MetricData {
        return {
            time: new Date(row.time),
            projectId: row.project_id,
            environment: row.environment,
            endpoint: row.endpoint,
            method: row.method,
            statusCode: row.status_code,
            latencyMs: row.latency_ms,
            throughputRps: row.throughput_rps,
            errorRate: row.error_rate,
            cpuUsage: row.cpu_usage,
            memoryUsageMb: row.memory_usage_mb,
            responseSizeKb: row.response_size_kb,
            userAgent: row.user_agent,
            ipAddress: row.ip_address,
            traceId: row.trace_id,
        };
    }

    /**
     * Convert MetricData to database row
     */
    private toRow(data: CreateMetricDataInput): Record<string, any> {
        return {
            time: new Date(),
            project_id: data.projectId,
            environment: data.environment,
            endpoint: data.endpoint,
            method: data.method,
            status_code: data.statusCode,
            latency_ms: data.latencyMs,
            throughput_rps: data.throughputRps,
            error_rate: data.errorRate,
            cpu_usage: data.cpuUsage,
            memory_usage_mb: data.memoryUsageMb,
            response_size_kb: data.responseSizeKb,
            user_agent: data.userAgent,
            ip_address: data.ipAddress,
            trace_id: data.traceId,
        };
    }

    /**
     * Insert a single metric data point
     */
    async insert(data: CreateMetricDataInput): Promise<MetricData> {
        const validation = this.validate(data);
        if (!validation.success) {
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
            const result = await db.queryTimescale(query, values);
            const insertedMetric = this.fromRow(result.rows[0]);

            logger.debug('Inserted metric data point:', {
                projectId: insertedMetric.projectId,
                endpoint: insertedMetric.endpoint
            });

            return insertedMetric;
        } catch (error) {
            logger.error('Failed to insert metric data:', error);
            throw error;
        }
    }

    /**
     * Bulk insert metric data points
     */
    async bulkInsert(records: CreateMetricDataInput[]): Promise<number> {
        if (records.length === 0) {
            return 0;
        }

        // Validate all records
        const validatedRecords = records.map(record => {
            const validation = this.validate(record);
            if (!validation.success) {
                throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
            }
            return validation.data;
        });

        return db.timescaleTransaction(async (client) => {
            let insertedCount = 0;

            // Use batch inserts for better performance
            const batchSize = 1000;
            for (let i = 0; i < validatedRecords.length; i += batchSize) {
                const batch = validatedRecords.slice(i, i + batchSize);

                const rows = batch.map(record => this.toRow(record));
                const columns = Object.keys(rows[0]);

                // Build values clause for batch insert
                const valuesClauses: string[] = [];
                const allValues: any[] = [];
                let paramIndex = 1;

                for (const row of rows) {
                    const rowValues = columns.map(col => row[col]);
                    const placeholders = rowValues.map(() => `$${paramIndex++}`).join(', ');
                    valuesClauses.push(`(${placeholders})`);
                    allValues.push(...rowValues);
                }

                const query = `
          INSERT INTO ${this.tableName} (${columns.join(', ')})
          VALUES ${valuesClauses.join(', ')}
        `;

                const result = await client.query(query, allValues);
                insertedCount += result.rowCount;
            }

            logger.debug(`Bulk inserted ${insertedCount} metric data points`);
            return insertedCount;
        });
    }

    /**
     * Query metrics with filtering and aggregation
     */
    async query(options: MetricQueryOptions = {}): Promise<PaginatedResult<MetricData | MetricAggregation>> {
        const {
            limit = 1000,
            offset = 0,
            orderBy = 'time',
            orderDirection = 'DESC',
            startTime,
            endTime,
            environment,
            endpoint,
            method,
            aggregation = 'raw',
            filters = {}
        } = options;

        // Build WHERE conditions
        const whereConditions: string[] = [];
        const whereValues: any[] = [];
        let paramIndex = 1;

        // Time range filtering
        if (startTime) {
            whereConditions.push(`time >= $${paramIndex}`);
            whereValues.push(startTime);
            paramIndex++;
        }

        if (endTime) {
            whereConditions.push(`time <= $${paramIndex}`);
            whereValues.push(endTime);
            paramIndex++;
        }

        // Environment filtering
        if (environment) {
            whereConditions.push(`environment = $${paramIndex}`);
            whereValues.push(environment);
            paramIndex++;
        }

        // Endpoint filtering
        if (endpoint) {
            whereConditions.push(`endpoint = $${paramIndex}`);
            whereValues.push(endpoint);
            paramIndex++;
        }

        // Method filtering
        if (method) {
            whereConditions.push(`method = $${paramIndex}`);
            whereValues.push(method);
            paramIndex++;
        }

        // Additional filters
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

        let query: string;
        let countQuery: string;

        if (aggregation === 'raw') {
            // Raw data query
            query = `
        SELECT * FROM ${this.tableName}
        ${whereClause}
        ORDER BY ${orderBy} ${orderDirection}
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

            countQuery = `
        SELECT COUNT(*) as total FROM ${this.tableName}
        ${whereClause}
      `;
        } else {
            // Aggregated data query
            const timeInterval = aggregation === 'hourly' ? '1 hour' : '1 day';

            query = `
        SELECT 
          time_bucket('${timeInterval}', time) as time,
          project_id,
          environment,
          endpoint,
          method,
          AVG(latency_ms) as avg_latency_ms,
          MAX(latency_ms) as max_latency_ms,
          MIN(latency_ms) as min_latency_ms,
          AVG(throughput_rps) as avg_throughput_rps,
          AVG(error_rate) as avg_error_rate,
          AVG(cpu_usage) as avg_cpu_usage,
          AVG(memory_usage_mb) as avg_memory_usage_mb,
          COUNT(*) as sample_count
        FROM ${this.tableName}
        ${whereClause}
        GROUP BY time, project_id, environment, endpoint, method
        ORDER BY time ${orderDirection}
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

            countQuery = `
        SELECT COUNT(DISTINCT time_bucket('${timeInterval}', time)) as total
        FROM ${this.tableName}
        ${whereClause}
      `;
        }

        try {
            const [countResult, dataResult] = await Promise.all([
                db.queryTimescale(countQuery, whereValues),
                db.queryTimescale(query, [...whereValues, limit, offset])
            ]);

            const total = parseInt(countResult.rows[0].total);
            const data = dataResult.rows.map(row =>
                aggregation === 'raw' ? this.fromRow(row) : this.fromAggregationRow(row)
            );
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
            logger.error('Failed to query metrics:', error);
            throw error;
        }
    }

    /**
     * Convert aggregation row to MetricAggregation
     */
    private fromAggregationRow(row: any): MetricAggregation {
        return {
            time: new Date(row.time),
            projectId: row.project_id,
            environment: row.environment,
            endpoint: row.endpoint,
            method: row.method,
            avgLatencyMs: parseFloat(row.avg_latency_ms) || 0,
            maxLatencyMs: parseFloat(row.max_latency_ms) || 0,
            minLatencyMs: parseFloat(row.min_latency_ms) || 0,
            avgThroughputRps: parseFloat(row.avg_throughput_rps) || 0,
            avgErrorRate: parseFloat(row.avg_error_rate) || 0,
            avgCpuUsage: parseFloat(row.avg_cpu_usage) || 0,
            avgMemoryUsageMb: parseFloat(row.avg_memory_usage_mb) || 0,
            sampleCount: parseInt(row.sample_count),
        };
    }

    /**
     * Get latest metrics for a project
     */
    async getLatest(projectId: UUID, limit: number = 100): Promise<MetricData[]> {
        const result = await this.query({
            filters: { project_id: projectId },
            limit,
            orderBy: 'time',
            orderDirection: 'DESC'
        });

        return result.data as MetricData[];
    }

    /**
     * Get metrics summary for a project
     */
    async getSummary(
        projectId: UUID,
        startTime?: Date,
        endTime?: Date
    ): Promise<{
        totalRequests: number;
        avgLatency: number;
        maxLatency: number;
        avgThroughput: number;
        avgErrorRate: number;
        uniqueEndpoints: number;
    }> {
        const whereConditions = ['project_id = $1'];
        const whereValues = [projectId];
        let paramIndex = 2;

        if (startTime) {
            whereConditions.push(`time >= $${paramIndex}`);
            whereValues.push(startTime);
            paramIndex++;
        }

        if (endTime) {
            whereConditions.push(`time <= $${paramIndex}`);
            whereValues.push(endTime);
            paramIndex++;
        }

        const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

        const query = `
      SELECT 
        COUNT(*) as total_requests,
        AVG(latency_ms) as avg_latency,
        MAX(latency_ms) as max_latency,
        AVG(throughput_rps) as avg_throughput,
        AVG(error_rate) as avg_error_rate,
        COUNT(DISTINCT endpoint) as unique_endpoints
      FROM ${this.tableName}
      ${whereClause}
    `;

        try {
            const result = await db.queryTimescale(query, whereValues);
            const row = result.rows[0];

            return {
                totalRequests: parseInt(row.total_requests),
                avgLatency: parseFloat(row.avg_latency) || 0,
                maxLatency: parseFloat(row.max_latency) || 0,
                avgThroughput: parseFloat(row.avg_throughput) || 0,
                avgErrorRate: parseFloat(row.avg_error_rate) || 0,
                uniqueEndpoints: parseInt(row.unique_endpoints),
            };
        } catch (error) {
            logger.error('Failed to get metrics summary:', error);
            throw error;
        }
    }

    /**
     * Delete old metrics (data retention)
     */
    async deleteOldMetrics(daysOld: number = 90): Promise<number> {
        const query = `
      DELETE FROM ${this.tableName} 
      WHERE time < NOW() - INTERVAL '${daysOld} days'
    `;

        try {
            const result = await db.queryTimescale(query);
            logger.info(`Deleted ${result.rowCount} old metric records`);
            return result.rowCount;
        } catch (error) {
            logger.error('Failed to delete old metrics:', error);
            throw error;
        }
    }

    /**
     * Get top endpoints by request count
     */
    async getTopEndpoints(
        projectId: UUID,
        limit: number = 10,
        startTime?: Date,
        endTime?: Date
    ): Promise<Array<{
        endpoint: string;
        method: string;
        requestCount: number;
        avgLatency: number;
        avgErrorRate: number;
    }>> {
        const whereConditions = ['project_id = $1'];
        const whereValues = [projectId];
        let paramIndex = 2;

        if (startTime) {
            whereConditions.push(`time >= $${paramIndex}`);
            whereValues.push(startTime);
            paramIndex++;
        }

        if (endTime) {
            whereConditions.push(`time <= $${paramIndex}`);
            whereValues.push(endTime);
            paramIndex++;
        }

        const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

        const query = `
      SELECT 
        endpoint,
        method,
        COUNT(*) as request_count,
        AVG(latency_ms) as avg_latency,
        AVG(error_rate) as avg_error_rate
      FROM ${this.tableName}
      ${whereClause}
      GROUP BY endpoint, method
      ORDER BY request_count DESC
      LIMIT $${paramIndex}
    `;

        try {
            const result = await db.queryTimescale(query, [...whereValues, limit]);

            return result.rows.map((row: any) => ({
                endpoint: row.endpoint,
                method: row.method,
                requestCount: parseInt(row.request_count),
                avgLatency: parseFloat(row.avg_latency) || 0,
                avgErrorRate: parseFloat(row.avg_error_rate) || 0,
            }));
        } catch (error) {
            logger.error('Failed to get top endpoints:', error);
            throw error;
        }
    }
}

export const metricDataModel = new MetricDataModel();