import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts';
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  CheckCircle, 
  ArrowUp,
  ArrowDown,
  Minus,
  AlertCircle
} from 'lucide-react';

interface TestComparisonProps {
  testId: string;
  onClose?: () => void;
}

interface ComparisonResult {
  summary: SummaryComparison;
  endpoints: EndpointComparison[];
  recommendations: string[];
  regressions: RegressionAlert[];
  improvements: ImprovementAlert[];
}

interface SummaryComparison {
  totalRequests: MetricComparison;
  avgLatency: MetricComparison;
  p95Latency: MetricComparison;
  p99Latency: MetricComparison;
  throughput: MetricComparison;
  errorRate: MetricComparison;
}

interface EndpointComparison {
  path: string;
  method: string;
  avgLatency: MetricComparison;
  p95Latency: MetricComparison;
  throughput: MetricComparison;
  errorRate: MetricComparison;
}

interface MetricComparison {
  baseline: number;
  current: number;
  change: number;
  changePercent: number;
  trend: 'improved' | 'degraded' | 'stable';
  significance: 'high' | 'medium' | 'low';
}

interface RegressionAlert {
  metric: string;
  endpoint?: string;
  severity: 'critical' | 'warning' | 'info';
  message: string;
  baseline: number;
  current: number;
  changePercent: number;
}

interface ImprovementAlert {
  metric: string;
  endpoint?: string;
  message: string;
  baseline: number;
  current: number;
  changePercent: number;
}

export const TestComparison: React.FC<TestComparisonProps> = ({
  testId,
  onClose
}) => {
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [baselineType, setBaselineType] = useState<'last' | 'best' | 'average'>('last');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchComparison();
  }, [testId, baselineType]);

  const fetchComparison = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch(`/api/v1/analysis/${testId}/compare-historical?baselineType=${baselineType}`);
      
      if (!response.ok) {
        if (response.status === 404) {
          setError('No historical data available for comparison');
          return;
        }
        throw new Error('Failed to fetch comparison data');
      }

      const data = await response.json();
      setComparison(data.data.comparison);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const getTrendIcon = (trend: string, significance: string) => {
    if (significance === 'low') return <Minus className="h-4 w-4 text-gray-500" />;
    
    switch (trend) {
      case 'improved':
        return <ArrowUp className="h-4 w-4 text-green-600" />;
      case 'degraded':
        return <ArrowDown className="h-4 w-4 text-red-600" />;
      default:
        return <Minus className="h-4 w-4 text-gray-500" />;
    }
  };

  const getTrendColor = (trend: string, significance: string) => {
    if (significance === 'low') return 'text-gray-500';
    
    switch (trend) {
      case 'improved':
        return 'text-green-600';
      case 'degraded':
        return 'text-red-600';
      default:
        return 'text-gray-500';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'destructive';
      case 'warning':
        return 'default';
      case 'info':
        return 'secondary';
      default:
        return 'default';
    }
  };

  const formatMetricValue = (metric: string, value: number) => {
    switch (metric) {
      case 'avgLatency':
      case 'p95Latency':
      case 'p99Latency':
        return value < 1000 ? `${Math.round(value)}ms` : `${(value / 1000).toFixed(2)}s`;
      case 'throughput':
        return value >= 1000 ? `${(value / 1000).toFixed(1)}k req/s` : `${value.toFixed(1)} req/s`;
      case 'errorRate':
        return `${value.toFixed(2)}%`;
      case 'totalRequests':
        return value.toLocaleString();
      default:
        return value.toFixed(2);
    }
  };

  const getMetricLabel = (metric: string) => {
    const labels: Record<string, string> = {
      totalRequests: 'Total Requests',
      avgLatency: 'Avg Latency',
      p95Latency: 'P95 Latency',
      p99Latency: 'P99 Latency',
      throughput: 'Throughput',
      errorRate: 'Error Rate'
    };
    return labels[metric] || metric;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (!comparison) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>No comparison data available</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold">Performance Comparison</h2>
          <p className="text-muted-foreground">
            Comparing current test results with historical baseline
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Select value={baselineType} onValueChange={(value: any) => setBaselineType(value)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="last">Last Test</SelectItem>
              <SelectItem value="best">Best Performance</SelectItem>
              <SelectItem value="average">Average Baseline</SelectItem>
            </SelectContent>
          </Select>
          {onClose && (
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          )}
        </div>
      </div>

      {/* Alerts */}
      {comparison.regressions.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <strong>{comparison.regressions.length} performance regression(s) detected</strong>
            <ul className="list-disc list-inside mt-2">
              {comparison.regressions.slice(0, 3).map((regression, index) => (
                <li key={index}>{regression.message}</li>
              ))}
              {comparison.regressions.length > 3 && (
                <li>...and {comparison.regressions.length - 3} more</li>
              )}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {comparison.improvements.length > 0 && (
        <Alert>
          <CheckCircle className="h-4 w-4" />
          <AlertDescription>
            <strong>{comparison.improvements.length} performance improvement(s) detected</strong>
            <ul className="list-disc list-inside mt-2">
              {comparison.improvements.slice(0, 3).map((improvement, index) => (
                <li key={index}>{improvement.message}</li>
              ))}
              {comparison.improvements.length > 3 && (
                <li>...and {comparison.improvements.length - 3} more</li>
              )}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Summary Comparison */}
      <Card>
        <CardHeader>
          <CardTitle>Summary Metrics Comparison</CardTitle>
          <CardDescription>
            Key performance indicators compared to {baselineType} baseline
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(comparison.summary).map(([metric, data]) => (
              <div key={metric} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium">{getMetricLabel(metric)}</h4>
                  {getTrendIcon(data.trend, data.significance)}
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Baseline:</span>
                    <span>{formatMetricValue(metric, data.baseline)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Current:</span>
                    <span>{formatMetricValue(metric, data.current)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-medium">
                    <span className="text-muted-foreground">Change:</span>
                    <span className={getTrendColor(data.trend, data.significance)}>
                      {data.changePercent > 0 ? '+' : ''}{data.changePercent.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <Badge 
                  variant={data.significance === 'high' ? 'default' : 'secondary'}
                  className="mt-2"
                >
                  {data.significance} significance
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Endpoint Comparison */}
      {comparison.endpoints.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Endpoint Performance Changes</CardTitle>
            <CardDescription>
              Performance changes for individual endpoints
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2">Endpoint</th>
                    <th className="text-left p-2">Method</th>
                    <th className="text-right p-2">Avg Latency</th>
                    <th className="text-right p-2">P95 Latency</th>
                    <th className="text-right p-2">Throughput</th>
                    <th className="text-right p-2">Error Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.endpoints.map((endpoint, index) => (
                    <tr key={index} className="border-b">
                      <td className="p-2 font-mono text-sm">{endpoint.path}</td>
                      <td className="p-2">
                        <Badge variant="outline">{endpoint.method}</Badge>
                      </td>
                      <td className="p-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {getTrendIcon(endpoint.avgLatency.trend, endpoint.avgLatency.significance)}
                          <span className={getTrendColor(endpoint.avgLatency.trend, endpoint.avgLatency.significance)}>
                            {endpoint.avgLatency.changePercent > 0 ? '+' : ''}{endpoint.avgLatency.changePercent.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td className="p-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {getTrendIcon(endpoint.p95Latency.trend, endpoint.p95Latency.significance)}
                          <span className={getTrendColor(endpoint.p95Latency.trend, endpoint.p95Latency.significance)}>
                            {endpoint.p95Latency.changePercent > 0 ? '+' : ''}{endpoint.p95Latency.changePercent.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td className="p-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {getTrendIcon(endpoint.throughput.trend, endpoint.throughput.significance)}
                          <span className={getTrendColor(endpoint.throughput.trend, endpoint.throughput.significance)}>
                            {endpoint.throughput.changePercent > 0 ? '+' : ''}{endpoint.throughput.changePercent.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td className="p-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {getTrendIcon(endpoint.errorRate.trend, endpoint.errorRate.significance)}
                          <span className={getTrendColor(endpoint.errorRate.trend, endpoint.errorRate.significance)}>
                            {endpoint.errorRate.changePercent > 0 ? '+' : ''}{endpoint.errorRate.changePercent.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detailed Regressions */}
      {comparison.regressions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              Performance Regressions
            </CardTitle>
            <CardDescription>
              Detailed analysis of performance degradations
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {comparison.regressions.map((regression, index) => (
                <div key={index} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium">{regression.message}</h4>
                    <Badge variant={getSeverityColor(regression.severity)}>
                      {regression.severity}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Metric:</span>
                      <span className="ml-2">{regression.metric}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Baseline:</span>
                      <span className="ml-2">{formatMetricValue(regression.metric, regression.baseline)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Current:</span>
                      <span className="ml-2">{formatMetricValue(regression.metric, regression.current)}</span>
                    </div>
                  </div>
                  {regression.endpoint && (
                    <div className="mt-2 text-sm">
                      <span className="text-muted-foreground">Endpoint:</span>
                      <Badge variant="outline" className="ml-2">{regression.endpoint}</Badge>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recommendations */}
      {comparison.recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recommendations</CardTitle>
            <CardDescription>
              Suggested actions based on comparison results
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {comparison.recommendations.map((recommendation, index) => (
                <li key={index} className="flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                  <span className="text-sm">{recommendation}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default TestComparison;