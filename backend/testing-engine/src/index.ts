import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import dotenv from 'dotenv';
import { discoveryRoutes } from './routes/discovery';
import { loadTestRoutes } from './routes/loadTest';
import { analysisRoutes } from './routes/analysis';

// Load environment variables
dotenv.config();

const fastify = Fastify({
    logger: {
        level: process.env.LOG_LEVEL || 'info',
    },
});

const PORT = parseInt(process.env.PORT || '4001', 10);

// Register plugins
fastify.register(helmet);
fastify.register(cors, {
    origin: true,
});

// Health check route
fastify.get('/health', async (request, reply) => {
    return {
        status: 'ok',
        service: 'testing-engine',
        timestamp: new Date().toISOString()
    };
});

// API routes
fastify.get('/api/v1/status', async (request, reply) => {
    return {
        message: 'Testing Engine Service is running',
        version: '1.0.0',
        capabilities: [
            'endpoint-discovery',
            'load-testing',
            'test-analysis',
            'result-reporting'
        ]
    };
});

// Register discovery routes
fastify.register(discoveryRoutes, { prefix: '/api/v1/discovery' });

// Register load testing routes
fastify.register(loadTestRoutes, { prefix: '/api/v1/load-test' });

// Register analysis routes
fastify.register(analysisRoutes, { prefix: '/api/v1/analysis' });

// Error handler
fastify.setErrorHandler((error, request, reply) => {
    fastify.log.error(error);
    reply.status(500).send({ error: 'Something went wrong!' });
});

// 404 handler
fastify.setNotFoundHandler((request, reply) => {
    reply.status(404).send({ error: 'Route not found' });
});

// Start server
const start = async () => {
    try {
        await fastify.listen({ port: PORT, host: '0.0.0.0' });
        console.log(`Testing Engine Service running on port ${PORT}`);
    } catch (err) {
        fastify.log.error(err);
        process.exit(1);
    }
};

start();