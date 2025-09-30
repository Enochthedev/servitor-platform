import React, { useState, useEffect } from 'react';

export interface MetricsFiltersProps {
  filters: {
    timeRange: '5m' | '15m' | '1h' | '6h' | '24h';
    environment: string;
    endpoint: string;
    metrics: Array<'latency' | 'throughput' | 'errorRate' | 'cpuUsage' | 'memoryUsage' | 'responseSize'>;
    aggregation: 'raw' | 'hourly' | 'daily';
  };
  onChange: (filters: Partial<MetricsFiltersProps['filters']>) => void;
  projectId: string;
  className?: string;
}

const TIME_RANGE_OPTIONS = [
  { value: '5m', label: 'Last 5 minutes' },
  { value: '15m', label: 'Last 15 minutes' },
  { value: '1h', label: 'Last hour' },
  { value: '6h', label: 'Last 6 hours' },
  { value: '24h', label: 'Last 24 hours' },
] as const;

const METRIC_OPTIONS = [
  { value: 'latency', label: 'Latency', color: '#8884d8' },
  { value: 'throughput', label: 'Throughput', color: '#82ca9d' },
  { value: 'errorRate', label: 'Error Rate', color: '#ff7c7c' },
  { value: 'cpuUsage', label: 'CPU Usage', color: '#ffc658' },
  { value: 'memoryUsage', label: 'Memory Usage', color: '#ff8042' },
  { value: 'responseSize', label: 'Response Size', color: '#0088fe' },
] as const;

const AGGREGATION_OPTIONS = [
  { value: 'raw', label: 'Raw Data' },
  { value: 'hourly', label: 'Hourly Average' },
  { value: 'daily', label: 'Daily Average' },
] as const;

export const MetricsFilters: React.FC<MetricsFiltersProps> = ({
  filters,
  onChange,
  projectId,
  className = '',
}) => {
  const [environments, setEnvironments] = useState<string[]>([]);
  const [endpoints, setEndpoints] = useState<string[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);

  // Load available environments and endpoints
  useEffect(() => {
    const loadFilterOptions = async () => {
      setLoadingOptions(true);
      try {
        // TODO: Replace with actual API calls
        // const response = await fetch(`/api/v1/projects/${projectId}/filter-options`);
        // const data = await response.json();
        
        // Mock data for now
        setEnvironments(['production', 'staging', 'development']);
        setEndpoints(['/api/users', '/api/posts', '/api/auth', '/health']);
      } catch (error) {
        console.error('Failed to load filter options:', error);
      } finally {
        setLoadingOptions(false);
      }
    };

    if (projectId) {
      loadFilterOptions();
    }
  }, [projectId]);

  const handleTimeRangeChange = (timeRange: string) => {
    onChange({ timeRange: timeRange as any });
  };

  const handleEnvironmentChange = (environment: string) => {
    onChange({ environment });
  };

  const handleEndpointChange = (endpoint: string) => {
    onChange({ endpoint });
  };

  const handleMetricToggle = (metric: string) => {
    const currentMetrics = filters.metrics;
    const isSelected = currentMetrics.includes(metric as any);
    
    if (isSelected) {
      // Don't allow removing all metrics
      if (currentMetrics.length > 1) {
        onChange({
          metrics: currentMetrics.filter(m => m !== metric) as any,
        });
      }
    } else {
      onChange({
        metrics: [...currentMetrics, metric] as any,
      });
    }
  };

  const handleAggregationChange = (aggregation: string) => {
    onChange({ aggregation: aggregation as any });
  };

  const clearFilters = () => {
    onChange({
      environment: '',
      endpoint: '',
      timeRange: '1h',
      aggregation: 'raw',
    });
  };

  return (
    <div className={`metrics-filters ${className}`}>
      <div className="filters-row">
        {/* Time Range */}
        <div className="filter-group">
          <label className="filter-label">Time Range</label>
          <select
            value={filters.timeRange}
            onChange={(e) => handleTimeRangeChange(e.target.value)}
            className="filter-select"
          >
            {TIME_RANGE_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Environment */}
        <div className="filter-group">
          <label className="filter-label">Environment</label>
          <select
            value={filters.environment}
            onChange={(e) => handleEnvironmentChange(e.target.value)}
            className="filter-select"
            disabled={loadingOptions}
          >
            <option value="">All Environments</option>
            {environments.map(env => (
              <option key={env} value={env}>
                {env}
              </option>
            ))}
          </select>
        </div>

        {/* Endpoint */}
        <div className="filter-group">
          <label className="filter-label">Endpoint</label>
          <select
            value={filters.endpoint}
            onChange={(e) => handleEndpointChange(e.target.value)}
            className="filter-select"
            disabled={loadingOptions}
          >
            <option value="">All Endpoints</option>
            {endpoints.map(endpoint => (
              <option key={endpoint} value={endpoint}>
                {endpoint}
              </option>
            ))}
          </select>
        </div>

        {/* Aggregation */}
        <div className="filter-group">
          <label className="filter-label">Aggregation</label>
          <select
            value={filters.aggregation}
            onChange={(e) => handleAggregationChange(e.target.value)}
            className="filter-select"
          >
            {AGGREGATION_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Clear Filters */}
        <div className="filter-group">
          <button
            onClick={clearFilters}
            className="clear-filters-btn"
            type="button"
          >
            Clear Filters
          </button>
        </div>
      </div>

      {/* Metrics Selection */}
      <div className="metrics-selection">
        <label className="filter-label">Metrics to Display</label>
        <div className="metrics-checkboxes">
          {METRIC_OPTIONS.map(metric => (
            <label key={metric.value} className="metric-checkbox">
              <input
                type="checkbox"
                checked={filters.metrics.includes(metric.value as any)}
                onChange={() => handleMetricToggle(metric.value)}
              />
              <span 
                className="metric-color-indicator"
                style={{ backgroundColor: metric.color }}
              ></span>
              <span className="metric-label">{metric.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MetricsFilters;