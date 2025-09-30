import { Pool, PoolClient } from 'pg';
import { CreateMetricDataInput, MetricData } from '../types/metrics';
import { logger } from '../utils/logger';

export interface TimescaleConfig {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
    ssl?: boolean;
    maxConnections?: number;
    idleTimeoutMillis?: number;
    connectionTimeoutMillis?: number;
}

export interface MetricQueryOptions {
    startTime?: Date;
    endTime?: Date;
    environment?: string;
    endpoint?: string;
    method?: string;
    aggregation?: 'raw' | 'hourly' | 'daily';
    limit?: number;
    offset?: number;
}

export interface MetricAggregation {
    time: Date;
    projectId: string;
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

export interface RetentionPolicy {
    name: string;
    interval: string;
    condition?: string;
}

export class TimescaleService {
    private pool: Pool | null = null;
    private config: TimescaleConfig;
    private isTimescaleEnabled = false;

    constructor(config: TimescaleConfig) {
        this.config = config;
    }

    /**
     * Initialize TimescaleDB connection and setup
     */
    async initialize(): Promise<void> {
        try {
            // Create connection pool
            this.pool = new Pool({
                host: this.config.host,
                port: this.config.port,
                database: this.config.database,
                user: this.config.user,
                password: this.config.password,
                max: this.config.maxConnections || 15,
                idleTimeoutMillis: this.config.idleTimeoutMillis || 30000,
                connectionTimeoutMillis: this.config.connectionTimeoutMillis || 2000,
                ssl: this.config.ssl ? { rejectUnauthorized: false } : false,
            });

            // Handle pool errors
            this.pool.on('error', (err) => {
                logger.error('TimescaleDB pool error:', err);
            });

            // Test connection and check TimescaleDB extension
            const client = await this.pool.connect();
            try {
                await client.query('SELECT NOW()');

                // Check if TimescaleDB extension is available
                const result = await client.query(
                    "SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname = 'timescaledb')"
                );

                this.isTimescaleEnabled = result.rows[0].exists;

                if (this.isTimescaleEnabled) {
                    logger.info('TimescaleDB extension detected and enabled');
                    await this.setupHypertables(client);
                    await this.setupRetentionPolicies(client);
                    await this.setupCompressionPolicies(client);
                } else {
                    logger.warn('TimescaleDB extension not found, using regular PostgreSQL');
                }

            } finally {
                client.release();
            }

            logger.info('TimescaleDB service initialized successfully');
        } catch (error) {
            logger.error('Failed to initialize TimescaleDB service:', error);
            throw error;
        }
    }

    /**
     * Insert a single metric data point
     */
    async insertMetric(data: CreateMetricDataInput): Promise<MetricData> {
        if (!this.pool) {
            throw new Error('TimescaleDB service not initialized');
        }

        const query = `
      INSERT INTO metrics (
        time, project_id, environment, endpoint, method,
        status_code, latency_ms, throughput_rps, error_rate,
        cpu_usage, memory_usage_mb, response_size_kb,
        user_agent, ip_address, trace_id
      ) VALUES (
        NOW(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
      ) RETURNING *
    `;

        const values = [
            data.projectId,
            data.environment,
            data.endpoint,
            data.method,
            data.statusCode,
            data.latencyMs,
            data.throughputRps,
            data.errorRate,
            data.cpuUsage,
            data.memoryUsageMb,
            data.responseSizeKb,
            data.userAgent,
            data.ipAddress,
            data.traceId,
        ];

        try {
            const result = await this.pool.query(query, values);
            const row = result.rows[0];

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
        } catch (error) {
            logger.error('Failed to insert metric:', error);
            throw error;
        }
    }

    /**
     * Bulk insert metrics for better performance
     */
    async bulkInsertMetrics(records: CreateMetricDataInput[]): Promise<number> {
        if (!this.pool) {
            throw new Error('TimescaleDB service not initialized');
        }

        if (records.length === 0) {
            return 0;
        }

        const client = await this.pool.connect();

        try {
            await client.query('BEGIN');

            let insertedCount = 0;
            const batchSize = 1000;

            for (let i = 0; i < records.length; i += batchSize) {
                const batch = records.slice(i, i + batchSize);

                // Build parameterized query for batch insert
                const valuesClauses: string[] = [];
                const allValues: any[] = [];
                let paramIndex = 1;

                for (const record of batch) {
                    const recordValues = [
                        record.projectId,
                        record.environment,
                        record.endpoint,
                        record.method,
                        record.statusCode,
                        record.latencyMs,
                        record.throughputRps,
                        record.errorRate,
                        record.cpuUsage,
                        record.memoryUsageMb,
                        record.responseSizeKb,
                        record.userAgent,
                        record.ipAddress,
                        record.traceId,
                    ];

                    const placeholders = recordValues.map(() => `$${paramIndex++}`).join(', ');
                    valuesClauses.push(`(NOW(), ${placeholders})`);
                    allValues.push(...recordValues);
                }

                const query = `
          INSERT INTO metrics (
            time, project_id, environment, endpoint, method,
            status_code, latency_ms, throughput_rps, error_rate,
            cpu_usage, memory_usage_mb, response_size_kb,
            user_agent, ip_address, trace_id
          ) VALUES ${valuesClauses.join(', ')}
        `;

                const result = await client.query(query, allValues);
                insertedCount += result.rowCount;
            }

            await client.query('COMMIT');

            logger.debug(`Bulk inserted ${insertedCount} metrics`);
            return insertedCount;

        } catch (error) {
            await client.query('ROLLBACK');
            logger.error('Failed to bulk insert metrics:', error);
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Query metrics with filtering and aggregation
     */
    async queryMetrics(
        projectId: string,
        options: MetricQueryOptions = {}
    ): Promise<{ data: (MetricData | MetricAggregation)[]; total: number }> {
        if (!this.pool) {
            throw new Error('TimescaleDB service not initialized');
        }

        const {
            startTime,
            endTime,
            environment,
            endpoint,
            method,
            aggregation = 'raw',
            limit = 1000,
            offset = 0,
        } = options;

        // Build WHERE conditions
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

        if (environment) {
            whereConditions.push(`environment = $${paramIndex}`);
            whereValues.push(environment);
            paramIndex++;
        }

        if (endpoint) {
            whereConditions.push(`endpoint = $${paramIndex}`);
            whereValues.push(endpoint);
            paramIndex++;
        }

        if (method) {
            whereConditions.push(`method = $${paramIndex}`);
            whereValues.push(method);
            paramIndex++;
        }

        const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

        let query: string;
        let countQuery: string;

        if (aggregation === 'raw') {
            query = `
        SELECT * FROM metrics
        ${whereClause}
        ORDER BY time DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

            countQuery = `
        SELECT COUNT(*) as total FROM metrics
        ${whereClause}
      `;
        } else {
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
        FROM metrics
        ${whereClause}
        GROUP BY time, project_id, environment, endpoint, method
        ORDER BY time DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

            countQuery = `
        SELECT COUNT(DISTINCT time_bucket('${timeInterval}', time)) as total
        FROM metrics
        ${whereClause}
      `;
        }

        try {
            const [countResult, dataResult] = await Promise.all([
                this.pool.query(countQuery, whereValues),
                this.pool.query(query, [...whereValues, limit, offset]),
            ]);

            const total = parseInt(countResult.rows[0].total);
            const data = dataResult.rows.map(row =>
                aggregation === 'raw' ? this.mapRowToMetric(row) : this.mapRowToAggregation(row)
            );

            return { data, total };
        } catch (error) {
            logger.error('Failed to query metrics:', error);
            throw error;
        }
    }

    /**
     * Get metrics summary for a project
     */
    async getMetricsSummary(
        projectId: string,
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
        if (!this.pool) {
            throw new Error('TimescaleDB service not initialized');
        }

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
      FROM metrics
      ${whereClause}
    `;

        try {
            const result = await this.pool.query(query, whereValues);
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
     * Setup hypertables for TimescaleDB optimization
     */
    private async setupHypertables(client: PoolClient): Promise<void> {
        if (!this.isTimescaleEnabled) {
            return;
        }

        try {
            // Create hypertable if it doesn't exist
            await client.query(`
        SELECT create_hypertable('metrics', 'time', if_not_exists => TRUE);
      `);

            logger.info('Hypertable setup completed');
        } catch (error) {
            logger.error('Failed to setup hypertables:', error);
            // Don't throw - continue without hypertable optimization
        }
    }

    /**
     * Setup data retention policies
     */
    private async setupRetentionPolicies(client: PoolClient): Promise<void> {
        if (!this.isTimescaleEnabled) {
            return;
        }

        try {
            const retentionDays = parseInt(process.env.METRICS_RETENTION_DAYS || '90');

            // Add retention policy to automatically drop old data
            await client.query(`
        SELECT add_retention_policy('metrics', INTERVAL '${retentionDays} days', if_not_exists => TRUE);
      `);

            logger.info(`Retention policy set to ${retentionDays} days`);
        } catch (error) {
            logger.error('Failed to setup retention policies:', error);
            // Don't throw - continue without retention policy
        }
    }

    /**
     * Setup compression policies for better storage efficiency
     */
    private async setupCompressionPolicies(client: PoolClient): Promise<void> {
        if (!this.isTimescaleEnabled) {
            return;
        }

        try {
            // Enable compression on chunks older than 7 days
            await client.query(`
        ALTER TABLE metrics SET (
          timescaledb.compress,
          timescaledb.compress_segmentby = 'project_id, environment, endpoint'
        );
      `);

            await client.query(`
        SELECT add_compression_policy('metrics', INTERVAL '7 days', if_not_exists => TRUE);
      `);

            logger.info('Compression policy setup completed');
        } catch (error) {
            logger.error('Failed to setup compression policies:', error);
            // Don't throw - continue without compression
        }
    }

    /**
     * Map database row to MetricData
     */
    private mapRowToMetric(row: any): MetricData {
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
     * Map database row to MetricAggregation
     */
    private mapRowToAggregation(row: any): MetricAggregation {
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
     * Close the connection pool
     */
    async close(): Promise<void> {
        if (this.pool) {
            await this.pool.end();
            this.pool = null;
            logger.info('TimescaleDB connection pool closed');
        }
    }

    /**
     * Get connection pool status
     */
    getPoolStatus() {
        if (!this.pool) {
            return null;
        }

        return {
            totalCount: this.pool.totalCount,
            idleCount: this.pool.idleCount,
            waitingCount: this.pool.waitingCount,
            isTimescaleEnabled: this.isTimescaleEnabled,
        };
    }
}