import { TestAnalysisController } from '../../controllers/TestAnalysisController';
import { TestAnalysisService } from '../../services/TestAnalysisService';
import { TestQueueService } from '../../services/TestQueueService';

// Mock the services
jest.mock('../../services/TestAnalysisService');
jest.mock('../../services/TestQueueService');

describe('TestAnalysisController', () => {
    let controller: TestAnalysisController;
    let mockAnalysisService: jest.Mocked<TestAnalysisService>;
    let mockQueueService: jest.Mocked<TestQueueService>;
    let mockRequest: any;
    let mockReply: any;

    beforeEach(() => {
        controller = new TestAnalysisController();
        mockAnalysisService = (controller as any).analysisService;
        mockQueueService = (controller as any).queueService;

        mockRequest = {
            params: {},
            body: {},
            query: {}
        };

        mockReply = {
            status: jest.fn().mockReturnThis(),
            send: jest.fn().mockReturnThis(),
            header: jest.fn().mockReturnThis()
        };
    });

    describe('analyzeTestResults', () => {
        it('should analyze test results successfully', async () => {
            const testId = 'test-123';
            const mockTestRun = {
                id: testId,
                projectId: 'project-123',
                environment: 'staging',
                status: 'completed',
                startTime: new Date(),
                endTime: new Date(),
                configuration: {
                    duration: 60,
                    concurrency: 10,
                    endpoints: [{ path: '/api/test', method: 'GET' }]
                },
                results: {
                    summary: {
                        totalRequests: 1000,
                        avgLatency: 250,
                        throughput: 100,
                        errorRate: 2.5
                    }
                }
            };

            const mockAnalysis = {
                performanceScore: 85,
                bottlenecks: [],
                recommendations: [],
                thresholdAnalysis: {
                    passed: 8,
                    failed: 2,
                    totalThresholds: 10,
                    passRate: 80
                }
            };

            mockRequest.params = { testId };
            mockQueueService.getTestResult.mockResolvedValue(mockTestRun);
            mockAnalysisService.analyzeTestResults.mockResolvedValue(mockAnalysis);

            await controller.analyzeTestResults(mockRequest, mockReply);

            expect(mockQueueService.getTestResult).toHaveBeenCalledWith(testId);
            expect(mockAnalysisService.analyzeTestResults).toHaveBeenCalledWith(mockTestRun);
            expect(mockReply.status).toHaveBeenCalledWith(200);
            expect(mockReply.send).toHaveBeenCalledWith({
                success: true,
                data: {
                    testId,
                    analysis: mockAnalysis,
                    testRun: expect.objectContaining({
                        id: testId,
                        projectId: 'project-123',
                        environment: 'staging',
                        status: 'completed'
                    })
                },
                meta: {
                    analyzedAt: expect.any(String)
                }
            });
        });

        it('should return 404 when test not found', async () => {
            const testId = 'nonexistent-test';
            mockRequest.params = { testId };
            mockQueueService.getTestResult.mockResolvedValue(null);

            await controller.analyzeTestResults(mockRequest, mockReply);

            expect(mockReply.status).toHaveBeenCalledWith(404);
            expect(mockReply.send).toHaveBeenCalledWith({
                success: false,
                error: 'Test not found',
                message: `No test found with ID ${testId}`
            });
        });

        it('should return 400 when test results not available', async () => {
            const testId = 'test-123';
            const mockTestRun = {
                id: testId,
                results: null
            };

            mockRequest.params = { testId };
            mockQueueService.getTestResult.mockResolvedValue(mockTestRun);

            await controller.analyzeTestResults(mockRequest, mockReply);

            expect(mockReply.status).toHaveBeenCalledWith(400);
            expect(mockReply.send).toHaveBeenCalledWith({
                success: false,
                error: 'Test results not available',
                message: 'Test has not completed or results are not available'
            });
        });
    });

    describe('compareWithHistorical', () => {
        it('should compare with historical baseline successfully', async () => {
            const testId = 'test-123';
            const mockTestRun = {
                id: testId,
                projectId: 'project-123',
                environment: 'staging',
                configuration: { duration: 60, concurrency: 10, endpoints: [] },
                results: { summary: {} }
            };

            const mockComparison = {
                baseline: { id: 'baseline-test' },
                current: mockTestRun,
                comparison: {
                    summary: {},
                    endpoints: [],
                    recommendations: [],
                    regressions: [],
                    improvements: []
                }
            };

            mockRequest.params = { testId };
            mockRequest.query = { baselineType: 'last' };
            mockQueueService.getTestResult.mockResolvedValue(mockTestRun);
            mockAnalysisService.compareWithHistoricalBaseline.mockResolvedValue(mockComparison);

            await controller.compareWithHistorical(mockRequest, mockReply);

            expect(mockQueueService.getTestResult).toHaveBeenCalledWith(testId);
            expect(mockAnalysisService.compareWithHistoricalBaseline).toHaveBeenCalledWith(mockTestRun, 'last');
            expect(mockReply.status).toHaveBeenCalledWith(200);
            expect(mockReply.send).toHaveBeenCalledWith({
                success: true,
                data: mockComparison,
                meta: {
                    comparedAt: expect.any(String),
                    baselineType: 'last'
                }
            });
        });

        it('should return 404 when no historical data available', async () => {
            const testId = 'test-123';
            const mockTestRun = {
                id: testId,
                configuration: { duration: 60, concurrency: 10, endpoints: [] },
                results: { summary: {} }
            };

            mockRequest.params = { testId };
            mockRequest.query = { baselineType: 'last' };
            mockQueueService.getTestResult.mockResolvedValue(mockTestRun);
            mockAnalysisService.compareWithHistoricalBaseline.mockResolvedValue(null);

            await controller.compareWithHistorical(mockRequest, mockReply);

            expect(mockReply.status).toHaveBeenCalledWith(404);
            expect(mockReply.send).toHaveBeenCalledWith({
                success: false,
                error: 'No historical data available',
                message: 'No historical test results found for comparison'
            });
        });
    });

    describe('exportTestReport', () => {
        it('should export test report as CSV', async () => {
            const testId = 'test-123';
            const format = 'csv';
            const mockTestRun = {
                id: testId,
                configuration: { duration: 60, concurrency: 10, endpoints: [] },
                results: { summary: {} }
            };

            const mockReport = {
                testRun: mockTestRun,
                analysis: {},
                visualizations: {},
                exportFormats: []
            };

            const mockCSVData = 'test,data\n1,2';

            mockRequest.params = { testId, format };
            mockQueueService.getTestResult.mockResolvedValue(mockTestRun);
            mockAnalysisService.generateTestReport.mockResolvedValue(mockReport);
            mockAnalysisService.generateAdvancedCSVReport.mockReturnValue(mockCSVData);

            await controller.exportTestReport(mockRequest, mockReply);

            expect(mockAnalysisService.generateAdvancedCSVReport).toHaveBeenCalledWith(mockReport);
            expect(mockReply.send).toHaveBeenCalledWith(mockCSVData);
        });

        it('should return 400 for invalid format', async () => {
            const testId = 'test-123';
            const format = 'invalid';

            mockRequest.params = { testId, format };

            await controller.exportTestReport(mockRequest, mockReply);

            expect(mockReply.status).toHaveBeenCalledWith(400);
            expect(mockReply.send).toHaveBeenCalledWith({
                success: false,
                error: 'Invalid export format',
                message: 'Supported formats: pdf, html, json, csv'
            });
        });
    });
});