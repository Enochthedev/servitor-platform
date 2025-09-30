import React from 'react';
import { render, screen } from '@testing-library/react';
import { MetricsChart, MetricDataPoint } from '../MetricsChart';

// Mock Recharts components
jest.mock('recharts', () => ({
  LineChart: ({ children, data }: any) => (
    <div data-testid="line-chart" data-points={data?.length}>
      {children}
    </div>
  ),
  AreaChart: ({ children, data }: any) => (
    <div data-testid="area-chart" data-points={data?.length}>
      {children}
    </div>
  ),
  Line: ({ dataKey, stroke, name }: any) => (
    <div data-testid="line" data-key={dataKey} data-stroke={stroke} data-name={name} />
  ),
  Area: ({ dataKey, stroke, fill, name }: any) => (
    <div data-testid="area" data-key={dataKey} data-stroke={stroke} data-fill={fill} data-name={name} />
  ),
  XAxis: ({ dataKey, tickFormatter }: any) => (
    <div data-testid="x-axis" data-key={dataKey} />
  ),
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: ({ strokeDasharray }: any) => (
    <div data-testid="cartesian-grid" data-stroke-dasharray={strokeDasharray} />
  ),
  Tooltip: ({ formatter, labelFormatter }: any) => (
    <div data-testid="tooltip" />
  ),
  Legend: () => <div data-testid="legend" />,
  ResponsiveContainer: ({ children, width, height }: any) => (
    <div data-testid="responsive-container" data-width={width} data-height={height}>
      {children}
    </div>
  ),
}));

// Mock date-fns
jest.mock('date-fns', () => ({
  format: (date: Date, formatStr: string) => {
    if (formatStr === 'HH:mm:ss') {
      return date.toTimeString().split(' ')[0];
    }
    if (formatStr === 'HH:mm') {
      return date.toTimeString().split(':').slice(0, 2).join(':');
    }
    if (formatStr === 'MMM dd, HH:mm:ss') {
      return date.toLocaleString();
    }
    return date.toISOString();
  },
}));

describe('MetricsChart', () => {
  const mockData: MetricDataPoint[] = [
    {
      time: new Date('2023-01-01T12:00:00Z'),
      latencyMs: 150,
      throughputRps: 100,
      errorRate: 2.5,
      cpuUsage: 45,
      memoryUsageMb: 512,
      responseSizeKb: 2.1,
    },
    {
      time: new Date('2023-01-01T12:01:00Z'),
      latencyMs: 180,
      throughputRps: 95,
      errorRate: 3.0,
      cpuUsage: 50,
      memoryUsageMb: 520,
      responseSizeKb: 2.3,
    },
    {
      time: new Date('2023-01-01T12:02:00Z'),
      latencyMs: 120,
      throughputRps: 110,
      errorRate: 1.5,
      cpuUsage: 40,
      memoryUsageMb: 500,
      responseSizeKb: 1.9,
    },
  ];

  const defaultProps = {
    data: mockData,
    metrics: ['latency', 'throughput', 'errorRate'] as const,
  };

  it('renders a line chart by default', () => {
    render(<MetricsChart {...defaultProps} />);
    
    expect(screen.getByTestId('line-chart')).toBeInTheDocument();
    expect(screen.queryByTestId('area-chart')).not.toBeInTheDocument();
  });

  it('renders an area chart when showArea is true', () => {
    render(<MetricsChart {...defaultProps} showArea={true} />);
    
    expect(screen.getByTestId('area-chart')).toBeInTheDocument();
    expect(screen.queryByTestId('line-chart')).not.toBeInTheDocument();
  });

  it('renders the correct number of data points', () => {
    render(<MetricsChart {...defaultProps} />);
    
    const chart = screen.getByTestId('line-chart');
    expect(chart).toHaveAttribute('data-points', '3');
  });

  it('renders lines for each specified metric', () => {
    render(<MetricsChart {...defaultProps} />);
    
    const lines = screen.getAllByTestId('line');
    expect(lines).toHaveLength(3);
    
    // Check that each metric has a corresponding line
    expect(screen.getByTestId('line')).toHaveAttribute('data-key', 'latencyMs');
    expect(lines.some(line => line.getAttribute('data-name') === 'Latency (ms)')).toBe(true);
    expect(lines.some(line => line.getAttribute('data-name') === 'Throughput (RPS)')).toBe(true);
    expect(lines.some(line => line.getAttribute('data-name') === 'Error Rate (%)')).toBe(true);
  });

  it('renders areas for each specified metric when showArea is true', () => {
    render(<MetricsChart {...defaultProps} showArea={true} />);
    
    const areas = screen.getAllByTestId('area');
    expect(areas).toHaveLength(3);
    
    // Check that each metric has a corresponding area
    expect(areas.some(area => area.getAttribute('data-name') === 'Latency (ms)')).toBe(true);
    expect(areas.some(area => area.getAttribute('data-name') === 'Throughput (RPS)')).toBe(true);
    expect(areas.some(area => area.getAttribute('data-name') === 'Error Rate (%)')).toBe(true);
  });

  it('uses correct colors for metrics', () => {
    render(<MetricsChart {...defaultProps} />);
    
    const lines = screen.getAllByTestId('line');
    
    // Check that lines have the expected colors
    expect(lines.some(line => line.getAttribute('data-stroke') === '#8884d8')).toBe(true); // latency
    expect(lines.some(line => line.getAttribute('data-stroke') === '#82ca9d')).toBe(true); // throughput
    expect(lines.some(line => line.getAttribute('data-stroke') === '#ff7c7c')).toBe(true); // errorRate
  });

  it('renders chart components', () => {
    render(<MetricsChart {...defaultProps} />);
    
    expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
    expect(screen.getByTestId('cartesian-grid')).toBeInTheDocument();
    expect(screen.getByTestId('x-axis')).toBeInTheDocument();
    expect(screen.getByTestId('y-axis')).toBeInTheDocument();
    expect(screen.getByTestId('tooltip')).toBeInTheDocument();
    expect(screen.getByTestId('legend')).toBeInTheDocument();
  });

  it('uses custom height when provided', () => {
    render(<MetricsChart {...defaultProps} height={500} />);
    
    const container = screen.getByTestId('responsive-container');
    expect(container).toHaveAttribute('data-height', '500');
  });

  it('applies custom className', () => {
    const { container } = render(
      <MetricsChart {...defaultProps} className="custom-chart" />
    );
    
    expect(container.firstChild).toHaveClass('custom-chart');
  });

  it('handles empty data gracefully', () => {
    render(<MetricsChart {...defaultProps} data={[]} />);
    
    const chart = screen.getByTestId('line-chart');
    expect(chart).toHaveAttribute('data-points', '0');
  });

  it('handles single metric', () => {
    render(<MetricsChart {...defaultProps} metrics={['latency']} />);
    
    const lines = screen.getAllByTestId('line');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toHaveAttribute('data-name', 'Latency (ms)');
  });

  it('handles all available metrics', () => {
    render(
      <MetricsChart 
        {...defaultProps} 
        metrics={['latency', 'throughput', 'errorRate', 'cpuUsage', 'memoryUsage', 'responseSize']} 
      />
    );
    
    const lines = screen.getAllByTestId('line');
    expect(lines).toHaveLength(6);
  });

  it('handles string timestamps', () => {
    const dataWithStringTimestamps = mockData.map(point => ({
      ...point,
      time: point.time.toISOString(),
    }));

    render(<MetricsChart {...defaultProps} data={dataWithStringTimestamps} />);
    
    // Should render without errors
    expect(screen.getByTestId('line-chart')).toBeInTheDocument();
  });
});