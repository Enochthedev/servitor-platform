import { FastifyInstance } from 'fastify';
import { TestAnalysisController } from '../controllers/TestAnalysisController';

export async function analysisRoutes(fastify: FastifyInstance) {
    const controller = new TestAnalysisController();

    // Analyze test results
    fastify.get('/analyze/:testId', {
        schema: {
            description: 'Analyze load test results and provide insights',
            tags: ['Test Analysis'],
            params: {
                type: 'object',
                required: ['testId'],
                properties: {
                    testId: {
                        type: 'string',
                        description: 'Test ID to analyze'
                    }
                }
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                testId: { type: 'string' },
                                analysis: {
                                    type: 'object',
                                    properties: {
                                        performanceScore: { type: 'number' },
                                        bottlenecks: { type: 'array' },
                                        recommendations: { type: 'array' },
                                        thresholdAnalysis: { type: 'object' }
                                    }
                                },
                                testRun: { type: 'object' }
                            }
                        },
                        meta: {
                            type: 'object',
                            properties: {
                                analyzedAt: { type: 'string' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.analyzeTestResults.bind(controller));

    // Compare test results
    fastify.post('/compare', {
        schema: {
            description: 'Compare two load test results',
            tags: ['Test Analysis'],
            body: {
                type: 'object',
                required: ['baselineTestId', 'currentTestId'],
                properties: {
                    baselineTestId: {
                        type: 'string',
                        description: 'ID of the baseline test'
                    },
                    currentTestId: {
                        type: 'string',
                        description: 'ID of the current test to compare against baseline'
                    }
                }
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                baseline: { type: 'object' },
                                current: { type: 'object' },
                                comparison: {
                                    type: 'object',
                                    properties: {
                                        summary: { type: 'object' },
                                        endpoints: { type: 'array' },
                                        recommendations: { type: 'array' },
                                        regressions: { type: 'array' },
                                        improvements: { type: 'array' }
                                    }
                                }
                            }
                        },
                        meta: {
                            type: 'object',
                            properties: {
                                comparedAt: { type: 'string' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.compareTestResults.bind(controller));

    // Generate comprehensive test report
    fastify.get('/report/:testId', {
        schema: {
            description: 'Generate a comprehensive test report with analysis and visualizations',
            tags: ['Test Analysis'],
            params: {
                type: 'object',
                required: ['testId'],
                properties: {
                    testId: {
                        type: 'string',
                        description: 'Test ID to generate report for'
                    }
                }
            },
            querystring: {
                type: 'object',
                properties: {
                    includeComparison: {
                        type: 'string',
                        description: 'Test ID to compare against (optional)'
                    }
                }
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                testRun: { type: 'object' },
                                analysis: { type: 'object' },
                                visualizations: {
                                    type: 'object',
                                    properties: {
                                        charts: { type: 'array' },
                                        tables: { type: 'array' },
                                        metrics: { type: 'array' }
                                    }
                                },
                                exportFormats: { type: 'array' }
                            }
                        },
                        meta: {
                            type: 'object',
                            properties: {
                                generatedAt: { type: 'string' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.generateTestReport.bind(controller));

    // Get test visualizations
    fastify.get('/visualizations/:testId', {
        schema: {
            description: 'Get visualization data for test results',
            tags: ['Test Analysis'],
            params: {
                type: 'object',
                required: ['testId'],
                properties: {
                    testId: {
                        type: 'string',
                        description: 'Test ID to get visualizations for'
                    }
                }
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                testId: { type: 'string' },
                                visualizations: {
                                    type: 'object',
                                    properties: {
                                        charts: {
                                            type: 'array',
                                            items: {
                                                type: 'object',
                                                properties: {
                                                    id: { type: 'string' },
                                                    type: { type: 'string' },
                                                    title: { type: 'string' },
                                                    description: { type: 'string' },
                                                    data: { type: 'object' },
                                                    config: { type: 'object' }
                                                }
                                            }
                                        },
                                        tables: {
                                            type: 'array',
                                            items: {
                                                type: 'object',
                                                properties: {
                                                    id: { type: 'string' },
                                                    title: { type: 'string' },
                                                    headers: { type: 'array' },
                                                    rows: { type: 'array' },
                                                    sortable: { type: 'boolean' },
                                                    filterable: { type: 'boolean' }
                                                }
                                            }
                                        },
                                        metrics: {
                                            type: 'array',
                                            items: {
                                                type: 'object',
                                                properties: {
                                                    id: { type: 'string' },
                                                    title: { type: 'string' },
                                                    value: {},
                                                    unit: { type: 'string' },
                                                    status: { type: 'string' },
                                                    description: { type: 'string' }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        },
                        meta: {
                            type: 'object',
                            properties: {
                                generatedAt: { type: 'string' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.getTestVisualizations.bind(controller));

    // Export test report in various formats
    fastify.get('/export/:testId/:format', {
        schema: {
            description: 'Export test report in specified format',
            tags: ['Test Analysis'],
            params: {
                type: 'object',
                required: ['testId', 'format'],
                properties: {
                    testId: {
                        type: 'string',
                        description: 'Test ID to export report for'
                    },
                    format: {
                        type: 'string',
                        enum: ['pdf', 'html', 'json', 'csv'],
                        description: 'Export format'
                    }
                }
            },
            response: {
                200: {
                    description: 'File download or JSON response depending on format'
                },
                501: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        error: { type: 'string' },
                        message: { type: 'string' }
                    }
                }
            }
        }
    }, controller.exportTestReport.bind(controller));

    // Compare test with historical baseline
    fastify.get('/compare-historical/:testId', {
        schema: {
            description: 'Compare test results with historical baseline',
            tags: ['Test Analysis'],
            params: {
                type: 'object',
                required: ['testId'],
                properties: {
                    testId: {
                        type: 'string',
                        description: 'Test ID to compare'
                    }
                }
            },
            querystring: {
                type: 'object',
                properties: {
                    baselineType: {
                        type: 'string',
                        enum: ['last', 'best', 'average'],
                        description: 'Type of baseline to compare against (default: last)'
                    }
                }
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                baseline: { type: 'object' },
                                current: { type: 'object' },
                                comparison: {
                                    type: 'object',
                                    properties: {
                                        summary: { type: 'object' },
                                        endpoints: { type: 'array' },
                                        recommendations: { type: 'array' },
                                        regressions: { type: 'array' },
                                        improvements: { type: 'array' }
                                    }
                                }
                            }
                        },
                        meta: {
                            type: 'object',
                            properties: {
                                comparedAt: { type: 'string' },
                                baselineType: { type: 'string' }
                            }
                        }
                    }
                },
                404: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        error: { type: 'string' },
                        message: { type: 'string' }
                    }
                }
            }
        }
    }, controller.compareWithHistorical.bind(controller));

    // Get historical performance trends for a project
    fastify.get('/trends/:projectId/:environment', {
        schema: {
            description: 'Get performance trends for a project and environment over time',
            tags: ['Test Analysis'],
            params: {
                type: 'object',
                required: ['projectId', 'environment'],
                properties: {
                    projectId: {
                        type: 'string',
                        description: 'Project ID'
                    },
                    environment: {
                        type: 'string',
                        description: 'Environment name'
                    }
                }
            },
            querystring: {
                type: 'object',
                properties: {
                    limit: {
                        type: 'string',
                        description: 'Number of historical tests to analyze (default: 10)'
                    }
                }
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                projectId: { type: 'string' },
                                environment: { type: 'string' },
                                timeRange: {
                                    type: 'object',
                                    properties: {
                                        start: { type: 'string' },
                                        end: { type: 'string' }
                                    }
                                },
                                metrics: {
                                    type: 'object',
                                    properties: {
                                        latency: {
                                            type: 'object',
                                            properties: {
                                                trend: { type: 'string' },
                                                changeRate: { type: 'number' },
                                                confidence: { type: 'number' },
                                                dataPoints: { type: 'array' }
                                            }
                                        },
                                        throughput: {
                                            type: 'object',
                                            properties: {
                                                trend: { type: 'string' },
                                                changeRate: { type: 'number' },
                                                confidence: { type: 'number' },
                                                dataPoints: { type: 'array' }
                                            }
                                        },
                                        errorRate: {
                                            type: 'object',
                                            properties: {
                                                trend: { type: 'string' },
                                                changeRate: { type: 'number' },
                                                confidence: { type: 'number' },
                                                dataPoints: { type: 'array' }
                                            }
                                        }
                                    }
                                },
                                summary: {
                                    type: 'object',
                                    properties: {
                                        totalTests: { type: 'number' },
                                        overallTrend: { type: 'string' },
                                        significantChanges: { type: 'array' }
                                    }
                                }
                            }
                        },
                        meta: {
                            type: 'object',
                            properties: {
                                generatedAt: { type: 'string' },
                                limit: { type: 'number' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.getPerformanceTrends.bind(controller));

    // Get performance benchmarks for comparison
    fastify.get('/benchmarks/:projectId', {
        schema: {
            description: 'Get performance benchmarks for a project',
            tags: ['Test Analysis'],
            params: {
                type: 'object',
                required: ['projectId'],
                properties: {
                    projectId: {
                        type: 'string',
                        format: 'uuid',
                        description: 'Project UUID'
                    }
                }
            },
            querystring: {
                type: 'object',
                properties: {
                    environment: {
                        type: 'string',
                        description: 'Filter by environment'
                    },
                    percentile: {
                        type: 'string',
                        enum: ['50', '75', '90', '95', '99'],
                        description: 'Percentile for benchmark calculation (default: 95)'
                    }
                }
            }
        }
    }, async (request, reply) => {
        // Placeholder for benchmarks - would require historical data analysis
        return reply.status(501).send({
            success: false,
            error: 'Benchmarks not implemented',
            message: 'Performance benchmarks functionality is not yet available'
        });
    });
}