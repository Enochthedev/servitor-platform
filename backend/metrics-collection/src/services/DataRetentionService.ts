import { TimescaleService } from './TimescaleService';
import { logger } from '../utils/logger';

export interface RetentionPolicy {
    name: string;
    table: string;
    interval: string;
    condition?: string;
}

export interface AggregationJob {
    name: string;
    sourceTable: string;
    targetTable: string;
    interval: string;
    aggregationFunction: string;
    schedule: string;
}

export class DataRetentionService {
    private timescaleService: TimescaleService;
    private retentionPolicies: RetentionPolicy[];
    private aggregationJobs: AggregationJob[];

    constructor(timescaleService: TimescaleService) {
        this.timescaleService = timescaleService;

        // Default retention policies
        this.retentionPolicies = [
            {
                name: 'metrics_raw_retention',
                table: 'metrics',
                interval: process.env.METRICS_RETENTION_DAYS ? `${process.env.METRICS_RETENTION_DAYS} days` : '90 days',
            },
        ];

        // Default aggregation jobs
        this.aggregationJobs = [
            {
                name: 'metrics_hourly_aggregation',
                sourceTable: 'metrics',
                targetTable: 'metrics_hourly_agg',
                interval: '1 hour',
                aggregationFunction: 'avg',
                schedule: '0 * * * *', // Every hour
            },
            {
                name: 'metrics_daily_aggregation',
                sourceTable: 'metrics',
                targetTable: 'metrics_daily_agg',
                interval: '1 day',
                aggregationFunction: 'avg',
                schedule: '0 0 * * *', // Daily at midnight
            },
        ];
    }

    /**
     * Initialize data retention and aggregation policies
     */
    async initialize(): Promise<void> {
        try {
            await this.createAggregationTables();
            await this.setupRetentionPolicies();
            await this.setupContinuousAggregates();

            logger.info('Data retention service initialized successfully');
        } catch (error) {
            logger.error('Failed to initialize data retention service:', error);
            throw error;
        }
    }

    /**
     * Create aggregation tables for storing pre-computed metrics
     */
    private async createAggregationTables(): Promise<void> {
        const pool = (this.timescaleService as any).pool;
        if (!pool) {
            throw new Error('TimescaleDB service not initialized');
        }

        try {
            // Create hourly aggregation table
            await pool.query(`
        CREATE TABLE IF NOT EXISTS metrics_hourly_agg (
          time TIMESTAMPTZ NOT NULL,
          project_id UUID NOT NULL,
          environment VARCHAR(50) NOT NULL,
          endpoint VARCHAR(500) NOT NULL,
          method VARCHAR(10) NOT NULL,
          avg_latency_ms DOUBLE PRECISION,
          max_latency_ms DOUBLE PRECISION,
          min_latency_ms DOUBLE PRECISION,
          avg_throughput_rps DOUBLE PRECISION,
          avg_error_rate DOUBLE PRECISION,
          avg_cpu_usage DOUBLE PRECISION,
          avg_memory_usage_mb DOUBLE PRECISION,
          total_requests BIGINT,
          successful_requests BIGINT,
          failed_requests BIGINT
        );
      `);

            // Create daily aggregation table
            await pool.query(`
        CREATE TABLE IF NOT EXISTS metrics_daily_agg (
          time TIMESTAMPTZ NOT NULL,
          project_id UUID NOT NULL,
          environment VARCHAR(50) NOT NULL,
          endpoint VARCHAR(500) NOT NULL,
          method VARCHAR(10) NOT NULL,
          avg_latency_ms DOUBLE PRECISION,
          max_latency_ms DOUBLE PRECISION,
          min_latency_ms DOUBLE PRECISION,
          avg_throughput_rps DOUBLE PRECISION,
          avg_error_rate DOUBLE PRECISION,
          avg_cpu_usage DOUBLE PRECISION,
          avg_memory_usage_mb DOUBLE PRECISION,
          total_requests BIGINT,
          successful_requests BIGINT,
          failed_requests BIGINT
        );
      `);

            // Create indexes for aggregation tables
            await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_metrics_hourly_agg_project_time 
        ON metrics_hourly_agg (project_id, time DESC);
      `);

            await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_metrics_daily_agg_project_time 
        ON metrics_daily_agg (project_id, time DESC);
      `);

            logger.info('Aggregation tables created successfully');
        } catch (error) {
            logger.error('Failed to create aggregation tables:', error);
            throw error;
        }
    }

    /**
     * Setup retention policies for automatic data cleanup
     */
    private async setupRetentionPolicies(): Promise<void> {
        const pool = (this.timescaleService as any).pool;
        if (!pool) {
            return;
        }

        try {
            // Check if TimescaleDB extension is available
            const result = await pool.query(
                "SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname = 'timescaledb')"
            );

            if (!result.rows[0].exists) {
                logger.warn('TimescaleDB extension not available, skipping retention policies');
                return;
            }

            for (const policy of this.retentionPolicies) {
                try {
                    await pool.query(`
            SELECT add_retention_policy('${policy.table}', INTERVAL '${policy.interval}', if_not_exists => TRUE);
          `);

                    logger.info(`Retention policy applied to ${policy.table}: ${policy.interval}`);
                } catch (error) {
                    logger.warn(`Failed to apply retention policy to ${policy.table}:`, error);
                }
            }
        } catch (error) {
            logger.error('Failed to setup retention policies:', error);
        }
    }

    /**
     * Setup continuous aggregates for real-time data aggregation
     */
    private async setupContinuousAggregates(): Promise<void> {
        const pool = (this.timescaleService as any).pool;
        if (!pool) {
            return;
        }

        try {
            // Check if TimescaleDB extension is available
            const result = await pool.query(
                "SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname = 'timescaledb')"
            );

            if (!result.rows[0].exists) {
                logger.warn('TimescaleDB extension not available, skipping continuous aggregates');
                return;
            }

            // Create hourly continuous aggregate
            await pool.query(`
        CREATE MATERIALIZED VIEW IF NOT EXISTS metrics_hourly_cagg
        WITH (timescaledb.continuous) AS
        SELECT 
          time_bucket('1 hour', time) AS time,
          project_id,
          environment,
          endpoint,
          method,
          AVG(latency_ms) AS avg_latency_ms,
          MAX(latency_ms) AS max_latency_ms,
          MIN(latency_ms) AS min_latency_ms,
          AVG(throughput_rps) AS avg_throughput_rps,
          AVG(error_rate) AS avg_error_rate,
          AVG(cpu_usage) AS avg_cpu_usage,
          AVG(memory_usage_mb) AS avg_memory_usage_mb,
          COUNT(*) AS total_requests,
          COUNT(*) FILTER (WHERE status_code < 400) AS successful_requests,
          COUNT(*) FILTER (WHERE status_code >= 400) AS failed_requests
        FROM metrics
        GROUP BY time, project_id, environment, endpoint, method
        WITH NO DATA;
      `);

            // Create daily continuous aggregate
            await pool.query(`
        CREATE MATERIALIZED VIEW IF NOT EXISTS metrics_daily_cagg
        WITH (timescaledb.continuous) AS
        SELECT 
          time_bucket('1 day', time) AS time,
          project_id,
          environment,
          endpoint,
          method,
          AVG(latency_ms) AS avg_latency_ms,
          MAX(latency_ms) AS max_latency_ms,
          MIN(latency_ms) AS min_latency_ms,
          AVG(throughput_rps) AS avg_throughput_rps,
          AVG(error_rate) AS avg_error_rate,
          AVG(cpu_usage) AS avg_cpu_usage,
          AVG(memory_usage_mb) AS avg_memory_usage_mb,
          COUNT(*) AS total_requests,
          COUNT(*) FILTER (WHERE status_code < 400) AS successful_requests,
          COUNT(*) FILTER (WHERE status_code >= 400) AS failed_requests
        FROM metrics
        GROUP BY time, project_id, environment, endpoint, method
        WITH NO DATA;
      `);

            // Add refresh policies for continuous aggregates
            await pool.query(`
        SELECT add_continuous_aggregate_policy('metrics_hourly_cagg',
          start_offset => INTERVAL '3 hours',
          end_offset => INTERVAL '1 hour',
          schedule_interval => INTERVAL '1 hour',
          if_not_exists => TRUE);
      `);

            await pool.query(`
        SELECT add_continuous_aggregate_policy('metrics_daily_cagg',
          start_offset => INTERVAL '3 days',
          end_offset => INTERVAL '1 day',
          schedule_interval => INTERVAL '1 day',
          if_not_exists => TRUE);
      `);

            logger.info('Continuous aggregates setup completed');
        } catch (error) {
            logger.error('Failed to setup continuous aggregates:', error);
        }
    }

    /**
     * Manually run data cleanup for old metrics
     */
    async runDataCleanup(): Promise<{ deleted: number; errors: string[] }> {
        const pool = (this.timescaleService as any).pool;
        if (!pool) {
            throw new Error('TimescaleDB service not initialized');
        }

        const errors: string[] = [];
        let totalDeleted = 0;

        for (const policy of this.retentionPolicies) {
            try {
                const query = `
          DELETE FROM ${policy.table} 
          WHERE time < NOW() - INTERVAL '${policy.interval}'
          ${policy.condition ? `AND ${policy.condition}` : ''}
        `;

                const result = await pool.query(query);
                const deleted = result.rowCount;
                totalDeleted += deleted;

                logger.info(`Cleaned up ${deleted} records from ${policy.table}`);
            } catch (error) {
                const errorMsg = `Failed to cleanup ${policy.table}: ${error}`;
                errors.push(errorMsg);
                logger.error(errorMsg);
            }
        }

        return { deleted: totalDeleted, errors };
    }

    /**
     * Get data retention statistics
     */
    async getRetentionStats(): Promise<{
        tables: Array<{
            name: string;
            totalRows: number;
            oldestRecord: Date | null;
            newestRecord: Date | null;
            sizeBytes: number;
        }>;
    }> {
        const pool = (this.timescaleService as any).pool;
        if (!pool) {
            throw new Error('TimescaleDB service not initialized');
        }

        const tables = ['metrics', 'metrics_hourly_agg', 'metrics_daily_agg'];
        const stats = [];

        for (const table of tables) {
            try {
                // Get row count and time range
                const statsQuery = `
          SELECT 
            COUNT(*) as total_rows,
            MIN(time) as oldest_record,
            MAX(time) as newest_record
          FROM ${table}
        `;

                const statsResult = await pool.query(statsQuery);
                const row = statsResult.rows[0];

                // Get table size
                const sizeQuery = `
          SELECT pg_total_relation_size('${table}') as size_bytes
        `;

                const sizeResult = await pool.query(sizeQuery);
                const sizeBytes = parseInt(sizeResult.rows[0].size_bytes);

                stats.push({
                    name: table,
                    totalRows: parseInt(row.total_rows),
                    oldestRecord: row.oldest_record ? new Date(row.oldest_record) : null,
                    newestRecord: row.newest_record ? new Date(row.newest_record) : null,
                    sizeBytes,
                });
            } catch (error) {
                logger.error(`Failed to get stats for table ${table}:`, error);
                stats.push({
                    name: table,
                    totalRows: 0,
                    oldestRecord: null,
                    newestRecord: null,
                    sizeBytes: 0,
                });
            }
        }

        return { tables: stats };
    }

    /**
     * Refresh continuous aggregates manually
     */
    async refreshContinuousAggregates(): Promise<void> {
        const pool = (this.timescaleService as any).pool;
        if (!pool) {
            throw new Error('TimescaleDB service not initialized');
        }

        try {
            // Check if TimescaleDB extension is available
            const result = await pool.query(
                "SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname = 'timescaledb')"
            );

            if (!result.rows[0].exists) {
                logger.warn('TimescaleDB extension not available, skipping aggregate refresh');
                return;
            }

            // Refresh hourly aggregates
            await pool.query(`
        CALL refresh_continuous_aggregate('metrics_hourly_cagg', NULL, NULL);
      `);

            // Refresh daily aggregates
            await pool.query(`
        CALL refresh_continuous_aggregate('metrics_daily_cagg', NULL, NULL);
      `);

            logger.info('Continuous aggregates refreshed successfully');
        } catch (error) {
            logger.error('Failed to refresh continuous aggregates:', error);
            throw error;
        }
    }
}