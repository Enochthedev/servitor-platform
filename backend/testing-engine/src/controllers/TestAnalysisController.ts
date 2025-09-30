import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { TestAnalysisService } from '../services/TestAnalysisService';
import { TestQueueService } from '../services/TestQueueService';
import { logger } from '../utils/logger';

const CompareTestsRequestSchema = z.object({
    baselineTestId: z.string().min(1, 'Baseline test ID is required'),
    currentTestId: z.string().min(1, 'Current test ID is required')
});

export class TestAnalysisController {
    private analysisService: TestAnalysisService;
    private queueService: TestQueueService;

    constructor() {
        this.analysisService = new TestAnalysisService();
        this.queueService = new TestQueueService();
    }

    async analyzeTestResults(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { testId } = request.params as { testId: string };

            if (!testId) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test ID is required'
                });
            }

            logger.info(`Analyzing test results for ${testId}`);

            // Get test results
            const testRun = await this.queueService.getTestResult(testId);

            if (!testRun) {
                return reply.status(404).send({
                    success: false,
                    error: 'Test not found',
                    message: `No test found with ID ${testId}`
                });
            }

            if (!testRun.results) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test results not available',
                    message: 'Test has not completed or results are not available'
                });
            }

            // Perform analysis
            const analysis = await this.analysisService.analyzeTestResults(testRun);

            return reply.status(200).send({
                success: true,
                data: {
                    testId,
                    analysis,
                    testRun: {
                        id: testRun.id,
                        projectId: testRun.projectId,
                        environment: testRun.environment,
                        status: testRun.status,
                        startTime: testRun.startTime,
                        endTime: testRun.endTime,
                        configuration: {
                            duration: testRun.configuration.duration,
                            concurrency: testRun.configuration.concurrency,
                            endpoints: testRun.configuration.endpoints.length
                        }
                    }
                },
                meta: {
                    analyzedAt: new Date().toISOString()
                }
            });

        } catch (error) {
            logger.error('Error analyzing test results:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to analyze test results',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async compareTestResults(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { baselineTestId, currentTestId } = CompareTestsRequestSchema.parse(request.body);

            logger.info(`Comparing test results: ${baselineTestId} vs ${currentTestId}`);

            // Get both test results
            const [baselineTest, currentTest] = await Promise.all([
                this.queueService.getTestResult(baselineTestId),
                this.queueService.getTestResult(currentTestId)
            ]);

            if (!baselineTest) {
                return reply.status(404).send({
                    success: false,
                    error: 'Baseline test not found',
                    message: `No test found with ID ${baselineTestId}`
                });
            }

            if (!currentTest) {
                return reply.status(404).send({
                    success: false,
                    error: 'Current test not found',
                    message: `No test found with ID ${currentTestId}`
                });
            }

            if (!baselineTest.results || !currentTest.results) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test results not available',
                    message: 'Both tests must have completed results for comparison'
                });
            }

            // Perform comparison
            const comparison = await this.analysisService.compareTestResults(baselineTest, currentTest);

            return reply.status(200).send({
                success: true,
                data: comparison,
                meta: {
                    comparedAt: new Date().toISOString()
                }
            });

        } catch (error) {
            logger.error('Error comparing test results:', error);

            if (error instanceof z.ZodError) {
                return reply.status(400).send({
                    success: false,
                    error: 'Validation error',
                    details: error.errors
                });
            }

            return reply.status(500).send({
                success: false,
                error: 'Failed to compare test results',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async generateTestReport(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { testId } = request.params as { testId: string };
            const { includeComparison } = request.query as { includeComparison?: string };

            if (!testId) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test ID is required'
                });
            }

            logger.info(`Generating test report for ${testId}`);

            // Get test results
            const testRun = await this.queueService.getTestResult(testId);

            if (!testRun) {
                return reply.status(404).send({
                    success: false,
                    error: 'Test not found',
                    message: `No test found with ID ${testId}`
                });
            }

            if (!testRun.results) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test results not available',
                    message: 'Test has not completed or results are not available'
                });
            }

            // Get comparison test if requested
            let comparisonTest = null;
            if (includeComparison) {
                comparisonTest = await this.queueService.getTestResult(includeComparison);
                if (!comparisonTest || !comparisonTest.results) {
                    logger.warn(`Comparison test ${includeComparison} not found or incomplete`);
                }
            }

            // Generate report
            const report = await this.analysisService.generateTestReport(testRun, comparisonTest || undefined);

            return reply.status(200).send({
                success: true,
                data: report,
                meta: {
                    generatedAt: new Date().toISOString()
                }
            });

        } catch (error) {
            logger.error('Error generating test report:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to generate test report',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async getTestVisualizations(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { testId } = request.params as { testId: string };

            if (!testId) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test ID is required'
                });
            }

            logger.info(`Getting visualizations for test ${testId}`);

            // Get test results
            const testRun = await this.queueService.getTestResult(testId);

            if (!testRun) {
                return reply.status(404).send({
                    success: false,
                    error: 'Test not found',
                    message: `No test found with ID ${testId}`
                });
            }

            if (!testRun.results) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test results not available',
                    message: 'Test has not completed or results are not available'
                });
            }

            // Generate report to get visualizations
            const report = await this.analysisService.generateTestReport(testRun);

            return reply.status(200).send({
                success: true,
                data: {
                    testId,
                    visualizations: report.visualizations
                },
                meta: {
                    generatedAt: new Date().toISOString()
                }
            });

        } catch (error) {
            logger.error('Error getting test visualizations:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to get test visualizations',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async compareWithHistorical(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { testId } = request.params as { testId: string };
            const { baselineType = 'last' } = request.query as { baselineType?: 'last' | 'best' | 'average' };

            if (!testId) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test ID is required'
                });
            }

            logger.info(`Comparing test ${testId} with historical baseline (${baselineType})`);

            // Get current test results
            const testRun = await this.queueService.getTestResult(testId);

            if (!testRun) {
                return reply.status(404).send({
                    success: false,
                    error: 'Test not found',
                    message: `No test found with ID ${testId}`
                });
            }

            if (!testRun.results) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test results not available',
                    message: 'Test has not completed or results are not available'
                });
            }

            // Perform historical comparison
            const comparison = await this.analysisService.compareWithHistoricalBaseline(testRun, baselineType);

            if (!comparison) {
                return reply.status(404).send({
                    success: false,
                    error: 'No historical data available',
                    message: 'No historical test results found for comparison'
                });
            }

            return reply.status(200).send({
                success: true,
                data: comparison,
                meta: {
                    comparedAt: new Date().toISOString(),
                    baselineType
                }
            });

        } catch (error) {
            logger.error('Error comparing with historical baseline:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to compare with historical baseline',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async getPerformanceTrends(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { projectId, environment } = request.params as { projectId: string; environment: string };
            const { limit = '10' } = request.query as { limit?: string };

            if (!projectId || !environment) {
                return reply.status(400).send({
                    success: false,
                    error: 'Project ID and environment are required'
                });
            }

            logger.info(`Getting performance trends for project ${projectId}, environment ${environment}`);

            // This would typically query historical test data from database
            // For now, return a placeholder response
            const trends = {
                projectId,
                environment,
                timeRange: {
                    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
                    end: new Date()
                },
                metrics: {
                    latency: {
                        trend: 'improving',
                        changeRate: -5.2,
                        confidence: 0.85,
                        dataPoints: []
                    },
                    throughput: {
                        trend: 'stable',
                        changeRate: 1.1,
                        confidence: 0.72,
                        dataPoints: []
                    },
                    errorRate: {
                        trend: 'improving',
                        changeRate: -12.3,
                        confidence: 0.91,
                        dataPoints: []
                    }
                },
                summary: {
                    totalTests: parseInt(limit),
                    overallTrend: 'improving',
                    significantChanges: [
                        'Error rate decreased by 12.3% over the last 30 days',
                        'Average latency improved by 5.2%',
                        'Throughput remained stable with minor fluctuations'
                    ]
                }
            };

            return reply.status(200).send({
                success: true,
                data: trends,
                meta: {
                    generatedAt: new Date().toISOString(),
                    limit: parseInt(limit)
                }
            });

        } catch (error) {
            logger.error('Error getting performance trends:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to get performance trends',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    async exportTestReport(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { testId, format } = request.params as { testId: string; format: string };

            if (!testId) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test ID is required'
                });
            }

            if (!['pdf', 'html', 'json', 'csv'].includes(format)) {
                return reply.status(400).send({
                    success: false,
                    error: 'Invalid export format',
                    message: 'Supported formats: pdf, html, json, csv'
                });
            }

            logger.info(`Exporting test report for ${testId} in ${format} format`);

            // Get test results
            const testRun = await this.queueService.getTestResult(testId);

            if (!testRun) {
                return reply.status(404).send({
                    success: false,
                    error: 'Test not found',
                    message: `No test found with ID ${testId}`
                });
            }

            if (!testRun.results) {
                return reply.status(400).send({
                    success: false,
                    error: 'Test results not available',
                    message: 'Test has not completed or results are not available'
                });
            }

            // Generate report
            const report = await this.analysisService.generateTestReport(testRun);

            // Handle different export formats
            switch (format) {
                case 'json':
                    reply.header('Content-Type', 'application/json');
                    reply.header('Content-Disposition', `attachment; filename="test-report-${testId}.json"`);
                    return reply.send(JSON.stringify(report, null, 2));

                case 'csv':
                    const csvData = this.analysisService.generateAdvancedCSVReport(report);
                    reply.header('Content-Type', 'text/csv');
                    reply.header('Content-Disposition', `attachment; filename="test-report-${testId}.csv"`);
                    return reply.send(csvData);

                case 'html':
                    const htmlData = this.generateHTMLReport(report);
                    reply.header('Content-Type', 'text/html');
                    reply.header('Content-Disposition', `attachment; filename="test-report-${testId}.html"`);
                    return reply.send(htmlData);

                case 'pdf':
                    // For PDF generation, you would typically use a library like puppeteer or pdfkit
                    // For now, return a placeholder response
                    return reply.status(501).send({
                        success: false,
                        error: 'PDF export not implemented',
                        message: 'PDF export functionality is not yet available'
                    });

                default:
                    return reply.status(400).send({
                        success: false,
                        error: 'Unsupported export format'
                    });
            }

        } catch (error) {
            logger.error('Error exporting test report:', error);

            return reply.status(500).send({
                success: false,
                error: 'Failed to export test report',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    private generateCSVReport(report: any): string {
        const lines: string[] = [];

        // Header
        lines.push('Test Report Export');
        lines.push(`Test ID,${report.testRun.id}`);
        lines.push(`Project ID,${report.testRun.projectId}`);
        lines.push(`Environment,${report.testRun.environment}`);
        lines.push(`Status,${report.testRun.status}`);
        lines.push('');

        // Summary metrics
        lines.push('Summary Metrics');
        lines.push('Metric,Value,Unit');
        const summary = report.testRun.results.summary;
        lines.push(`Total Requests,${summary.totalRequests},requests`);
        lines.push(`Successful Requests,${summary.successfulRequests},requests`);
        lines.push(`Failed Requests,${summary.failedRequests},requests`);
        lines.push(`Average Latency,${summary.avgLatency.toFixed(2)},ms`);
        lines.push(`P95 Latency,${summary.p95Latency.toFixed(2)},ms`);
        lines.push(`P99 Latency,${summary.p99Latency.toFixed(2)},ms`);
        lines.push(`Throughput,${summary.throughput.toFixed(2)},req/s`);
        lines.push(`Error Rate,${summary.errorRate.toFixed(2)},%`);
        lines.push('');

        // Endpoint results
        lines.push('Endpoint Results');
        lines.push('Path,Method,Total Requests,Avg Latency (ms),P95 Latency (ms),Error Rate (%),Throughput (req/s)');
        report.testRun.results.endpointResults.forEach((endpoint: any) => {
            lines.push([
                endpoint.path,
                endpoint.method,
                endpoint.totalRequests,
                endpoint.avgLatency.toFixed(2),
                endpoint.p95Latency.toFixed(2),
                endpoint.errorRate.toFixed(2),
                endpoint.throughput.toFixed(2)
            ].join(','));
        });

        return lines.join('\n');
    }

    private generateHTMLReport(report: any): string {
        const testRun = report.testRun;
        const analysis = report.analysis;
        const summary = testRun.results.summary;

        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Load Test Report - ${testRun.id}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .metric-card { display: inline-block; background: white; border: 1px solid #dee2e6; border-radius: 8px; padding: 15px; margin: 10px; min-width: 150px; }
        .metric-value { font-size: 24px; font-weight: bold; color: #007bff; }
        .metric-label { font-size: 12px; color: #6c757d; text-transform: uppercase; }
        .section { margin: 20px 0; }
        .section h2 { color: #343a40; border-bottom: 2px solid #007bff; padding-bottom: 5px; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; }
        th, td { border: 1px solid #dee2e6; padding: 8px; text-align: left; }
        th { background: #f8f9fa; }
        .status-good { color: #28a745; }
        .status-warning { color: #ffc107; }
        .status-critical { color: #dc3545; }
        .bottleneck { background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 4px; padding: 10px; margin: 10px 0; }
        .recommendation { background: #d1ecf1; border: 1px solid #bee5eb; border-radius: 4px; padding: 10px; margin: 10px 0; }
    </style>
</head>
<body>
    <div class="header">
        <h1>Load Test Report</h1>
        <p><strong>Test ID:</strong> ${testRun.id}</p>
        <p><strong>Project:</strong> ${testRun.projectId}</p>
        <p><strong>Environment:</strong> ${testRun.environment}</p>
        <p><strong>Status:</strong> ${testRun.status}</p>
        <p><strong>Duration:</strong> ${testRun.configuration.duration}s with ${testRun.configuration.concurrency} virtual users</p>
        <p><strong>Performance Score:</strong> <span class="metric-value">${analysis.performanceScore}/100</span></p>
    </div>

    <div class="section">
        <h2>Summary Metrics</h2>
        <div class="metric-card">
            <div class="metric-value">${summary.totalRequests.toLocaleString()}</div>
            <div class="metric-label">Total Requests</div>
        </div>
        <div class="metric-card">
            <div class="metric-value">${Math.round(summary.avgLatency)}ms</div>
            <div class="metric-label">Avg Latency</div>
        </div>
        <div class="metric-card">
            <div class="metric-value">${Math.round(summary.p95Latency)}ms</div>
            <div class="metric-label">P95 Latency</div>
        </div>
        <div class="metric-card">
            <div class="metric-value">${summary.throughput.toFixed(1)}</div>
            <div class="metric-label">Throughput (req/s)</div>
        </div>
        <div class="metric-card">
            <div class="metric-value">${summary.errorRate.toFixed(2)}%</div>
            <div class="metric-label">Error Rate</div>
        </div>
    </div>

    <div class="section">
        <h2>Endpoint Performance</h2>
        <table>
            <thead>
                <tr>
                    <th>Endpoint</th>
                    <th>Method</th>
                    <th>Requests</th>
                    <th>Avg Latency (ms)</th>
                    <th>P95 Latency (ms)</th>
                    <th>Error Rate (%)</th>
                    <th>Throughput (req/s)</th>
                </tr>
            </thead>
            <tbody>
                ${testRun.results.endpointResults.map((endpoint: any) => `
                    <tr>
                        <td>${endpoint.path}</td>
                        <td>${endpoint.method}</td>
                        <td>${endpoint.totalRequests}</td>
                        <td>${Math.round(endpoint.avgLatency)}</td>
                        <td>${Math.round(endpoint.p95Latency)}</td>
                        <td>${endpoint.errorRate.toFixed(2)}</td>
                        <td>${endpoint.throughput.toFixed(2)}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    </div>

    ${analysis.bottlenecks.length > 0 ? `
    <div class="section">
        <h2>Bottlenecks</h2>
        ${analysis.bottlenecks.map((bottleneck: any) => `
            <div class="bottleneck">
                <h4>${bottleneck.type.toUpperCase()} - ${bottleneck.severity.toUpperCase()}</h4>
                <p>${bottleneck.description}</p>
                <p><strong>Impact:</strong> ${bottleneck.impact}</p>
                <p><strong>Suggested Actions:</strong></p>
                <ul>
                    ${bottleneck.suggestedActions.map((action: string) => `<li>${action}</li>`).join('')}
                </ul>
            </div>
        `).join('')}
    </div>
    ` : ''}

    ${analysis.recommendations.length > 0 ? `
    <div class="section">
        <h2>Recommendations</h2>
        ${analysis.recommendations.map((rec: any) => `
            <div class="recommendation">
                <h4>${rec.title} (${rec.priority.toUpperCase()} Priority)</h4>
                <p>${rec.description}</p>
                <p><strong>Expected Impact:</strong> ${rec.expectedImpact}</p>
                <p><strong>Implementation Effort:</strong> ${rec.implementationEffort}</p>
            </div>
        `).join('')}
    </div>
    ` : ''}

    <div class="section">
        <h2>Threshold Analysis</h2>
        <p><strong>Pass Rate:</strong> ${analysis.thresholdAnalysis.passRate.toFixed(1)}% (${analysis.thresholdAnalysis.passed}/${analysis.thresholdAnalysis.totalThresholds})</p>
        ${analysis.thresholdAnalysis.criticalFailures.length > 0 ? `
            <p><strong>Critical Failures:</strong></p>
            <ul>
                ${analysis.thresholdAnalysis.criticalFailures.map((failure: string) => `<li class="status-critical">${failure}</li>`).join('')}
            </ul>
        ` : ''}
        ${analysis.thresholdAnalysis.warnings.length > 0 ? `
            <p><strong>Warnings:</strong></p>
            <ul>
                ${analysis.thresholdAnalysis.warnings.map((warning: string) => `<li class="status-warning">${warning}</li>`).join('')}
            </ul>
        ` : ''}
    </div>

    <div class="section">
        <p><em>Report generated on ${new Date().toISOString()}</em></p>
    </div>
</body>
</html>
    `;
    }
}