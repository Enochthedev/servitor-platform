import React, { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
} from 'recharts';
import { format } from 'date-fns';

export interface MetricDataPoint {
  time: string | Date;
  latencyMs?: number;
  throughputRps?: number;
  errorRate?: number;
  cpuUsage?: number;
  memoryUsageMb?: number;
  responseSizeKb?: number;
}

export interface MetricsChartProps {
  data: MetricDataPoint[];
  metrics: Array<'latency' | 'throughput' | 'errorRate' | 'cpuUsage' | 'memoryUsage' | 'responseSize'>;
  height?: number;
  showArea?: boolean;
  timeFormat?: string;
  className?: string;
}

const METRIC_CONFIGS = {
  latency: {
    key: 'latencyMs',
    label: 'Latency (ms)',
    color: '#8884d8',
    unit: 'ms',
  },
  throughput: {
    key: 'throughputRps',
    label: 'Throughput (RPS)',
    color: '#82ca9d',
    unit: 'RPS',
  },
  errorRate: {
    key: 'errorRate',
    label: 'Error Rate (%)',
    color: '#ff7c7c',
    unit: '%',
  },
  cpuUsage: {
    key: 'cpuUsage',
    label: 'CPU Usage (%)',
    color: '#ffc658',
    unit: '%',
  },
  memoryUsage: {
    key: 'memoryUsageMb',
    label: 'Memory Usage (MB)',
    color: '#ff8042',
    unit: 'MB',
  },
  responseSize: {
    key: 'responseSizeKb',
    label: 'Response Size (KB)',
    color: '#0088fe',
    unit: 'KB',
  },
} as const;

export const MetricsChart: React.FC<MetricsChartProps> = ({
  data,
  metrics,
  height = 300,
  showArea = false,
  timeFormat = 'HH:mm:ss',
  className = '',
}) => {
  const chartData = useMemo(() => {
    return data.map(point => ({
      ...point,
      time: typeof point.time === 'string' ? new Date(point.time) : point.time,
      formattedTime: format(
        typeof point.time === 'string' ? new Date(point.time) : point.time,
        timeFormat
      ),
    }));
  }, [data, timeFormat]);

  const formatTooltipValue = (value: number, name: string) => {
    const metric = Object.values(METRIC_CONFIGS).find(config => config.key === name);
    return [`${value.toFixed(2)} ${metric?.unit || ''}`, metric?.label || name];
  };

  const formatXAxisLabel = (tickItem: any) => {
    return format(new Date(tickItem), timeFormat);
  };

  const ChartComponent = showArea ? AreaChart : LineChart;

  return (
    <div className={`metrics-chart ${className}`}>
      <ResponsiveContainer width="100%" height={height}>
        <ChartComponent data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis 
            dataKey="time"
            tickFormatter={formatXAxisLabel}
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
          />
          <YAxis />
          <Tooltip 
            labelFormatter={(value) => format(new Date(value), 'MMM dd, HH:mm:ss')}
            formatter={formatTooltipValue}
          />
          <Legend />
          
          {metrics.map(metric => {
            const config = METRIC_CONFIGS[metric];
            
            if (showArea) {
              return (
                <Area
                  key={metric}
                  type="monotone"
                  dataKey={config.key}
                  stroke={config.color}
                  fill={config.color}
                  fillOpacity={0.3}
                  name={config.label}
                />
              );
            } else {
              return (
                <Line
                  key={metric}
                  type="monotone"
                  dataKey={config.key}
                  stroke={config.color}
                  strokeWidth={2}
                  dot={false}
                  name={config.label}
                />
              );
            }
          })}
        </ChartComponent>
      </ResponsiveContainer>
    </div>
  );
};

export default MetricsChart;