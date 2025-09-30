import Fastify, { FastifyInstance } from 'fastify';
import { discoveryRoutes } from '../../routes/discovery';

export function build(): FastifyInstance {
    const app = Fastify({
        logger: false // Disable logging in tests
    });

    // Register discovery routes
    app.register(discoveryRoutes, { prefix: '/api/v1/discovery' });

    return app;
}