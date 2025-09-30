import React from 'react';

export interface MetricsSummaryCardProps {
  title: string;
  value: number;
  unit: string;
  trend?: 'up' | 'down' | 'stable';
  trendValue?: number;
  className?: string;
  onClick?: () => void;
}

export const MetricsSummaryCard: React.FC<MetricsSummaryCardProps> = ({
  title,
  value,
  unit,
  trend,
  trendValue,
  className = '',
  onClick,
}) => {
  const formatValue = (val: number): string => {
    if (val >= 1000000) {
      return `${(val / 1000000).toFixed(1)}M`;
    }
    if (val >= 1000) {
      return `${(val / 1000).toFixed(1)}K`;
    }
    if (val % 1 === 0) {
      return val.toString();
    }
    return val.toFixed(2);
  };

  const getTrendIcon = () => {
    switch (trend) {
      case 'up':
        return '↗';
      case 'down':
        return '↘';
      case 'stable':
        return '→';
      default:
        return null;
    }
  };

  const getTrendClass = () => {
    switch (trend) {
      case 'up':
        return 'trend-up';
      case 'down':
        return 'trend-down';
      case 'stable':
        return 'trend-stable';
      default:
        return '';
    }
  };

  return (
    <div 
      className={`metrics-summary-card ${className} ${onClick ? 'clickable' : ''}`}
      onClick={onClick}
    >
      <div className="card-header">
        <h4 className="card-title">{title}</h4>
        {trend && (
          <div className={`trend-indicator ${getTrendClass()}`}>
            <span className="trend-icon">{getTrendIcon()}</span>
            {trendValue !== undefined && (
              <span className="trend-value">
                {trendValue > 0 ? '+' : ''}{trendValue.toFixed(1)}%
              </span>
            )}
          </div>
        )}
      </div>
      
      <div className="card-content">
        <div className="metric-value">
          <span className="value">{formatValue(value)}</span>
          {unit && <span className="unit">{unit}</span>}
        </div>
      </div>
    </div>
  );
};

export default MetricsSummaryCard;