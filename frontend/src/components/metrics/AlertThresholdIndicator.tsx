import React, { useState, useEffect } from 'react';

export interface AlertThreshold {
  id: string;
  metricType: 'latency' | 'errorRate' | 'throughput' | 'cpuUsage' | 'memoryUsage';
  thresholdValue: number;
  comparisonOperator: 'gt' | 'lt' | 'gte' | 'lte';
  isActive: boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export interface CurrentMetrics {
  avgLatency?: number;
  avgThroughput?: number;
  avgErrorRate?: number;
  avgCpuUsage?: number;
  avgMemoryUsage?: number;
}

export interface AlertThresholdIndicatorProps {
  projectId: string;
  environment?: string;
  currentMetrics?: CurrentMetrics;
  className?: string;
}

export interface AlertStatus {
  threshold: AlertThreshold;
  isTriggered: boolean;
  currentValue: number;
  message: string;
}

const METRIC_LABELS = {
  latency: 'Latency',
  errorRate: 'Error Rate',
  throughput: 'Throughput',
  cpuUsage: 'CPU Usage',
  memoryUsage: 'Memory Usage',
} as const;

const METRIC_UNITS = {
  latency: 'ms',
  errorRate: '%',
  throughput: 'RPS',
  cpuUsage: '%',
  memoryUsage: 'MB',
} as const;

const SEVERITY_COLORS = {
  low: '#ffc107',
  medium: '#ff9800',
  high: '#f44336',
  critical: '#d32f2f',
} as const;

export const AlertThresholdIndicator: React.FC<AlertThresholdIndicatorProps> = ({
  projectId,
  environment,
  currentMetrics,
  className = '',
}) => {
  const [thresholds, setThresholds] = useState<AlertThreshold[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load alert thresholds
  useEffect(() => {
    const loadThresholds = async () => {
      setLoading(true);
      setError(null);
      
      try {
        // TODO: Replace with actual API call
        // const response = await fetch(`/api/v1/projects/${projectId}/alert-thresholds${environment ? `?environment=${environment}` : ''}`);
        // const data = await response.json();
        
        // Mock data for now
        const mockThresholds: AlertThreshold[] = [
          {
            id: '1',
            metricType: 'latency',
            thresholdValue: 500,
            comparisonOperator: 'gt',
            isActive: true,
            severity: 'high',
          },
          {
            id: '2',
            metricType: 'errorRate',
            thresholdValue: 5,
            comparisonOperator: 'gt',
            isActive: true,
            severity: 'critical',
          },
          {
            id: '3',
            metricType: 'throughput',
            thresholdValue: 10,
            comparisonOperator: 'lt',
            isActive: true,
            severity: 'medium',
          },
          {
            id: '4',
            metricType: 'cpuUsage',
            thresholdValue: 80,
            comparisonOperator: 'gt',
            isActive: true,
            severity: 'high',
          },
        ];
        
        setThresholds(mockThresholds);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load alert thresholds');
      } finally {
        setLoading(false);
      }
    };

    if (projectId) {
      loadThresholds();
    }
  }, [projectId, environment]);

  // Calculate alert statuses
  const alertStatuses: AlertStatus[] = thresholds
    .filter(threshold => threshold.isActive)
    .map(threshold => {
      const currentValue = getCurrentValue(threshold.metricType, currentMetrics);
      const isTriggered = checkThreshold(currentValue, threshold);
      
      return {
        threshold,
        isTriggered,
        currentValue,
        message: generateAlertMessage(threshold, currentValue, isTriggered),
      };
    });

  const activeAlerts = alertStatuses.filter(status => status.isTriggered);
  const criticalAlerts = activeAlerts.filter(status => status.threshold.severity === 'critical');
  const highAlerts = activeAlerts.filter(status => status.threshold.severity === 'high');

  function getCurrentValue(metricType: string, metrics?: CurrentMetrics): number {
    if (!metrics) return 0;
    
    switch (metricType) {
      case 'latency':
        return metrics.avgLatency || 0;
      case 'errorRate':
        return metrics.avgErrorRate || 0;
      case 'throughput':
        return metrics.avgThroughput || 0;
      case 'cpuUsage':
        return metrics.avgCpuUsage || 0;
      case 'memoryUsage':
        return metrics.avgMemoryUsage || 0;
      default:
        return 0;
    }
  }

  function checkThreshold(currentValue: number, threshold: AlertThreshold): boolean {
    switch (threshold.comparisonOperator) {
      case 'gt':
        return currentValue > threshold.thresholdValue;
      case 'gte':
        return currentValue >= threshold.thresholdValue;
      case 'lt':
        return currentValue < threshold.thresholdValue;
      case 'lte':
        return currentValue <= threshold.thresholdValue;
      default:
        return false;
    }
  }

  function generateAlertMessage(threshold: AlertThreshold, currentValue: number, isTriggered: boolean): string {
    const metricLabel = METRIC_LABELS[threshold.metricType];
    const unit = METRIC_UNITS[threshold.metricType];
    const operator = getOperatorSymbol(threshold.comparisonOperator);
    
    if (isTriggered) {
      return `${metricLabel} is ${currentValue.toFixed(2)}${unit}, which is ${operator} ${threshold.thresholdValue}${unit}`;
    } else {
      return `${metricLabel} is within normal range (${currentValue.toFixed(2)}${unit})`;
    }
  }

  function getOperatorSymbol(operator: string): string {
    switch (operator) {
      case 'gt':
        return 'greater than';
      case 'gte':
        return 'greater than or equal to';
      case 'lt':
        return 'less than';
      case 'lte':
        return 'less than or equal to';
      default:
        return '';
    }
  }

  if (loading) {
    return (
      <div className={`alert-threshold-indicator loading ${className}`}>
        <div className="loading-spinner"></div>
        <span>Loading alert thresholds...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`alert-threshold-indicator error ${className}`}>
        <div className="error-icon">⚠️</div>
        <span>Error loading alert thresholds: {error}</span>
      </div>
    );
  }

  if (thresholds.length === 0) {
    return (
      <div className={`alert-threshold-indicator empty ${className}`}>
        <span>No alert thresholds configured</span>
      </div>
    );
  }

  return (
    <div className={`alert-threshold-indicator ${className}`}>
      <div className="alert-summary">
        <div className="summary-header">
          <h4>Alert Status</h4>
          <div className="alert-counts">
            {criticalAlerts.length > 0 && (
              <span className="alert-count critical">
                {criticalAlerts.length} Critical
              </span>
            )}
            {highAlerts.length > 0 && (
              <span className="alert-count high">
                {highAlerts.length} High
              </span>
            )}
            {activeAlerts.length === 0 && (
              <span className="alert-count normal">
                All Normal
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="alert-details">
        {alertStatuses.map(status => (
          <div
            key={status.threshold.id}
            className={`alert-item ${status.isTriggered ? 'triggered' : 'normal'} ${status.threshold.severity}`}
          >
            <div className="alert-indicator">
              <div
                className="severity-dot"
                style={{
                  backgroundColor: status.isTriggered 
                    ? SEVERITY_COLORS[status.threshold.severity]
                    : '#4caf50'
                }}
              ></div>
            </div>
            
            <div className="alert-content">
              <div className="alert-title">
                {METRIC_LABELS[status.threshold.metricType]} Threshold
              </div>
              <div className="alert-message">
                {status.message}
              </div>
            </div>
            
            <div className="alert-actions">
              {status.isTriggered && (
                <button
                  className="acknowledge-btn"
                  onClick={() => {
                    // TODO: Implement alert acknowledgment
                    console.log('Acknowledge alert:', status.threshold.id);
                  }}
                >
                  Acknowledge
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AlertThresholdIndicator;