import { useState, useEffect, useCallback } from 'react';
import { MetricDataPoint } from '../components/metrics/MetricsChart';

export interface MetricsOptions {
    environment?: string;
    endpoint?: string;
    timeRange?: '5m' | '15m' | '1h' | '6h' | '24h';
    aggregation?: 'raw' | 'hourly' | 'daily';
    limit?: number;
}

export interface MetricsSummary {
    totalRequests: number;
    avgLatency: number;
    maxLatency: number;
    avgThroughput: number;
    avgErrorRate: number;
    uniqueEndpoints: number;
    latencyTrend?: 'up' | 'down' | 'stable';
    throughputTrend?: 'up' | 'down' | 'stable';
    errorRateTrend?: 'up' | 'down' | 'stable';
}

export interface UseMetricsReturn {
    data: MetricDataPoint[] | null;
    summary: MetricsSummary | null;
    loading: boolean;
    error: Error | null;
    refetch: () => Promise<void>;
}

const TIME_RANGE_MINUTES = {
    '5m': 5,
    '15m': 15,
    '1h': 60,
    '6h': 360,
    '24h': 1440,
};

export const useMetrics = (
    projectId: string,
    options: MetricsOptions = {}
): UseMetricsReturn => {
    const [data, setData] = useState<MetricDataPoint[] | null>(null);
    const [summary, setSummary] = useState<MetricsSummary | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<Error | null>(null);

    const {
        environment,
        endpoint,
        timeRange = '1h',
        aggregation = 'raw',
        limit = 1000,
    } = options;

    const fetchMetrics = useCallback(async () => {
        if (!projectId) return;

        setLoading(true);
        setError(null);

        try {
            // Calculate time range
            const endTime = new Date();
            const startTime = new Date(endTime.getTime() - TIME_RANGE_MINUTES[timeRange] * 60 * 1000);

            // Build query parameters
            const params = new URLSearchParams({
                limit: limit.toString(),
            });

            if (environment) params.append('environment', environment);
            if (endpoint) params.append('endpoint', endpoint);
            if (aggregation !== 'raw') params.append('aggregation', aggregation);

            // Fetch metrics data
            const metricsUrl = `/api/v1/projects/${projectId}/metrics/latest?${params.toString()}`;
            const metricsResponse = await fetch(metricsUrl, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('auth_token')}`,
                    'Content-Type': 'application/json',
                },
            });

            if (!metricsResponse.ok) {
                throw new Error(`Failed to fetch metrics: ${metricsResponse.statusText}`);
            }

            const metricsData = await metricsResponse.json();

            // Fetch summary data
            const summaryParams = new URLSearchParams();
            if (environment) summaryParams.append('environment', environment);
            summaryParams.append('startTime', startTime.toISOString());
            summaryParams.append('endTime', endTime.toISOString());

            const summaryUrl = `/api/v1/projects/${projectId}/metrics/summary?${summaryParams.toString()}`;
            const summaryResponse = await fetch(summaryUrl, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('auth_token')}`,
                    'Content-Type': 'application/json',
                },
            });

            if (!summaryResponse.ok) {
                throw new Error(`Failed to fetch summary: ${summaryResponse.statusText}`);
            }

            const summaryData = await summaryResponse.json();

            // Transform metrics data
            const transformedData: MetricDataPoint[] = metricsData.data.map((item: any) => ({
                time: item.time,
                latencyMs: item.latencyMs,
                throughputRps: item.throughputRps,
                errorRate: item.errorRate,
                cpuUsage: item.cpuUsage,
                memoryUsageMb: item.memoryUsageMb,
                responseSizeKb: item.responseSizeKb,
            }));

            // Calculate trends (simplified - in real implementation, compare with previous period)
            const calculateTrend = (current: number, previous: number): 'up' | 'down' | 'stable' => {
                const change = ((current - previous) / previous) * 100;
                if (Math.abs(change) < 5) return 'stable';
                return change > 0 ? 'up' : 'down';
            };

            // Mock previous values for trend calculation
            const mockPreviousLatency = summaryData.data.avgLatency * 0.95;
            const mockPreviousThroughput = summaryData.data.avgThroughput * 1.05;
            const mockPreviousErrorRate = summaryData.data.avgErrorRate * 0.8;

            const transformedSummary: MetricsSummary = {
                totalRequests: summaryData.data.totalRequests,
                avgLatency: summaryData.data.avgLatency,
                maxLatency: summaryData.data.maxLatency,
                avgThroughput: summaryData.data.avgThroughput,
                avgErrorRate: summaryData.data.avgErrorRate,
                uniqueEndpoints: summaryData.data.uniqueEndpoints,
                latencyTrend: calculateTrend(summaryData.data.avgLatency, mockPreviousLatency),
                throughputTrend: calculateTrend(summaryData.data.avgThroughput, mockPreviousThroughput),
                errorRateTrend: calculateTrend(summaryData.data.avgErrorRate, mockPreviousErrorRate),
            };

            setData(transformedData);
            setSummary(transformedSummary);
        } catch (err) {
            const error = err instanceof Error ? err : new Error('Unknown error occurred');
            setError(error);
            console.error('Failed to fetch metrics:', error);
        } finally {
            setLoading(false);
        }
    }, [projectId, environment, endpoint, timeRange, aggregation, limit]);

    // Fetch data on mount and when dependencies change
    useEffect(() => {
        fetchMetrics();
    }, [fetchMetrics]);

    return {
        data,
        summary,
        loading,
        error,
        refetch: fetchMetrics,
    };
};

// Hook for fetching available filter options
export const useMetricsFilterOptions = (projectId: string) => {
    const [environments, setEnvironments] = useState<string[]>([]);
    const [endpoints, setEndpoints] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<Error | null>(null);

    const fetchOptions = useCallback(async () => {
        if (!projectId) return;

        setLoading(true);
        setError(null);

        try {
            const response = await fetch(`/api/v1/projects/${projectId}/filter-options`, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('auth_token')}`,
                    'Content-Type': 'application/json',
                },
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch filter options: ${response.statusText}`);
            }

            const data = await response.json();
            setEnvironments(data.environments || []);
            setEndpoints(data.endpoints || []);
        } catch (err) {
            const error = err instanceof Error ? err : new Error('Unknown error occurred');
            setError(error);
            console.error('Failed to fetch filter options:', error);
        } finally {
            setLoading(false);
        }
    }, [projectId]);

    useEffect(() => {
        fetchOptions();
    }, [fetchOptions]);

    return {
        environments,
        endpoints,
        loading,
        error,
        refetch: fetchOptions,
    };
};