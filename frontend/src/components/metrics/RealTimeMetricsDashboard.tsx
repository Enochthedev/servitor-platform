import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { MetricsChart, MetricDataPoint } from './MetricsChart';
import { MetricsSummaryCard } from './MetricsSummaryCard';
import { MetricsFilters } from './MetricsFilters';
import { AlertThresholdIndicator } from './AlertThresholdIndicator';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useMetrics } from '../../hooks/useMetrics';

export interface RealTimeMetricsDashboardProps {
  projectId: string;
  environment?: string;
  autoRefresh?: boolean;
  refreshInterval?: number;
  className?: string;
}

export interface MetricsFiltersState {
  timeRange: '5m' | '15m' | '1h' | '6h' | '24h';
  environment: string;
  endpoint: string;
  metrics: Array<'latency' | 'throughput' | 'errorRate' | 'cpuUsage' | 'memoryUsage' | 'responseSize'>;
  aggregation: 'raw' | 'hourly' | 'daily';
}

const DEFAULT_FILTERS: MetricsFiltersState = {
  timeRange: '1h',
  environment: '',
  endpoint: '',
  metrics: ['latency', 'throughput', 'errorRate'],
  aggregation: 'raw',
};

const TIME_RANGE_MINUTES = {
  '5m': 5,
  '15m': 15,
  '1h': 60,
  '6h': 360,
  '24h': 1440,
};

export const RealTimeMetricsDashboard: React.FC<RealTimeMetricsDashboardProps> = ({
  projectId,
  environment,
  autoRefresh = true,
  refreshInterval = 30000,
  className = '',
}) => {
  const [filters, setFilters] = useState<MetricsFiltersState>({
    ...DEFAULT_FILTERS,
    environment: environment || '',
  });
  const [realTimeData, setRealTimeData] = useState<MetricDataPoint[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // Fetch historical metrics
  const {
    data: historicalData,
    summary,
    loading,
    error,
    refetch,
  } = useMetrics(projectId, {
    environment: filters.environment || undefined,
    endpoint: filters.endpoint || undefined,
    timeRange: filters.timeRange,
    aggregation: filters.aggregation,
  });

  // WebSocket connection for real-time updates
  const { connect, disconnect, subscribe, unsubscribe } = useWebSocket({
    onConnect: () => {
      setIsConnected(true);
      setConnectionError(null);
    },
    onDisconnect: () => {
      setIsConnected(false);
    },
    onError: (error) => {
      setConnectionError(error.message);
      setIsConnected(false);
    },
    onMessage: (message) => {
      if (message.type === 'metric_update' && message.projectId === projectId) {
        handleRealTimeUpdate(message.data);
      }
    },
  });

  // Handle real-time metric updates
  const handleRealTimeUpdate = useCallback((data: any) => {
    if (data.batch) {
      // Batch update
      if (data.latest) {
        setRealTimeData(prev => {
          const newData = [...prev, data.latest];
          // Keep only last 100 real-time points
          return newData.slice(-100);
        });
      }
    } else {
      // Single metric update
      setRealTimeData(prev => {
        const newData = [...prev, data];
        return newData.slice(-100);
      });
    }
  }, []);

  // Connect to WebSocket on mount
  useEffect(() => {
    if (autoRefresh) {
      connect();
      
      return () => {
        disconnect();
      };
    }
  }, [autoRefresh, connect, disconnect]);

  // Subscribe to project metrics
  useEffect(() => {
    if (isConnected && projectId) {
      subscribe(projectId, filters.environment || undefined);
      
      return () => {
        unsubscribe(projectId, filters.environment || undefined);
      };
    }
  }, [isConnected, projectId, filters.environment, subscribe, unsubscribe]);

  // Auto-refresh historical data
  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(() => {
        refetch();
      }, refreshInterval);
      
      return () => clearInterval(interval);
    }
  }, [autoRefresh, refreshInterval, refetch]);

  // Combine historical and real-time data
  const combinedData = useMemo(() => {
    const historical = historicalData || [];
    const realTime = realTimeData;
    
    // Merge and deduplicate by timestamp
    const combined = [...historical, ...realTime];
    const uniqueData = combined.reduce((acc, item) => {
      const timestamp = new Date(item.time).getTime();
      if (!acc.has(timestamp)) {
        acc.set(timestamp, item);
      }
      return acc;
    }, new Map<number, MetricDataPoint>());
    
    return Array.from(uniqueData.values()).sort(
      (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime()
    );
  }, [historicalData, realTimeData]);

  // Filter data based on time range
  const filteredData = useMemo(() => {
    const now = new Date();
    const cutoff = new Date(now.getTime() - TIME_RANGE_MINUTES[filters.timeRange] * 60 * 1000);
    
    return combinedData.filter(point => new Date(point.time) >= cutoff);
  }, [combinedData, filters.timeRange]);

  const handleFiltersChange = useCallback((newFilters: Partial<MetricsFiltersState>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
    
    // Clear real-time data when filters change significantly
    if (newFilters.environment !== undefined || newFilters.endpoint !== undefined) {
      setRealTimeData([]);
    }
  }, []);

  const connectionStatus = useMemo(() => {
    if (connectionError) {
      return { status: 'error', message: connectionError };
    }
    if (isConnected) {
      return { status: 'connected', message: 'Real-time updates active' };
    }
    if (autoRefresh) {
      return { status: 'connecting', message: 'Connecting...' };
    }
    return { status: 'disabled', message: 'Real-time updates disabled' };
  }, [isConnected, connectionError, autoRefresh]);

  return (
    <div className={`real-time-metrics-dashboard ${className}`}>
      {/* Header */}
      <div className="dashboard-header">
        <div className="header-content">
          <h2>Real-Time Metrics Dashboard</h2>
          <div className="connection-status">
            <div className={`status-indicator ${connectionStatus.status}`}>
              <span className="status-dot"></span>
              {connectionStatus.message}
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="dashboard-filters">
        <MetricsFilters
          filters={filters}
          onChange={handleFiltersChange}
          projectId={projectId}
        />
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="dashboard-summary">
          <MetricsSummaryCard
            title="Average Latency"
            value={summary.avgLatency}
            unit="ms"
            trend={summary.latencyTrend}
            className="latency-card"
          />
          <MetricsSummaryCard
            title="Throughput"
            value={summary.avgThroughput}
            unit="RPS"
            trend={summary.throughputTrend}
            className="throughput-card"
          />
          <MetricsSummaryCard
            title="Error Rate"
            value={summary.avgErrorRate}
            unit="%"
            trend={summary.errorRateTrend}
            className="error-rate-card"
          />
          <MetricsSummaryCard
            title="Total Requests"
            value={summary.totalRequests}
            unit=""
            className="requests-card"
          />
        </div>
      )}

      {/* Alert Thresholds */}
      <div className="dashboard-alerts">
        <AlertThresholdIndicator
          projectId={projectId}
          environment={filters.environment}
          currentMetrics={summary}
        />
      </div>

      {/* Main Chart */}
      <div className="dashboard-chart">
        <div className="chart-header">
          <h3>Metrics Over Time</h3>
          <div className="chart-controls">
            <span className="data-points">
              {filteredData.length} data points
            </span>
            {loading && <span className="loading-indicator">Loading...</span>}
          </div>
        </div>
        
        {error ? (
          <div className="chart-error">
            <p>Error loading metrics: {error.message}</p>
            <button onClick={() => refetch()}>Retry</button>
          </div>
        ) : (
          <MetricsChart
            data={filteredData}
            metrics={filters.metrics}
            height={400}
            showArea={filters.aggregation !== 'raw'}
            timeFormat={filters.timeRange === '24h' ? 'HH:mm' : 'HH:mm:ss'}
          />
        )}
      </div>

      {/* Real-time Data Indicator */}
      {realTimeData.length > 0 && (
        <div className="real-time-indicator">
          <span className="pulse-dot"></span>
          {realTimeData.length} real-time updates received
        </div>
      )}
    </div>
  );
};

export default RealTimeMetricsDashboard;