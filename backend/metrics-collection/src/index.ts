import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import websocket from '@fastify/websocket';
import dotenv from 'dotenv';
import { metricsRoutes } from './routes/metrics';
import { WebSocketController } from './controllers/WebSocketController';
import { authenticateWebSocket } from './middleware/auth';
import { initializeRedis } from './utils/redis';
import { logger } from './utils/logger';

// Load environment variables
dotenv.config();

const fastify = Fastify({
    logger: {
        level: process.env.LOG_LEVEL || 'info',
        stream: {
            write: (msg: string) => {
                logger.info(msg.trim());
            }
        }
    },
});

const PORT = parseInt(process.env.PORT || '4002', 10);

// Initialize WebSocket controller
const wsController = new WebSocketController();

// Register plugins
fastify.register(helmet, {
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            connectSrc: ["'self'", "ws:", "wss:"],
        },
    },
});

fastify.register(cors, {
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
    credentials: true,
});

fastify.register(websocket, {
    options: {
        maxPayload: 1048576, // 1MB
        verifyClient: (info) => {
            // Basic rate limiting for WebSocket connections
            return true; // TODO: Implement proper rate limiting
        },
    },
});

// Register API routes
fastify.register(metricsRoutes);

// WebSocket route for real-time metrics
fastify.register(async function (fastify) {
    fastify.get('/ws/metrics', {
        websocket: true,
        preHandler: async (request, reply) => {
            // Authenticate WebSocket connection
            (request as any).user = authenticateWebSocket(request);
        }
    }, (connection, request) => {
        wsController.handleConnection(connection, request);
    });
});

// Additional status endpoint
fastify.get('/api/v1/status', async (request, reply) => {
    const connectionStats = wsController.getConnectionStats();

    return {
        message: 'Metrics Collection Service is running',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        websocket: {
            connections: connectionStats.totalConnections,
            authenticated: connectionStats.authenticatedConnections,
            subscriptions: connectionStats.totalSubscriptions,
        },
    };
});

// Error handler
fastify.setErrorHandler((error, request, reply) => {
    logger.error('Request error:', {
        error: error.message,
        stack: error.stack,
        url: request.url,
        method: request.method,
        ip: request.ip,
    });

    // Don't expose internal errors in production
    const isDevelopment = process.env.NODE_ENV !== 'production';

    reply.status(500).send({
        error: isDevelopment ? error.message : 'Internal server error',
        ...(isDevelopment && { stack: error.stack }),
    });
});

// 404 handler
fastify.setNotFoundHandler((request, reply) => {
    logger.warn('Route not found:', {
        url: request.url,
        method: request.method,
        ip: request.ip,
    });

    reply.status(404).send({
        error: 'Route not found',
        path: request.url,
        method: request.method,
    });
});

// Graceful shutdown handler
const gracefulShutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);

    try {
        await fastify.close();
        logger.info('Server closed successfully');
        process.exit(0);
    } catch (error) {
        logger.error('Error during shutdown:', error);
        process.exit(1);
    }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Start server
const start = async () => {
    try {
        // Initialize Redis connection
        await initializeRedis();
        logger.info('Redis initialized successfully');

        // Initialize MetricsService (which includes TimescaleDB)
        const { MetricsService } = await import('./services/MetricsService');
        const metricsService = new MetricsService();
        await metricsService.initialize();
        logger.info('MetricsService initialized successfully');

        // Start the server
        await fastify.listen({
            port: PORT,
            host: '0.0.0.0'
        });

        logger.info(`Metrics Collection Service running on port ${PORT}`);

        // Log startup information
        logger.info('Service startup complete', {
            port: PORT,
            nodeEnv: process.env.NODE_ENV || 'development',
            logLevel: process.env.LOG_LEVEL || 'info',
        });

    } catch (err) {
        logger.error('Failed to start server:', err);
        process.exit(1);
    }
};

start();