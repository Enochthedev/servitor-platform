import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { securityRoutes } from './routes/security';
import { logger } from './utils/logger';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const fastify = Fastify({
    logger: {
        level: process.env.LOG_LEVEL || 'info'
    }
});

async function start() {
    try {
        // Register plugins
        await fastify.register(cors, {
            origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
            credentials: true
        });

        await fastify.register(helmet, {
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'self'"],
                    styleSrc: ["'self'", "'unsafe-inline'"],
                    scriptSrc: ["'self'"],
                    imgSrc: ["'self'", "data:", "https:"]
                }
            }
        });

        await fastify.register(rateLimit, {
            max: 100,
            timeWindow: '1 minute'
        });

        // Health check endpoint
        fastify.get('/health', async (request, reply) => {
            return {
                status: 'ok',
                service: 'security-scanner',
                timestamp: new Date().toISOString(),
                version: process.env.npm_package_version || '1.0.0'
            };
        });

        // Register routes
        await fastify.register(securityRoutes, { prefix: '/api/v1' });

        // Error handler
        fastify.setErrorHandler((error, request, reply) => {
            logger.error('Request error:', {
                error: error.message,
                stack: error.stack,
                url: request.url,
                method: request.method
            });

            if (error.validation) {
                reply.status(400).send({
                    error: 'Validation Error',
                    message: error.message,
                    details: error.validation
                });
            } else if (error.statusCode) {
                reply.status(error.statusCode).send({
                    error: error.name,
                    message: error.message
                });
            } else {
                reply.status(500).send({
                    error: 'Internal Server Error',
                    message: 'An unexpected error occurred'
                });
            }
        });

        // Start server
        const port = parseInt(process.env.PORT || '3003');
        const host = process.env.HOST || '0.0.0.0';

        await fastify.listen({ port, host });

        logger.info(`Security Scanner service started on ${host}:${port}`);
        logger.info(`Health check available at http://${host}:${port}/health`);
        logger.info(`API documentation available at http://${host}:${port}/documentation`);

    } catch (error) {
        logger.error('Failed to start server:', error);
        process.exit(1);
    }
}

// Handle graceful shutdown
process.on('SIGTERM', async () => {
    logger.info('Received SIGTERM, shutting down gracefully');
    await fastify.close();
    process.exit(0);
});

process.on('SIGINT', async () => {
    logger.info('Received SIGINT, shutting down gracefully');
    await fastify.close();
    process.exit(0);
});

start();