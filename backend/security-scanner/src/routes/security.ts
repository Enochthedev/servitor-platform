import { FastifyInstance } from 'fastify';
import { SecurityScanController } from '../controllers/SecurityScanController';

export async function securityRoutes(fastify: FastifyInstance) {
    const controller = new SecurityScanController();

    // Start a new security scan
    fastify.post('/scans', {
        schema: {
            description: 'Start a new security scan',
            tags: ['Security'],
            body: {
                type: 'object',
                required: ['projectId', 'environment', 'baseUrl'],
                properties: {
                    projectId: { type: 'string', format: 'uuid' },
                    environment: { type: 'string', minLength: 1 },
                    baseUrl: { type: 'string', format: 'uri' },
                    endpoints: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                path: { type: 'string' },
                                method: { type: 'string' },
                                parameters: {
                                    type: 'array',
                                    items: {
                                        type: 'object',
                                        properties: {
                                            name: { type: 'string' },
                                            type: { type: 'string', enum: ['query', 'body', 'header', 'path'] },
                                            required: { type: 'boolean' },
                                            example: { type: 'string' }
                                        }
                                    }
                                },
                                headers: { type: 'object' },
                                expectedStatus: { type: 'number' }
                            }
                        }
                    },
                    authConfig: {
                        type: 'object',
                        properties: {
                            type: { type: 'string', enum: ['none', 'bearer', 'basic', 'apikey'] },
                            token: { type: 'string' },
                            username: { type: 'string' },
                            password: { type: 'string' },
                            apiKey: { type: 'string' },
                            headerName: { type: 'string' }
                        }
                    },
                    scanDepth: { type: 'string', enum: ['basic', 'comprehensive'], default: 'basic' },
                    timeout: { type: 'number', default: 30000 }
                }
            },
            response: {
                202: {
                    type: 'object',
                    properties: {
                        scanId: { type: 'string', format: 'uuid' },
                        status: { type: 'string' },
                        message: { type: 'string' }
                    }
                },
                400: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' },
                        details: { type: 'array' }
                    }
                }
            }
        }
    }, controller.startScan.bind(controller));

    // Get scan details
    fastify.get('/scans/:scanId', {
        schema: {
            description: 'Get security scan details',
            tags: ['Security'],
            params: {
                type: 'object',
                properties: {
                    scanId: { type: 'string', format: 'uuid' }
                }
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        id: { type: 'string' },
                        projectId: { type: 'string' },
                        environment: { type: 'string' },
                        scanType: { type: 'string' },
                        status: { type: 'string' },
                        findings: { type: 'array' },
                        overallScore: { type: 'number' },
                        createdAt: { type: 'string' },
                        completedAt: { type: 'string' }
                    }
                },
                404: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' },
                        message: { type: 'string' }
                    }
                }
            }
        }
    }, controller.getScan.bind(controller));

    // Get scan findings with filtering
    fastify.get('/scans/:scanId/findings', {
        schema: {
            description: 'Get security scan findings with filtering and pagination',
            tags: ['Security'],
            params: {
                type: 'object',
                properties: {
                    scanId: { type: 'string', format: 'uuid' }
                }
            },
            querystring: {
                type: 'object',
                properties: {
                    severity: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
                    category: { type: 'string' },
                    endpoint: { type: 'string' },
                    page: { type: 'number', minimum: 1, default: 1 },
                    limit: { type: 'number', minimum: 1, maximum: 100, default: 50 }
                }
            }
        }
    }, controller.getScanFindings.bind(controller));

    // Get scan summary
    fastify.get('/scans/:scanId/summary', {
        schema: {
            description: 'Get security scan summary',
            tags: ['Security'],
            params: {
                type: 'object',
                properties: {
                    scanId: { type: 'string', format: 'uuid' }
                }
            }
        }
    }, controller.getScanSummary.bind(controller));

    // Get all scans for a project
    fastify.get('/projects/:projectId/scans', {
        schema: {
            description: 'Get all security scans for a project',
            tags: ['Security'],
            params: {
                type: 'object',
                properties: {
                    projectId: { type: 'string', format: 'uuid' }
                }
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        projectId: { type: 'string' },
                        scans: { type: 'array' },
                        total: { type: 'number' }
                    }
                }
            }
        }
    }, controller.getProjectScans.bind(controller));

    // Generate security report
    fastify.get('/scans/:scanId/report', {
        schema: {
            description: 'Generate comprehensive security report for a completed scan',
            tags: ['Security', 'Reports'],
            params: {
                type: 'object',
                properties: {
                    scanId: { type: 'string', format: 'uuid' }
                }
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        id: { type: 'string' },
                        scanId: { type: 'string' },
                        projectId: { type: 'string' },
                        environment: { type: 'string' },
                        generatedAt: { type: 'string' },
                        executiveSummary: { type: 'object' },
                        detailedFindings: { type: 'object' },
                        complianceReport: { type: 'object' },
                        recommendations: { type: 'object' },
                        riskAssessment: { type: 'object' },
                        appendices: { type: 'object' }
                    }
                },
                400: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' },
                        message: { type: 'string' }
                    }
                },
                404: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' },
                        message: { type: 'string' }
                    }
                }
            }
        }
    }, controller.generateReport.bind(controller));

    // Get report summary
    fastify.get('/scans/:scanId/report/summary', {
        schema: {
            description: 'Get security report summary with key metrics',
            tags: ['Security', 'Reports'],
            params: {
                type: 'object',
                properties: {
                    scanId: { type: 'string', format: 'uuid' }
                }
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        id: { type: 'string' },
                        scanId: { type: 'string' },
                        projectId: { type: 'string' },
                        environment: { type: 'string' },
                        generatedAt: { type: 'string' },
                        overallScore: { type: 'number' },
                        riskLevel: { type: 'string' },
                        totalFindings: { type: 'number' },
                        criticalIssues: { type: 'number' },
                        highPriorityIssues: { type: 'number' },
                        complianceScore: { type: 'number' },
                        topRecommendations: { type: 'array' }
                    }
                }
            }
        }
    }, controller.getReportSummary.bind(controller));
}