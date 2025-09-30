-- Migration: 002_timescale_metrics
-- Description: Create TimescaleDB hypertables for metrics collection
-- Created: 2025-01-08

-- Create metrics table for time-series data
CREATE TABLE IF NOT EXISTS metrics (
    time TIMESTAMPTZ NOT NULL,
    project_id UUID NOT NULL,
    environment VARCHAR(50) NOT NULL,
    endpoint VARCHAR(500) NOT NULL,
    method VARCHAR(10) NOT NULL,
    status_code INTEGER,
    latency_ms DOUBLE PRECISION,
    throughput_rps DOUBLE PRECISION,
    error_rate DOUBLE PRECISION,
    cpu_usage DOUBLE PRECISION,
    memory_usage_mb DOUBLE PRECISION,
    response_size_kb DOUBLE PRECISION,
    user_agent TEXT,
    ip_address INET,
    trace_id VARCHAR(32)
);

-- Create hypertable for time-series optimization (TimescaleDB specific)
-- This will only work if TimescaleDB extension is available
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'timescaledb') THEN
        PERFORM create_hypertable('metrics', 'time', if_not_exists => TRUE);
    END IF;
END $$;

-- Create indexes for metrics table
CREATE INDEX IF NOT EXISTS idx_metrics_project_id_time ON metrics (project_id, time DESC);
CREATE INDEX IF NOT EXISTS idx_metrics_endpoint_time ON metrics (endpoint, time DESC);
CREATE INDEX IF NOT EXISTS idx_metrics_status_code ON metrics (status_code);
CREATE INDEX IF NOT EXISTS idx_metrics_environment ON metrics (environment);

-- Create aggregated metrics view for better performance
CREATE OR REPLACE VIEW metrics_hourly AS
SELECT 
    time_bucket('1 hour', time) AS hour,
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
    COUNT(*) AS sample_count
FROM metrics
GROUP BY hour, project_id, environment, endpoint, method
ORDER BY hour DESC;

-- Create daily aggregated metrics view
CREATE OR REPLACE VIEW metrics_daily AS
SELECT 
    time_bucket('1 day', time) AS day,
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
    COUNT(*) AS sample_count
FROM metrics
GROUP BY day, project_id, environment, endpoint, method
ORDER BY day DESC;

-- Record migration
INSERT INTO schema_migrations (version) VALUES ('002_timescale_metrics') ON CONFLICT DO NOTHING;