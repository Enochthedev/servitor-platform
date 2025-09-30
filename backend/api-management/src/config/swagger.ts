import swaggerJsdoc from 'swagger-jsdoc';
import { UserPlan } from '@database/models/types';

const options: swaggerJsdoc.Options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Servitor API Management Service',
            version: '1.0.0',
            description: `
# Servitor API Management Service

The Servitor API Management Service provides comprehensive authentication, authorization, and user management capabilities for the Servitor platform.

## Features

- **JWT-based Authentication**: Secure token-based authentication with access and refresh tokens
- **User Management**: Complete CRUD operations for user accounts
- **Password Security**: Secure password hashing, validation, and reset functionality
- **Plan-based Authorization**: Role-based access control with FREE, PRO, and ENTERPRISE plans
- **Rate Limiting**: Protection against brute force attacks
- **Email Integration**: Password reset and welcome email functionality

## Authentication

Most endpoints require authentication via JWT tokens. Include the token in the Authorization header:

\`\`\`
Authorization: Bearer <your-jwt-token>
\`\`\`

## Rate Limiting

API endpoints are rate-limited to prevent abuse:
- Authentication endpoints: 5 requests per 15 minutes
- General endpoints: 100 requests per 15 minutes
- Sensitive operations: 10 requests per 15 minutes

## Error Handling

All endpoints return consistent error responses with appropriate HTTP status codes and error details.
            `,
            contact: {
                name: 'Servitor Support',
                email: 'support@servitor.dev',
                url: 'https://servitor.dev/support'
            },
            license: {
                name: 'MIT',
                url: 'https://opensource.org/licenses/MIT'
            }
        },
        servers: [
            {
                url: 'http://localhost:4010',
                description: 'Development server'
            },
            {
                url: 'https://api.servitor.dev',
                description: 'Production server'
            }
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                    description: 'JWT token for authentication'
                }
            },
            schemas: {
                User: {
                    type: 'object',
                    properties: {
                        id: {
                            type: 'string',
                            format: 'uuid',
                            description: 'Unique user identifier'
                        },
                        email: {
                            type: 'string',
                            format: 'email',
                            description: 'User email address'
                        },
                        name: {
                            type: 'string',
                            description: 'User full name'
                        },
                        plan: {
                            type: 'string',
                            enum: Object.values(UserPlan),
                            description: 'User subscription plan'
                        },
                        settings: {
                            $ref: '#/components/schemas/UserSettings'
                        },
                        createdAt: {
                            type: 'string',
                            format: 'date-time',
                            description: 'Account creation timestamp'
                        },
                        updatedAt: {
                            type: 'string',
                            format: 'date-time',
                            description: 'Last update timestamp'
                        }
                    },
                    required: ['id', 'email', 'name', 'plan']
                },
                UserSettings: {
                    type: 'object',
                    properties: {
                        notifications: {
                            type: 'object',
                            properties: {
                                email: {
                                    type: 'boolean',
                                    description: 'Enable email notifications'
                                },
                                webhook: {
                                    type: 'boolean',
                                    description: 'Enable webhook notifications'
                                },
                                sms: {
                                    type: 'boolean',
                                    description: 'Enable SMS notifications'
                                }
                            }
                        },
                        privacy: {
                            type: 'object',
                            properties: {
                                publicProfile: {
                                    type: 'boolean',
                                    description: 'Make profile publicly visible'
                                },
                                shareMetrics: {
                                    type: 'boolean',
                                    description: 'Allow sharing of metrics data'
                                }
                            }
                        },
                        defaultAlertThresholds: {
                            type: 'object',
                            properties: {
                                latency: {
                                    type: 'number',
                                    description: 'Default latency threshold in milliseconds'
                                },
                                errorRate: {
                                    type: 'number',
                                    description: 'Default error rate threshold as percentage'
                                },
                                availability: {
                                    type: 'number',
                                    description: 'Default availability threshold as percentage'
                                }
                            }
                        }
                    }
                },
                TokenPair: {
                    type: 'object',
                    properties: {
                        accessToken: {
                            type: 'string',
                            description: 'JWT access token (expires in 15 minutes)'
                        },
                        refreshToken: {
                            type: 'string',
                            description: 'JWT refresh token (expires in 7 days)'
                        }
                    },
                    required: ['accessToken', 'refreshToken']
                },
                AuthResponse: {
                    type: 'object',
                    properties: {
                        message: {
                            type: 'string',
                            description: 'Success message'
                        },
                        user: {
                            $ref: '#/components/schemas/User'
                        },
                        tokens: {
                            $ref: '#/components/schemas/TokenPair'
                        }
                    },
                    required: ['message', 'user', 'tokens']
                },
                Error: {
                    type: 'object',
                    properties: {
                        error: {
                            type: 'string',
                            description: 'Error message'
                        },
                        code: {
                            type: 'string',
                            description: 'Error code for programmatic handling'
                        },
                        details: {
                            type: 'object',
                            description: 'Additional error details'
                        }
                    },
                    required: ['error', 'code']
                },
                ValidationError: {
                    type: 'object',
                    properties: {
                        error: {
                            type: 'string',
                            description: 'Validation error message'
                        },
                        code: {
                            type: 'string',
                            description: 'Error code'
                        },
                        required: {
                            type: 'array',
                            items: {
                                type: 'string'
                            },
                            description: 'List of required fields'
                        }
                    },
                    required: ['error', 'code']
                }
            },
            responses: {
                UnauthorizedError: {
                    description: 'Authentication required or token invalid',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Error'
                            },
                            example: {
                                error: 'Invalid token',
                                code: 'INVALID_TOKEN'
                            }
                        }
                    }
                },
                ForbiddenError: {
                    description: 'Access denied - insufficient permissions',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Error'
                            },
                            example: {
                                error: 'Access denied. Required plan: pro',
                                code: 'INSUFFICIENT_PLAN'
                            }
                        }
                    }
                },
                NotFoundError: {
                    description: 'Resource not found',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Error'
                            },
                            example: {
                                error: 'User not found',
                                code: 'USER_NOT_FOUND'
                            }
                        }
                    }
                },
                ValidationError: {
                    description: 'Invalid input data',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/ValidationError'
                            },
                            example: {
                                error: 'Missing required fields',
                                code: 'MISSING_FIELDS',
                                required: ['email', 'password']
                            }
                        }
                    }
                },
                RateLimitError: {
                    description: 'Rate limit exceeded',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Error'
                            },
                            example: {
                                error: 'Too many requests, please try again later',
                                code: 'RATE_LIMIT_EXCEEDED'
                            }
                        }
                    }
                },
                InternalServerError: {
                    description: 'Internal server error',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Error'
                            },
                            example: {
                                error: 'Internal server error',
                                code: 'INTERNAL_ERROR'
                            }
                        }
                    }
                }
            }
        },
        security: [
            {
                bearerAuth: []
            }
        ],
        tags: [
            {
                name: 'Authentication',
                description: 'User authentication and authorization endpoints'
            },
            {
                name: 'User Management',
                description: 'User account management and profile operations'
            },
            {
                name: 'Health',
                description: 'Service health and status endpoints'
            }
        ]
    },
    apis: [
        './src/routes/*.ts',
        './src/controllers/*.ts',
        './src/index.ts'
    ]
};

export const swaggerSpec = swaggerJsdoc(options);