import { FastifyInstance } from 'fastify';
import { LoadTestController } from '../controllers/LoadTestController';

export async function loadTestRoutes(fastify: FastifyInstance) {
    const controller = new LoadTestController();

    // Queue a new load test
    fastify.post('/queue', {
        schema: {
            description: 'Queue a new load test for execution',
            tags: ['Load Testing'],
            body: {
                type: 'object',
                required: ['configuration'],
                properties: {
                    configuration: {
                        type: 'object',
                        required: ['projectId', 'environment', 'baseUrl', 'endpoints', 'duration', 'concurrency'],
                        properties: {
                            projectId: {
                                type: 'string',
                                format: 'uuid',
                                description: 'Project UUID'
                            },
                            environment: {
                                type: 'string',
                                description: 'Environment name (e.g., staging, production)'
                            },
                            baseUrl: {
                                type: 'string',
                                format: 'uri',
                                description: 'Base URL of the API to test'
                            },
                            endpoints: {
                                type: 'array',
                                minItems: 1,
                                items: {
                                    type: 'object',
                                    required: ['path', 'method'],
                                    properties: {
                                        path: { type: 'string' },
                                        method: {
                                            type: 'string',
                                            enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS']
                                        },
                                        headers: { type: 'object' },
                                        body: {},
                                        weight: { type: 'number', minimum: 1 },
                                        expectedStatus: { type: 'number', minimum: 100, maximum: 599 }
                                    }
                                }
                            },
                            duration: {
                                type: 'number',
                                minimum: 1,
                                maximum: 3600,
                                description: 'Test duration in seconds'
                            },
                            concurrency: {
                                type: 'number',
                                minimum: 1,
                                maximum: 1000,
                                description: 'Number of virtual users'
                            },
                            rampUpDuration: {
                                type: 'number',
                                minimum: 0,
                                maximum: 300,
                                description: 'Ramp-up duration in seconds'
                            },
                            thresholds: {
                                type: 'object',
                                properties: {
                                    avgLatency: { type: 'number', minimum: 0 },
                                    p95Latency: { type: 'number', minimum: 0 },
                                    p99Latency: { type: 'number', minimum: 0 },
                                    errorRate: { type: 'number', minimum: 0, maximum: 100 },
                                    throughput: { type: 'number', minimum: 0 }
                                }
                            },
                            options: {
                                type: 'object',
                                properties: {
                                    userAgent: { type: 'string' },
                                    timeout: { type: 'number', minimum: 1, maximum: 300 },
                                    keepAlive: { type: 'boolean' },
                                    followRedirects: { type: 'boolean' },
                                    maxRedirects: { type: 'number', minimum: 0, maximum: 20 },
                                    authToken: { type: 'string' },
                                    customHeaders: { type: 'object' }
                                }
                            }
                        }
                    },
                    priority: {
                        type: 'number',
                        minimum: 0,
                        maximum: 10,
                        description: 'Job priority (higher number = higher priority)'
                    },
                    delay: {
                        type: 'number',
                        minimum: 0,
                        description: 'Delay before starting test in milliseconds'
                    },
                    attempts: {
                        type: 'number',
                        minimum: 1,
                        maximum: 5,
                        description: 'Number of retry attempts on failure'
                    }
                }
            },
            response: {
                201: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                testId: { type: 'string' },
                                status: { type: 'string' },
                                message: { type: 'string' }
                            }
                        },
                        meta: {
                            type: 'object',
                            properties: {
                                queuedAt: { type: 'string' },
                                estimatedStartTime: { type: 'string' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.queueLoadTest.bind(controller));

    // Get test status
    fastify.get('/status/:testId', {
        schema: {
            description: 'Get the status of a load test',
            tags: ['Load Testing'],
            params: {
                type: 'object',
                required: ['testId'],
                properties: {
                    testId: {
                        type: 'string',
                        description: 'Test ID'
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
                                id: { type: 'string' },
                                projectId: { type: 'string' },
                                environment: { type: 'string' },
                                status: {
                                    type: 'string',
                                    enum: ['queued', 'running', 'completed', 'failed', 'cancelled']
                                },
                                startTime: { type: 'string' },
                                endTime: { type: 'string' },
                                createdAt: { type: 'string' },
                                updatedAt: { type: 'string' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.getTestStatus.bind(controller));

    // Get test results
    fastify.get('/result/:testId', {
        schema: {
            description: 'Get the results of a completed load test',
            tags: ['Load Testing'],
            params: {
                type: 'object',
                required: ['testId'],
                properties: {
                    testId: {
                        type: 'string',
                        description: 'Test ID'
                    }
                }
            }
        }
    }, controller.getTestResult.bind(controller));

    // Cancel a test
    fastify.delete('/:testId', {
        schema: {
            description: 'Cancel a queued or running load test',
            tags: ['Load Testing'],
            params: {
                type: 'object',
                required: ['testId'],
                properties: {
                    testId: {
                        type: 'string',
                        description: 'Test ID'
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
                                status: { type: 'string' },
                                message: { type: 'string' }
                            }
                        },
                        meta: {
                            type: 'object',
                            properties: {
                                cancelledAt: { type: 'string' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.cancelTest.bind(controller));

    // Get queue statistics
    fastify.get('/queue/stats', {
        schema: {
            description: 'Get load testing queue statistics',
            tags: ['Load Testing'],
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                queue: {
                                    type: 'object',
                                    properties: {
                                        waiting: { type: 'number' },
                                        active: { type: 'number' },
                                        completed: { type: 'number' },
                                        failed: { type: 'number' },
                                        delayed: { type: 'number' }
                                    }
                                },
                                timestamp: { type: 'string' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.getQueueStats.bind(controller));

    // Get active tests
    fastify.get('/active', {
        schema: {
            description: 'Get currently running load tests',
            tags: ['Load Testing'],
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                tests: { type: 'array' },
                                count: { type: 'number' },
                                timestamp: { type: 'string' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.getActiveTests.bind(controller));

    // Get test history for a project
    fastify.get('/history/:projectId', {
        schema: {
            description: 'Get load test history for a project',
            tags: ['Load Testing'],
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
                    limit: {
                        type: 'string',
                        description: 'Maximum number of results (1-200, default: 50)'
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
                                tests: { type: 'array' },
                                count: { type: 'number' },
                                projectId: { type: 'string' },
                                limit: { type: 'number' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.getTestHistory.bind(controller));

    // Validate test configuration
    fastify.post('/validate', {
        schema: {
            description: 'Validate a load test configuration without executing it',
            tags: ['Load Testing'],
            body: {
                type: 'object',
                required: ['projectId', 'environment', 'baseUrl', 'endpoints', 'duration', 'concurrency'],
                properties: {
                    projectId: { type: 'string', format: 'uuid' },
                    environment: { type: 'string' },
                    baseUrl: { type: 'string', format: 'uri' },
                    endpoints: {
                        type: 'array',
                        minItems: 1,
                        items: {
                            type: 'object',
                            required: ['path', 'method'],
                            properties: {
                                path: { type: 'string' },
                                method: {
                                    type: 'string',
                                    enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS']
                                },
                                headers: { type: 'object' },
                                body: {},
                                weight: { type: 'number', minimum: 1 },
                                expectedStatus: { type: 'number', minimum: 100, maximum: 599 }
                            }
                        }
                    },
                    duration: { type: 'number', minimum: 1, maximum: 3600 },
                    concurrency: { type: 'number', minimum: 1, maximum: 1000 },
                    rampUpDuration: { type: 'number', minimum: 0, maximum: 300 },
                    thresholds: {
                        type: 'object',
                        properties: {
                            avgLatency: { type: 'number', minimum: 0 },
                            p95Latency: { type: 'number', minimum: 0 },
                            p99Latency: { type: 'number', minimum: 0 },
                            errorRate: { type: 'number', minimum: 0, maximum: 100 },
                            throughput: { type: 'number', minimum: 0 }
                        }
                    },
                    options: {
                        type: 'object',
                        properties: {
                            userAgent: { type: 'string' },
                            timeout: { type: 'number', minimum: 1, maximum: 300 },
                            keepAlive: { type: 'boolean' },
                            followRedirects: { type: 'boolean' },
                            maxRedirects: { type: 'number', minimum: 0, maximum: 20 },
                            authToken: { type: 'string' },
                            customHeaders: { type: 'object' }
                        }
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
                                configuration: { type: 'object' },
                                validation: {
                                    type: 'object',
                                    properties: {
                                        valid: { type: 'boolean' },
                                        warnings: { type: 'array', items: { type: 'string' } },
                                        suggestions: { type: 'array', items: { type: 'string' } }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }, controller.validateConfiguration.bind(controller));

    // Service health check
    fastify.get('/health', {
        schema: {
            description: 'Get load testing service health status',
            tags: ['Load Testing'],
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                service: { type: 'string' },
                                status: { type: 'string' },
                                version: { type: 'string' },
                                queue: { type: 'object' },
                                timestamp: { type: 'string' }
                            }
                        }
                    }
                }
            }
        }
    }, controller.getServiceHealth.bind(controller));
}