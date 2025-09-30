import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
    LoadTestConfiguration,
    LoadTestRun,
    LoadTestResults,
    LoadTestStatus,
    K6Config,
    TestSummary,
    TestMetrics,
    EndpointResult,
    ThresholdResult
} from '../types/loadTest';
import { logger } from '../utils/logger';

export class LoadTestService {
    private readonly scriptsDir: string;
    private readonly resultsDir: string;

    constructor() {
        this.scriptsDir = path.join(process.cwd(), 'temp', 'k6-scripts');
        this.resultsDir = path.join(process.cwd(), 'temp', 'k6-results');
        this.ensureDirectories();
    }

    private async ensureDirectories(): Promise<void> {
        try {
            await fs.mkdir(this.scriptsDir, { recursive: true });
            await fs.mkdir(this.resultsDir, { recursive: true });
        } catch (error) {
            logger.error('Failed to create directories:', error);
        }
    }

    async executeLoadTest(configuration: LoadTestConfiguration): Promise<LoadTestRun> {
        const testId = uuidv4();
        const testRun: LoadTestRun = {
            id: testId,
            projectId: configuration.projectId,
            environment: configuration.environment,
            configuration,
            status: 'queued',
            createdAt: new Date(),
            updatedAt: new Date()
        };

        try {
            logger.info(`Starting load test ${testId} for project ${configuration.projectId}`);

            // Generate K6 script
            const scriptPath = await this.generateK6Script(testId, configuration);

            // Update status to running
            testRun.status = 'running';
            testRun.startTime = new Date();
            testRun.updatedAt = new Date();

            // Execute K6 test
            const results = await this.runK6Test(testId, scriptPath, configuration);

            // Update test run with results
            testRun.status = 'completed';
            testRun.endTime = new Date();
            testRun.results = results;
            testRun.updatedAt = new Date();

            logger.info(`Load test ${testId} completed successfully`);

        } catch (error) {
            logger.error(`Load test ${testId} failed:`, error);
            testRun.status = 'failed';
            testRun.endTime = new Date();
            testRun.error = error instanceof Error ? error.message : 'Unknown error';
            testRun.updatedAt = new Date();
        }

        return testRun;
    }

    private async generateK6Script(testId: string, config: LoadTestConfiguration): Promise<string> {
        const scriptContent = this.buildK6Script(config);
        const scriptPath = path.join(this.scriptsDir, `${testId}.js`);

        await fs.writeFile(scriptPath, scriptContent, 'utf8');
        logger.debug(`Generated K6 script at ${scriptPath}`);

        return scriptPath;
    }

    private buildK6Script(config: LoadTestConfiguration): string {
        const k6Config = this.buildK6Config(config);

        return `
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');
const requestCount = new Counter('requests');

// Test configuration
export const options = ${JSON.stringify(k6Config, null, 2)};

// Test data
const baseUrl = '${config.baseUrl}';
const endpoints = ${JSON.stringify(config.endpoints, null, 2)};
const testOptions = ${JSON.stringify(config.options || {}, null, 2)};

export default function() {
  // Select random endpoint based on weight
  const endpoint = selectEndpoint(endpoints);
  
  const url = baseUrl + endpoint.path;
  const params = {
    headers: {
      'User-Agent': testOptions.userAgent || 'k6-load-test',
      ...testOptions.customHeaders,
      ...endpoint.headers
    },
    timeout: testOptions.timeout ? testOptions.timeout + 's' : '30s'
  };
  
  if (testOptions.authToken) {
    params.headers['Authorization'] = 'Bearer ' + testOptions.authToken;
  }

  let response;
  const startTime = Date.now();
  
  try {
    switch (endpoint.method.toUpperCase()) {
      case 'GET':
        response = http.get(url, params);
        break;
      case 'POST':
        response = http.post(url, endpoint.body ? JSON.stringify(endpoint.body) : null, params);
        break;
      case 'PUT':
        response = http.put(url, endpoint.body ? JSON.stringify(endpoint.body) : null, params);
        break;
      case 'DELETE':
        response = http.del(url, endpoint.body ? JSON.stringify(endpoint.body) : null, params);
        break;
      case 'PATCH':
        response = http.patch(url, endpoint.body ? JSON.stringify(endpoint.body) : null, params);
        break;
      default:
        response = http.get(url, params);
    }
    
    const duration = Date.now() - startTime;
    
    // Record metrics
    requestCount.add(1);
    responseTime.add(duration);
    
    // Check response
    const expectedStatus = endpoint.expectedStatus || 200;
    const success = check(response, {
      'status is expected': (r) => r.status === expectedStatus,
      'response time < 5000ms': (r) => r.timings.duration < 5000,
    });
    
    errorRate.add(!success);
    
    // Add endpoint-specific tags
    response.tags = {
      ...response.tags,
      endpoint: endpoint.path,
      method: endpoint.method
    };
    
  } catch (error) {
    logger.error('Request failed:', error);
    errorRate.add(1);
  }
  
  // Small delay between requests
  sleep(0.1);
}

function selectEndpoint(endpoints) {
  // Simple weighted selection
  const totalWeight = endpoints.reduce((sum, ep) => sum + (ep.weight || 1), 0);
  let random = Math.random() * totalWeight;
  
  for (const endpoint of endpoints) {
    random -= (endpoint.weight || 1);
    if (random <= 0) {
      return endpoint;
    }
  }
  
  return endpoints[0]; // fallback
}

export function handleSummary(data) {
  return {
    'summary.json': JSON.stringify(data, null, 2),
  };
}
`;
    }

    private buildK6Config(config: LoadTestConfiguration): K6Config {
        const k6Config: K6Config = {
            stages: [],
            thresholds: {},
            options: {
                userAgent: config.options?.userAgent || 'k6-load-test',
                timeout: config.options?.timeout ? `${config.options.timeout}s` : '30s',
                noConnectionReuse: !config.options?.keepAlive,
                maxRedirects: config.options?.maxRedirects || 10
            }
        };

        // Configure stages for ramping
        if (config.rampUpDuration && config.rampUpDuration > 0) {
            k6Config.stages?.push({
                duration: `${config.rampUpDuration}s`,
                target: config.concurrency
            });
        }

        // Main test duration
        k6Config.stages?.push({
            duration: `${config.duration}s`,
            target: config.concurrency
        });

        // Configure thresholds
        if (config.thresholds) {
            if (config.thresholds.avgLatency) {
                k6Config.thresholds!['http_req_duration'] = [`avg<${config.thresholds.avgLatency}`];
            }
            if (config.thresholds.p95Latency) {
                k6Config.thresholds!['http_req_duration'] = [
                    ...(k6Config.thresholds!['http_req_duration'] || []),
                    `p(95)<${config.thresholds.p95Latency}`
                ];
            }
            if (config.thresholds.p99Latency) {
                k6Config.thresholds!['http_req_duration'] = [
                    ...(k6Config.thresholds!['http_req_duration'] || []),
                    `p(99)<${config.thresholds.p99Latency}`
                ];
            }
            if (config.thresholds.errorRate) {
                k6Config.thresholds!['errors'] = [`rate<${config.thresholds.errorRate / 100}`];
            }
            if (config.thresholds.throughput) {
                k6Config.thresholds!['http_reqs'] = [`rate>${config.thresholds.throughput}`];
            }
        }

        return k6Config;
    }

    private async runK6Test(testId: string, scriptPath: string, config: LoadTestConfiguration): Promise<LoadTestResults> {
        const resultPath = path.join(this.resultsDir, `${testId}.json`);

        return new Promise((resolve, reject) => {
            const k6Process = spawn('k6', [
                'run',
                '--out', `json=${resultPath}`,
                '--summary-export', path.join(this.resultsDir, `${testId}-summary.json`),
                scriptPath
            ], {
                stdio: ['pipe', 'pipe', 'pipe']
            });

            let stdout = '';
            let stderr = '';

            k6Process.stdout.on('data', (data) => {
                stdout += data.toString();
                logger.debug(`K6 stdout: ${data}`);
            });

            k6Process.stderr.on('data', (data) => {
                stderr += data.toString();
                logger.debug(`K6 stderr: ${data}`);
            });

            k6Process.on('close', async (code) => {
                if (code === 0) {
                    try {
                        const results = await this.parseK6Results(testId, config);
                        resolve(results);
                    } catch (error) {
                        reject(new Error(`Failed to parse K6 results: ${error instanceof Error ? error.message : 'Unknown error'}`));
                    }
                } else {
                    reject(new Error(`K6 process exited with code ${code}. stderr: ${stderr}`));
                }
            });

            k6Process.on('error', (error) => {
                reject(new Error(`Failed to start K6 process: ${error.message}`));
            });
        });
    }

    private async parseK6Results(testId: string, config: LoadTestConfiguration): Promise<LoadTestResults> {
        const summaryPath = path.join(this.resultsDir, `${testId}-summary.json`);
        const resultPath = path.join(this.resultsDir, `${testId}.json`);

        try {
            // Read summary data
            const summaryData = JSON.parse(await fs.readFile(summaryPath, 'utf8'));

            // Parse detailed results if available
            let detailedResults = null;
            try {
                const resultData = await fs.readFile(resultPath, 'utf8');
                detailedResults = resultData.split('\n')
                    .filter(line => line.trim())
                    .map(line => JSON.parse(line));
            } catch (error) {
                logger.warn('Could not read detailed results:', error);
            }

            return this.transformK6Results(summaryData, detailedResults, config);
        } catch (error) {
            throw new Error(`Failed to read K6 results: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    private transformK6Results(summaryData: any, detailedResults: any[], config: LoadTestConfiguration): LoadTestResults {
        const metrics = summaryData.metrics;

        // Build summary
        const summary: TestSummary = {
            totalRequests: metrics.http_reqs?.count || 0,
            successfulRequests: (metrics.http_reqs?.count || 0) - (metrics.http_req_failed?.count || 0),
            failedRequests: metrics.http_req_failed?.count || 0,
            avgLatency: metrics.http_req_duration?.avg || 0,
            p95Latency: metrics.http_req_duration?.['p(95)'] || 0,
            p99Latency: metrics.http_req_duration?.['p(99)'] || 0,
            minLatency: metrics.http_req_duration?.min || 0,
            maxLatency: metrics.http_req_duration?.max || 0,
            throughput: metrics.http_reqs?.rate || 0,
            errorRate: ((metrics.http_req_failed?.count || 0) / (metrics.http_reqs?.count || 1)) * 100,
            duration: config.duration,
            virtualUsers: config.concurrency
        };

        // Build detailed metrics
        const testMetrics: TestMetrics = {
            latencyDistribution: this.buildLatencyDistribution(detailedResults),
            throughputOverTime: this.buildThroughputOverTime(detailedResults),
            errorDistribution: this.buildErrorDistribution(detailedResults),
            responseTimePercentiles: this.buildPercentiles(metrics.http_req_duration)
        };

        // Build endpoint results
        const endpointResults: EndpointResult[] = this.buildEndpointResults(detailedResults, config.endpoints);

        // Build threshold results
        const thresholdResults: ThresholdResult[] = this.buildThresholdResults(summaryData.thresholds, config.thresholds);

        return {
            summary,
            metrics: testMetrics,
            endpointResults,
            thresholdResults,
            rawResults: summaryData
        };
    }

    private buildLatencyDistribution(detailedResults: any[]): any {
        const distribution = {
            '0-10ms': 0,
            '10-50ms': 0,
            '50-100ms': 0,
            '100-500ms': 0,
            '500ms-1s': 0,
            '1s-5s': 0,
            '5s+': 0
        };

        if (!detailedResults) return distribution;

        detailedResults.forEach(result => {
            if (result.type === 'Point' && result.metric === 'http_req_duration') {
                const duration = result.data.value;
                if (duration < 10) distribution['0-10ms']++;
                else if (duration < 50) distribution['10-50ms']++;
                else if (duration < 100) distribution['50-100ms']++;
                else if (duration < 500) distribution['100-500ms']++;
                else if (duration < 1000) distribution['500ms-1s']++;
                else if (duration < 5000) distribution['1s-5s']++;
                else distribution['5s+']++;
            }
        });

        return distribution;
    }

    private buildThroughputOverTime(detailedResults: any[]): any[] {
        if (!detailedResults) return [];

        const throughputPoints: any[] = [];
        const timeWindows = new Map();

        detailedResults.forEach(result => {
            if (result.type === 'Point' && result.metric === 'http_reqs') {
                const timestamp = new Date(result.data.time);
                const windowStart = new Date(Math.floor(timestamp.getTime() / 1000) * 1000);

                if (!timeWindows.has(windowStart.getTime())) {
                    timeWindows.set(windowStart.getTime(), { requests: 0, vus: 0 });
                }

                const window = timeWindows.get(windowStart.getTime());
                window.requests++;
                window.vus = Math.max(window.vus, result.data.tags?.vu || 0);
            }
        });

        timeWindows.forEach((data, timestamp) => {
            throughputPoints.push({
                timestamp: new Date(timestamp),
                requestsPerSecond: data.requests,
                virtualUsers: data.vus
            });
        });

        return throughputPoints.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    }

    private buildErrorDistribution(detailedResults: any[]): any {
        const distribution: any = {};

        if (!detailedResults) return distribution;

        detailedResults.forEach(result => {
            if (result.type === 'Point' && result.data.tags?.status) {
                const status = result.data.tags.status;
                if (parseInt(status) >= 400) {
                    if (!distribution[status]) {
                        distribution[status] = { count: 0, percentage: 0, examples: [] };
                    }
                    distribution[status].count++;

                    if (distribution[status].examples.length < 5 && result.data.tags?.url) {
                        distribution[status].examples.push(result.data.tags.url);
                    }
                }
            }
        });

        // Calculate percentages
        const totalErrors = Object.values(distribution).reduce((sum: number, error: any) => sum + error.count, 0);
        Object.values(distribution).forEach((error: any) => {
            error.percentage = (error.count / totalErrors) * 100;
        });

        return distribution;
    }

    private buildPercentiles(durationMetric: any): any[] {
        if (!durationMetric) return [];

        const percentiles = [50, 75, 90, 95, 99, 99.9];
        return percentiles.map(p => ({
            percentile: p,
            latency: durationMetric[`p(${p})`] || 0
        }));
    }

    private buildEndpointResults(detailedResults: any[], endpoints: any[]): EndpointResult[] {
        const endpointStats = new Map();

        // Initialize endpoint stats
        endpoints.forEach(endpoint => {
            const key = `${endpoint.method}:${endpoint.path}`;
            endpointStats.set(key, {
                path: endpoint.path,
                method: endpoint.method,
                totalRequests: 0,
                successfulRequests: 0,
                failedRequests: 0,
                latencies: [],
                statusCodes: new Map()
            });
        });

        // Process detailed results
        if (detailedResults) {
            detailedResults.forEach(result => {
                if (result.type === 'Point' && result.data.tags?.endpoint && result.data.tags?.method) {
                    const key = `${result.data.tags.method}:${result.data.tags.endpoint}`;
                    const stats = endpointStats.get(key);

                    if (stats) {
                        if (result.metric === 'http_reqs') {
                            stats.totalRequests++;
                            const status = parseInt(result.data.tags.status || '200');

                            if (status < 400) {
                                stats.successfulRequests++;
                            } else {
                                stats.failedRequests++;
                            }

                            const statusCount = stats.statusCodes.get(status) || 0;
                            stats.statusCodes.set(status, statusCount + 1);
                        } else if (result.metric === 'http_req_duration') {
                            stats.latencies.push(result.data.value);
                        }
                    }
                }
            });
        }

        // Transform to final format
        return Array.from(endpointStats.values()).map(stats => {
            const sortedLatencies = stats.latencies.sort((a: number, b: number) => a - b);
            const statusCodeDistribution: Record<number, number> = {};
            stats.statusCodes.forEach((count: number, status: number) => {
                statusCodeDistribution[status] = count;
            });

            return {
                path: stats.path,
                method: stats.method,
                totalRequests: stats.totalRequests,
                successfulRequests: stats.successfulRequests,
                failedRequests: stats.failedRequests,
                avgLatency: sortedLatencies.length > 0 ?
                    sortedLatencies.reduce((sum: number, lat: number) => sum + lat, 0) / sortedLatencies.length : 0,
                p95Latency: sortedLatencies.length > 0 ?
                    sortedLatencies[Math.floor(sortedLatencies.length * 0.95)] : 0,
                p99Latency: sortedLatencies.length > 0 ?
                    sortedLatencies[Math.floor(sortedLatencies.length * 0.99)] : 0,
                throughput: stats.totalRequests / (stats.totalRequests > 0 ? 1 : 1), // Simplified
                errorRate: stats.totalRequests > 0 ? (stats.failedRequests / stats.totalRequests) * 100 : 0,
                statusCodeDistribution
            };
        });
    }

    private buildThresholdResults(k6Thresholds: any, configThresholds: any): ThresholdResult[] {
        const results: ThresholdResult[] = [];

        if (!k6Thresholds || !configThresholds) return results;

        Object.entries(k6Thresholds).forEach(([metric, thresholdData]: [string, any]) => {
            if (thresholdData.thresholds) {
                thresholdData.thresholds.forEach((threshold: any) => {
                    results.push({
                        metric,
                        threshold: threshold.threshold,
                        actual: threshold.value,
                        passed: !threshold.failed,
                        description: threshold.source
                    });
                });
            }
        });

        return results;
    }

    async cancelLoadTest(testId: string): Promise<boolean> {
        // Implementation would depend on how we track running processes
        // For now, return true as a placeholder
        logger.info(`Cancelling load test ${testId}`);
        return true;
    }

    async getLoadTestStatus(testId: string): Promise<LoadTestStatus> {
        // Implementation would depend on how we store test status
        // For now, return 'completed' as a placeholder
        return 'completed';
    }

    async cleanupTestFiles(testId: string): Promise<void> {
        try {
            const scriptPath = path.join(this.scriptsDir, `${testId}.js`);
            const resultPath = path.join(this.resultsDir, `${testId}.json`);
            const summaryPath = path.join(this.resultsDir, `${testId}-summary.json`);

            await Promise.allSettled([
                fs.unlink(scriptPath),
                fs.unlink(resultPath),
                fs.unlink(summaryPath)
            ]);

            logger.debug(`Cleaned up test files for ${testId}`);
        } catch (error) {
            logger.warn(`Failed to cleanup test files for ${testId}:`, error);
        }
    }
}