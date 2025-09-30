import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  PieChart, 
  Pie, 
  Cell,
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
  Clock, 
  Zap, 
  AlertCircle,
  Download,
  BarChart3,
  Activity
} from 'lucide-react';

interface TestResultsDashboardProps {
  testId: string;
  onExport?: (format: string) => void;
  onCompare?: (baselineType: string) => void;
}

interface TestAnalysis {
  performanceScore: number;
  bottlenecks: Bottleneck[];
  recommendations: Recommendation[];
  thresholdAnalysis: ThresholdAnalysis;
  trendAnalysis?: TrendAnalysis;
}

interface Bottleneck {
  type: 'latency' | 'throughput' | 'errors' | 'resource';
  severity: 'critical' | 'high' | 'medium' | 'low';
  description: string;
  affectedEndpoints: string[];
  suggestedActions: string[];
  impact: string;
}

interface Recommendation {
  category: 'performance' | 'reliability' | 'scalability' | 'configuration';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  expectedImpact: string;
  implementationEffort: 'low' | 'medium' | 'high';
}

interface ThresholdAnalysis {
  passed: number;
  failed: number;
  totalThresholds: number;
  passRate: number;
  criticalFailures: string[];
  warnings: string[];
}

interface TrendAnalysis {
  direction: 'improving' | 'degrading' | 'stable';
  confidence: number;
  keyMetrics: {
    latency: TrendMetric;
    throughput: TrendMetric;
    errorRate: TrendMetric;
  };
}

interface TrendMetric {
  trend: 'up' | 'down' | 'stable';
  changeRate: number;
  confidence: number;
}

interface TestSummary {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  avgLatency: number;
  p95Latency: number;
  p99Latency: number;
  throughput: number;
  errorRate: number;
  duration: number;
  virtualUsers: number;
}

interface EndpointResult {
  path: string;
  method: string;
  totalRequests: number;
  avgLatency: number;
  p95Latency: number;
  errorRate: number;
  throughput: number;
}

interface ChartData {
  id: string;
  type: 'line' | 'bar' | 'pie';
  title: string;
  description: string;
  data: any;
}

export const TestResultsDashboard: React.FC<TestResultsDashboardProps> = ({
  testId,
  onExport,
  onCompare
}) => {
  const [testData, setTestData] = useState<any>(null);
  const [analysis, setAnalysis] = useState<TestAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    fetchTestResults();
  }, [testId]);

  const fetchTestResults = async () => {
    try {
      setLoading(true);
      const [testResponse, analysisResponse] = await Promise.all([
        fetch(`/api/v1/tests/${testId}/results`),
        fetch(`/api/v1/analysis/${testId}`)
      ]);

      if (!testResponse.ok || !analysisResponse.ok) {
        throw new Error('Failed to fetch test results');
      }

      const testData = await testResponse.json();
      const analysisData = await analysisResponse.json();

      setTestData(testData.data);
      setAnalysis(analysisData.data.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-600';
    if (score >= 80) return 'text-blue-600';
    if (score >= 70) return 'text-yellow-600';
    if (score >= 60) return 'text-orange-600';
    return 'text-red-600';
  };

  const getScoreStatus = (score: number) => {
    if (score >= 90) return 'excellent';
    if (score >= 80) return 'good';
    if (score >= 70) return 'fair';
    if (score >= 60) return 'poor';
    return 'critical';
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'destructive';
      case 'high': return 'destructive';
      case 'medium': return 'default';
      case 'low': return 'secondary';
      default: return 'default';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'destructive';
      case 'medium': return 'default';
      case 'low': return 'secondary';
      default: return 'default';
    }
  };

  const formatLatency = (ms: number) => {
    if (ms < 1000) return `${Math.round(ms)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const formatThroughput = (rps: number) => {
    if (rps >= 1000) return `${(rps / 1000).toFixed(1)}k req/s`;
    return `${rps.toFixed(1)} req/s`;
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

  if (!testData || !analysis) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>No test data available</AlertDescription>
      </Alert>
    );
  }

  const summary: TestSummary = testData.testRun.results.summary;
  const endpointResults: EndpointResult[] = testData.testRun.results.endpointResults;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold">Test Results</h1>
          <p className="text-muted-foreground">
            Test ID: {testId} • {testData.testRun.environment}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => onCompare?.('last')}>
            <BarChart3 className="h-4 w-4 mr-2" />
            Compare
          </Button>
          <Button variant="outline" onClick={() => onExport?.('csv')}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Performance Score */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Performance Score
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className={`text-4xl font-bold ${getScoreColor(analysis.performanceScore)}`}>
              {analysis.performanceScore}/100
            </div>
            <div className="flex-1">
              <Progress value={analysis.performanceScore} className="h-3" />
              <p className="text-sm text-muted-foreground mt-1">
                Status: {getScoreStatus(analysis.performanceScore)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.totalRequests.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              {summary.successfulRequests.toLocaleString()} successful
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-1">
              <Clock className="h-4 w-4" />
              Avg Latency
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatLatency(summary.avgLatency)}</div>
            <p className="text-xs text-muted-foreground">
              P95: {formatLatency(summary.p95Latency)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-1">
              <Zap className="h-4 w-4" />
              Throughput
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatThroughput(summary.throughput)}</div>
            <p className="text-xs text-muted-foreground">
              {summary.virtualUsers} virtual users
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-1">
              <AlertTriangle className="h-4 w-4" />
              Error Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${summary.errorRate > 5 ? 'text-red-600' : 'text-green-600'}`}>
              {summary.errorRate.toFixed(2)}%
            </div>
            <p className="text-xs text-muted-foreground">
              {summary.failedRequests} failed requests
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="endpoints">Endpoints</TabsTrigger>
          <TabsTrigger value="bottlenecks">Bottlenecks</TabsTrigger>
          <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
          <TabsTrigger value="trends">Trends</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Latency Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Latency Distribution</CardTitle>
                <CardDescription>Response time distribution across requests</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={Object.entries(testData.testRun.results.metrics.latencyDistribution).map(([range, count]) => ({
                    range,
                    count
                  }))}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="range" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Throughput Over Time */}
            <Card>
              <CardHeader>
                <CardTitle>Throughput Over Time</CardTitle>
                <CardDescription>Request rate during the test</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={testData.testRun.results.metrics.throughputOverTime.map((point: any, index: number) => ({
                    time: index,
                    rps: point.requestsPerSecond,
                    users: point.virtualUsers
                  }))}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="time" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="rps" stroke="#3b82f6" name="Requests/sec" />
                    <Line type="monotone" dataKey="users" stroke="#10b981" name="Virtual Users" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Threshold Analysis */}
          <Card>
            <CardHeader>
              <CardTitle>Threshold Analysis</CardTitle>
              <CardDescription>Performance threshold compliance</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4 mb-4">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <span>{analysis.thresholdAnalysis.passed} Passed</span>
                </div>
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-red-600" />
                  <span>{analysis.thresholdAnalysis.failed} Failed</span>
                </div>
                <div className="ml-auto">
                  <Badge variant={analysis.thresholdAnalysis.passRate >= 80 ? 'default' : 'destructive'}>
                    {analysis.thresholdAnalysis.passRate.toFixed(1)}% Pass Rate
                  </Badge>
                </div>
              </div>
              
              {analysis.thresholdAnalysis.criticalFailures.length > 0 && (
                <Alert variant="destructive" className="mb-4">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Critical Failures:</strong>
                    <ul className="list-disc list-inside mt-1">
                      {analysis.thresholdAnalysis.criticalFailures.map((failure, index) => (
                        <li key={index}>{failure}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              {analysis.thresholdAnalysis.warnings.length > 0 && (
                <Alert className="mb-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Warnings:</strong>
                    <ul className="list-disc list-inside mt-1">
                      {analysis.thresholdAnalysis.warnings.map((warning, index) => (
                        <li key={index}>{warning}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="endpoints" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Endpoint Performance</CardTitle>
              <CardDescription>Detailed performance metrics for each endpoint</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2">Endpoint</th>
                      <th className="text-left p-2">Method</th>
                      <th className="text-right p-2">Requests</th>
                      <th className="text-right p-2">Avg Latency</th>
                      <th className="text-right p-2">P95 Latency</th>
                      <th className="text-right p-2">Throughput</th>
                      <th className="text-right p-2">Error Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {endpointResults.map((endpoint, index) => (
                      <tr key={index} className="border-b">
                        <td className="p-2 font-mono text-sm">{endpoint.path}</td>
                        <td className="p-2">
                          <Badge variant="outline">{endpoint.method}</Badge>
                        </td>
                        <td className="p-2 text-right">{endpoint.totalRequests.toLocaleString()}</td>
                        <td className="p-2 text-right">{formatLatency(endpoint.avgLatency)}</td>
                        <td className="p-2 text-right">{formatLatency(endpoint.p95Latency)}</td>
                        <td className="p-2 text-right">{formatThroughput(endpoint.throughput)}</td>
                        <td className="p-2 text-right">
                          <span className={endpoint.errorRate > 5 ? 'text-red-600' : 'text-green-600'}>
                            {endpoint.errorRate.toFixed(2)}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bottlenecks" className="space-y-6">
          {analysis.bottlenecks.length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold">No Bottlenecks Detected</h3>
                  <p className="text-muted-foreground">Your API is performing well!</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            analysis.bottlenecks.map((bottleneck, index) => (
              <Card key={index}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5" />
                      {bottleneck.type.toUpperCase()} Bottleneck
                    </CardTitle>
                    <Badge variant={getSeverityColor(bottleneck.severity)}>
                      {bottleneck.severity}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="mb-4">{bottleneck.description}</p>
                  <div className="mb-4">
                    <h4 className="font-semibold mb-2">Impact:</h4>
                    <p className="text-sm text-muted-foreground">{bottleneck.impact}</p>
                  </div>
                  <div className="mb-4">
                    <h4 className="font-semibold mb-2">Affected Endpoints:</h4>
                    <div className="flex flex-wrap gap-1">
                      {bottleneck.affectedEndpoints.map((endpoint, i) => (
                        <Badge key={i} variant="outline">{endpoint}</Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2">Suggested Actions:</h4>
                    <ul className="list-disc list-inside space-y-1">
                      {bottleneck.suggestedActions.map((action, i) => (
                        <li key={i} className="text-sm">{action}</li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="recommendations" className="space-y-6">
          {analysis.recommendations.length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold">No Recommendations</h3>
                  <p className="text-muted-foreground">Your API is optimally configured!</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            analysis.recommendations.map((rec, index) => (
              <Card key={index}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{rec.title}</CardTitle>
                    <div className="flex gap-2">
                      <Badge variant={getPriorityColor(rec.priority)}>
                        {rec.priority} priority
                      </Badge>
                      <Badge variant="outline">{rec.category}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="mb-4">{rec.description}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-semibold mb-1">Expected Impact:</h4>
                      <p className="text-sm text-muted-foreground">{rec.expectedImpact}</p>
                    </div>
                    <div>
                      <h4 className="font-semibold mb-1">Implementation Effort:</h4>
                      <Badge variant="outline">{rec.implementationEffort}</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="trends" className="space-y-6">
          {analysis.trendAnalysis ? (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    {analysis.trendAnalysis.direction === 'improving' ? (
                      <TrendingUp className="h-5 w-5 text-green-600" />
                    ) : analysis.trendAnalysis.direction === 'degrading' ? (
                      <TrendingDown className="h-5 w-5 text-red-600" />
                    ) : (
                      <Activity className="h-5 w-5 text-blue-600" />
                    )}
                    Performance Trends
                  </CardTitle>
                  <CardDescription>
                    Overall trend: {analysis.trendAnalysis.direction} 
                    (confidence: {(analysis.trendAnalysis.confidence * 100).toFixed(1)}%)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center">
                      <h4 className="font-semibold mb-2">Latency</h4>
                      <div className="flex items-center justify-center gap-1">
                        {analysis.trendAnalysis.keyMetrics.latency.trend === 'down' ? (
                          <TrendingDown className="h-4 w-4 text-green-600" />
                        ) : analysis.trendAnalysis.keyMetrics.latency.trend === 'up' ? (
                          <TrendingUp className="h-4 w-4 text-red-600" />
                        ) : (
                          <Activity className="h-4 w-4 text-blue-600" />
                        )}
                        <span className="text-sm">
                          {analysis.trendAnalysis.keyMetrics.latency.changeRate.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div className="text-center">
                      <h4 className="font-semibold mb-2">Throughput</h4>
                      <div className="flex items-center justify-center gap-1">
                        {analysis.trendAnalysis.keyMetrics.throughput.trend === 'up' ? (
                          <TrendingUp className="h-4 w-4 text-green-600" />
                        ) : analysis.trendAnalysis.keyMetrics.throughput.trend === 'down' ? (
                          <TrendingDown className="h-4 w-4 text-red-600" />
                        ) : (
                          <Activity className="h-4 w-4 text-blue-600" />
                        )}
                        <span className="text-sm">
                          {analysis.trendAnalysis.keyMetrics.throughput.changeRate.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div className="text-center">
                      <h4 className="font-semibold mb-2">Error Rate</h4>
                      <div className="flex items-center justify-center gap-1">
                        {analysis.trendAnalysis.keyMetrics.errorRate.trend === 'down' ? (
                          <TrendingDown className="h-4 w-4 text-green-600" />
                        ) : analysis.trendAnalysis.keyMetrics.errorRate.trend === 'up' ? (
                          <TrendingUp className="h-4 w-4 text-red-600" />
                        ) : (
                          <Activity className="h-4 w-4 text-blue-600" />
                        )}
                        <span className="text-sm">
                          {analysis.trendAnalysis.keyMetrics.errorRate.changeRate.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <Activity className="h-12 w-12 text-blue-600 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold">Insufficient Historical Data</h3>
                  <p className="text-muted-foreground">
                    Run more tests to see performance trends over time
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default TestResultsDashboard;