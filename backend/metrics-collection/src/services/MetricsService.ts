import { CreateMetricDataInput, MetricData, MetricBatch } from '../types/metrics';
import { validateMetricData, validateMetricBatch, sanitizeMetricData } from '../utils/validation';
import { TimescaleService, TimescaleConfig, MetricQueryOptions } from './TimescaleService';
import { redis } from '../utils/redis';
import { logger } from '../utils/logger';

export class MetricsService {
    private timescaleService: TimescaleService;

    constructor() {
        // Initialize TimescaleDB service with configuration from environment
        const timescaleConfig: TimescaleConfig = {
            host: process.env.TIMESCALE_HOST || 'localhost',
            port: parseInt(process.env.TIMESCALE_PORT || '5433'),
            database: process.env.TIMESCALE_DB || 'servitor_metrics_dev',
            user: process.env.TIMESCALE_USER || 'servitor',
            password: process.env.TIMESCALE_PASSWORD || 'servitor_dev_password',
            ssl: process.env.TIMESCALE_SSL === 'true',
            maxConnections: parseInt(process.env.TIMESCALE_MAX_CONNECTIONS || '15'),
            idleTimeoutMillis: parseInt(process.env.TIMESCALE_IDLE_TIMEOUT || '30000'),
            connectionTimeoutMillis: parseInt(process.env.TIMESCALE_CONNECTION_TIMEOUT || '2000'),
        };

        this.timescaleService = new TimescaleService(timescaleConfig);
    }

    /**
     * Initialize the metrics service
     */
    async initialize(): Promise<void> {
        await this.timescaleService.initialize();
        logger.info('MetricsService initialized successfully');
    }

    /**
     * Ingest a single metric data point
     */
    async ingestMetric(data: unknown, userId?: string): Promise<{
        success: true;
        data: MetricData;
    } | {
        success: false;
        errors: string[];
    }> {
        try {
            // Validate the metric data
            const validation = validateMetricData(data);
            if (!validation.success) {
                return {
                    success: false,
                    errors: validation.errors.map(err => `${err.field}: ${err.message}`),
                };
            }

            // Sanitize the data
            const sanitizedData = sanitizeMetricData(validation.data);

            // Store in TimescaleDB
            const storedMetric = await this.timescaleService.insertMetric(sanitizedData);

            // Publish real-time update
            await redis.publishMetricUpdate(
                sanitizedData.projectId,
                sanitizedData.environment,
                storedMetric
            );

            // Update cache
            await this.updateLatestMetricsCache(sanitizedData.projectId, sanitizedData.environment);

            logger.debug('Metric ingested successfully', {
                projectId: sanitizedData.projectId,
                endpoint: sanitizedData.endpoint,
                method: sanitizedData.method,
            });

            return {
                success: true,
                data: storedMetric,
            };
        } catch (error) {
            logger.error('Failed to ingest metric:', error);
            return {
                success: false,
                errors: ['Internal server error while processing metric'],
            };
        }
    }

    /**
     * Ingest a batch of metrics
     */
    async ingestMetricBatch(data: unknown, userId?: string): Promise<{
        success: true;
        processed: number;
        failed: number;
    } | {
        success: false;
        errors: string[];
    }> {
        try {
            // Validate the batch
            const validation = validateMetricBatch(data);
            if (!validation.success) {
                return {
                    success: false,
                    errors: validation.errors.map(err => `${err.field}: ${err.message}`),
                };
            }

            const { metrics } = validation.data;

            // Sanitize all metrics
            const sanitizedMetrics = metrics.map(metric => sanitizeMetricData(metric));

            // Group metrics by project and environment for efficient processing
            const groupedMetrics = this.groupMetricsByProject(sanitizedMetrics);

            let totalProcessed = 0;
            let totalFailed = 0;

            // Process each group
            for (const [projectKey, projectMetrics] of Object.entries(groupedMetrics)) {
                try {
                    const processed = await this.timescaleService.bulkInsertMetrics(projectMetrics);
                    totalProcessed += processed;

                    // Publish real-time updates for each environment
                    const environments = new Set(projectMetrics.map(m => m.environment));
                    for (const environment of environments) {
                        const envMetrics = projectMetrics.filter(m => m.environment === environment);
                        if (envMetrics.length > 0) {
                            await redis.publishMetricUpdate(
                                envMetrics[0].projectId,
                                environment,
                                { batch: envMetrics.length, latest: envMetrics[envMetrics.length - 1] }
                            );

                            // Update cache
                            await this.updateLatestMetricsCache(envMetrics[0].projectId, environment);
                        }
                    }
                } catch (error) {
                    logger.error(`Failed to process metrics for project ${projectKey}:`, error);
                    totalFailed += projectMetrics.length;
                }
            }

            logger.info('Batch metrics processed', {
                totalMetrics: metrics.length,
                processed: totalProcessed,
                failed: totalFailed,
            });

            return {
                success: true,
                processed: totalProcessed,
                failed: totalFailed,
            };
        } catch (error) {
            logger.error('Failed to process metric batch:', error);
            return {
                success: false,
                errors: ['Internal server error while processing batch'],
            };
        }
    }

    /**
     * Get latest metrics for a project
     */
    async getLatestMetrics(projectId: string, environment?: string, limit: number = 100): Promise<MetricData[]> {
        try {
            // Try to get from cache first
            if (environment) {
                const cached = await redis.getCachedMetrics(projectId, environment);
                if (cached && cached.length > 0) {
                    return cached.slice(0, limit);
                }
            }

            // Fallback to database
            const options: MetricQueryOptions = {
                environment,
                limit,
                aggregation: 'raw',
            };

            const result = await this.timescaleService.queryMetrics(projectId, options);
            return result.data as MetricData[];
        } catch (error) {
            logger.error('Failed to get latest metrics:', error);
            return [];
        }
    }

    /**
     * Get metrics summary for a project
     */
    async getMetricsSummary(
        projectId: string,
        startTime?: Date,
        endTime?: Date
    ): Promise<any> {
        try {
            return await this.timescaleService.getMetricsSummary(projectId, startTime, endTime);
        } catch (error) {
            logger.error('Failed to get metrics summary:', error);
            throw error;
        }
    }

    /**
     * Query metrics with advanced filtering and aggregation
     */
    async queryMetrics(
        projectId: string,
        options: MetricQueryOptions = {}
    ): Promise<{ data: any[]; total: number }> {
        try {
            return await this.timescaleService.queryMetrics(projectId, options);
        } catch (error) {
            logger.error('Failed to query metrics:', error);
            throw error;
        }
    }

    /**
     * Group metrics by project and environment for efficient batch processing
     */
    private groupMetricsByProject(metrics: CreateMetricDataInput[]): Record<string, CreateMetricDataInput[]> {
        return metrics.reduce((groups, metric) => {
            const key = `${metric.projectId}:${metric.environment}`;
            if (!groups[key]) {
                groups[key] = [];
            }
            groups[key].push(metric);
            return groups;
        }, {} as Record<string, CreateMetricDataInput[]>);
    }

    /**
     * Update the latest metrics cache for a project/environment
     */
    private async updateLatestMetricsCache(projectId: string, environment: string): Promise<void> {
        try {
            const latestMetrics = await this.getLatestMetrics(projectId, environment, 50);
            await redis.cacheLatestMetrics(projectId, environment, latestMetrics);
        } catch (error) {
            logger.error('Failed to update metrics cache:', error);
        }
    }

    /**
     * Validate project access (placeholder)
     */
    async validateProjectAccess(projectId: string, userId?: string): Promise<boolean> {
        // TODO: Implement actual project access validation
        // This should check if the user has permission to submit metrics for this project
        return true;
    }

    /**
     * Get service status including TimescaleDB connection
     */
    getServiceStatus() {
        return {
            timescale: this.timescaleService.getPoolStatus(),
        };
    }

    /**
     * Close all connections
     */
    async close(): Promise<void> {
        await this.timescaleService.close();
    }
}