import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SecurityOverview } from '../SecurityOverview';

const mockScan = {
  id: '123e4567-e89b-12d3-a456-426614174000',
  overallScore: 75,
  status: 'completed',
  findings: [
    {
      severity: 'critical' as const,
      category: 'SQL Injection',
      title: 'SQL Injection in user endpoint'
    },
    {
      severity: 'high' as const,
      category: 'XSS',
      title: 'XSS in search endpoint'
    },
    {
      severity: 'medium' as const,
      category: 'Security Headers',
      title: 'Missing CSP header'
    },
    {
      severity: 'low' as const,
      category: 'Information Disclosure',
      title: 'Server header exposed'
    }
  ],
  createdAt: '2023-01-01T10:00:00Z',
  completedAt: '2023-01-01T10:05:00Z'
};

const mockReport = {
  executiveSummary: {
    overallScore: 75,
    riskLevel: 'Medium',
    totalFindings: 4,
    criticalIssues: 1,
    highPriorityIssues: 1
  }
};

describe('SecurityOverview', () => {
  it('renders security score correctly', () => {
    render(<SecurityOverview scan={mockScan} report={mockReport} />);
    
    expect(screen.getByText('75')).toBeInTheDocument();
    expect(screen.getByText('/100')).toBeInTheDocument();
    expect(screen.getByText('Security Score')).toBeInTheDocument();
  });

  it('displays risk level when provided', () => {
    render(<SecurityOverview scan={mockScan} report={mockReport} />);
    
    expect(screen.getByText('Medium')).toBeInTheDocument();
    expect(screen.getByText('Risk Level')).toBeInTheDocument();
  });

  it('shows severity counts correctly', () => {
    render(<SecurityOverview scan={mockScan} report={mockReport} />);
    
    expect(screen.getByText('Critical')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('Medium')).toBeInTheDocument();
    expect(screen.getByText('Low')).toBeInTheDocument();
    
    // Check the counts
    const criticalCount = screen.getByText('1');
    expect(criticalCount).toBeInTheDocument();
  });

  it('displays scan information', () => {
    render(<SecurityOverview scan={mockScan} report={mockReport} />);
    
    expect(screen.getByText('Scan Information')).toBeInTheDocument();
    expect(screen.getByText('123e4567-e89b-12d3-a456-426614174000')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument(); // Total findings
  });

  it('shows category breakdown', () => {
    render(<SecurityOverview scan={mockScan} report={mockReport} />);
    
    expect(screen.getByText('Vulnerability Categories')).toBeInTheDocument();
    expect(screen.getByText('SQL Injection')).toBeInTheDocument();
    expect(screen.getByText('XSS')).toBeInTheDocument();
    expect(screen.getByText('Security Headers')).toBeInTheDocument();
  });

  it('calculates and displays scan duration', () => {
    render(<SecurityOverview scan={mockScan} report={mockReport} />);
    
    expect(screen.getByText('Duration')).toBeInTheDocument();
    expect(screen.getByText('5 minutes')).toBeInTheDocument();
  });

  it('renders no data state when scan is null', () => {
    render(<SecurityOverview scan={null} report={null} />);
    
    expect(screen.getByText('No security scan data available')).toBeInTheDocument();
  });

  it('handles scan without completed date', () => {
    const incompleteScan = {
      ...mockScan,
      completedAt: undefined,
      status: 'running'
    };
    
    render(<SecurityOverview scan={incompleteScan} report={mockReport} />);
    
    expect(screen.getByText('Running')).toBeInTheDocument();
    expect(screen.queryByText('Duration')).not.toBeInTheDocument();
  });

  it('applies correct color classes based on score', () => {
    const highScoreScan = { ...mockScan, overallScore: 85 };
    const { rerender } = render(<SecurityOverview scan={highScoreScan} report={mockReport} />);
    
    let scoreElement = screen.getByText('85');
    expect(scoreElement).toHaveClass('text-green-600');
    
    const lowScoreScan = { ...mockScan, overallScore: 35 };
    rerender(<SecurityOverview scan={lowScoreScan} report={mockReport} />);
    
    scoreElement = screen.getByText('35');
    expect(scoreElement).toHaveClass('text-red-600');
  });

  it('handles empty findings array', () => {
    const scanWithNoFindings = {
      ...mockScan,
      findings: []
    };
    
    render(<SecurityOverview scan={scanWithNoFindings} report={mockReport} />);
    
    expect(screen.getByText('0')).toBeInTheDocument(); // Total findings should be 0
  });
});