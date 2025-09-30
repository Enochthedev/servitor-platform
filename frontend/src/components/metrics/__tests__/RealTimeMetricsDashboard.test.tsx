import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { RealTimeMetricsDashboard } from '../RealTimeMetricsDashboard';

// Mock the hooks
jest.mock('../../../hooks/useWebSocket', () => ({
  useWebSocket: () => ({
    connect: jest.fn(),
    disconnect: jest.fn(),
    subscribe: jest.fn(),
    unsubscribe: jest.fn(),
    send: jest.fn(),
    isConnected: false,
  }),
}));

jest.mock('../../../hooks/useMetrics', () => ({
  useMetrics: () => ({
    data: [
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
    ],
    summary: {
      totalRequests: 1000,
      avgLatency: 165,
      maxLatency: 500,
      avgThroughput: 97.5,
      avgErrorRate: 2.75,
      uniqueEndpoints: 5,
      latencyTrend: 'up' as const,
      throughputTrend: 'down' as const,
      errorRateTrend: 'stable' as const,
    },
    loading: false,
    error: null,
    refetch: jest.fn(),
  }),
}));

// Mock Recharts components
jest.mock('recharts', () => ({
  LineChart: ({ children }: any) => <div data-testid="line-chart">{children}</div>,
  Line: () => <div data-testid="line" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="cartesian-grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  Legend: () => <div data-testid="legend" />,
  ResponsiveContainer: ({ children }: any) => (
    <div data-testid="responsive-container">{children}</div>
  ),
}));

describe('RealTimeMetricsDashboard', () => {
  const defaultProps = {
    projectId: 'test-project-id',
    environment: 'production',
    autoRefresh: true,
    refreshInterval: 30000,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the dashboard header', () => {
    render(<RealTimeMetricsDashboard {...defaultProps} />);
    
    expect(screen.getByText('Real-Time Metrics Dashboard')).toBeInTheDocument();
  });

  it('displays connection status', () => {
    render(<RealTimeMetricsDashboard {...defaultProps} />);
    
    // Should show connecting status initially
    expect(screen.getByText(/connecting/i)).toBeInTheDocument();
  });

  it('renders summary cards with metrics', async () => {
    render(<RealTimeMetricsDashboard {...defaultProps} />);
    
    await waitFor(() => {
      expect(screen.getByText('Average Latency')).toBeInTheDocument();
      expect(screen.getByText('Throughput')).toBeInTheDocument();
      expect(screen.getByText('Error Rate')).toBeInTheDocument();
      expect(screen.getByText('Total Requests')).toBeInTheDocument();
    });
  });

  it('renders the metrics chart', async () => {
    render(<RealTimeMetricsDashboard {...defaultProps} />);
    
    await waitFor(() => {
      expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
      expect(screen.getByTestId('line-chart')).toBeInTheDocument();
    });
  });

  it('displays metrics filters', () => {
    render(<RealTimeMetricsDashboard {...defaultProps} />);
    
    expect(screen.getByText('Time Range')).toBeInTheDocument();
    expect(screen.getByText('Environment')).toBeInTheDocument();
    expect(screen.getByText('Endpoint')).toBeInTheDocument();
    expect(screen.getByText('Aggregation')).toBeInTheDocument();
  });

  it('shows alert threshold indicator', () => {
    render(<RealTimeMetricsDashboard {...defaultProps} />);
    
    expect(screen.getByText('Alert Status')).toBeInTheDocument();
  });

  it('displays data points count', async () => {
    render(<RealTimeMetricsDashboard {...defaultProps} />);
    
    await waitFor(() => {
      expect(screen.getByText(/data points/)).toBeInTheDocument();
    });
  });

  it('handles missing projectId gracefully', () => {
    const { container } = render(
      <RealTimeMetricsDashboard 
        projectId="" 
        autoRefresh={false} 
      />
    );
    
    // Should still render without crashing
    expect(container).toBeInTheDocument();
  });

  it('applies custom className', () => {
    const { container } = render(
      <RealTimeMetricsDashboard 
        {...defaultProps} 
        className="custom-dashboard" 
      />
    );
    
    expect(container.firstChild).toHaveClass('custom-dashboard');
  });

  it('disables auto-refresh when autoRefresh is false', () => {
    render(
      <RealTimeMetricsDashboard 
        {...defaultProps} 
        autoRefresh={false} 
      />
    );
    
    expect(screen.getByText('Real-time updates disabled')).toBeInTheDocument();
  });
});