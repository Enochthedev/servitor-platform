import { FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import { logger } from '../utils/logger';

interface JWTPayload {
    id: string;
    email: string;
    plan: string;
    iat: number;
    exp: number;
}

/**
 * Authentication middleware for API routes
 */
export async function authMiddleware(request: FastifyRequest, reply: FastifyReply) {
    try {
        const authHeader = request.headers.authorization;

        if (!authHeader) {
            return reply.status(401).send({
                error: 'Authorization header required',
            });
        }

        const token = authHeader.startsWith('Bearer ')
            ? authHeader.slice(7)
            : authHeader;

        if (!token) {
            return reply.status(401).send({
                error: 'Token required',
            });
        }

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            logger.error('JWT_SECRET environment variable not set');
            return reply.status(500).send({
                error: 'Server configuration error',
            });
        }

        try {
            const decoded = jwt.verify(token, jwtSecret) as JWTPayload;

            // Add user info to request
            (request as any).user = {
                id: decoded.id,
                email: decoded.email,
                plan: decoded.plan,
            };

            logger.debug('User authenticated', {
                userId: decoded.id,
                email: decoded.email,
                plan: decoded.plan,
            });
        } catch (jwtError) {
            logger.warn('Invalid JWT token', {
                error: jwtError instanceof Error ? jwtError.message : 'Unknown error',
                ip: request.ip,
            });

            return reply.status(401).send({
                error: 'Invalid or expired token',
            });
        }
    } catch (error) {
        logger.error('Authentication middleware error:', error);
        return reply.status(500).send({
            error: 'Internal server error',
        });
    }
}

/**
 * Optional authentication middleware - doesn't fail if no token provided
 */
export async function optionalAuthMiddleware(request: FastifyRequest, reply: FastifyReply) {
    try {
        const authHeader = request.headers.authorization;

        if (!authHeader) {
            // No auth header, continue without user info
            return;
        }

        const token = authHeader.startsWith('Bearer ')
            ? authHeader.slice(7)
            : authHeader;

        if (!token) {
            // No token, continue without user info
            return;
        }

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            logger.error('JWT_SECRET environment variable not set');
            return;
        }

        try {
            const decoded = jwt.verify(token, jwtSecret) as JWTPayload;

            // Add user info to request
            (request as any).user = {
                id: decoded.id,
                email: decoded.email,
                plan: decoded.plan,
            };

            logger.debug('User optionally authenticated', {
                userId: decoded.id,
                email: decoded.email,
                plan: decoded.plan,
            });
        } catch (jwtError) {
            // Invalid token, but continue without user info
            logger.debug('Invalid JWT token in optional auth', {
                error: jwtError instanceof Error ? jwtError.message : 'Unknown error',
                ip: request.ip,
            });
        }
    } catch (error) {
        logger.error('Optional authentication middleware error:', error);
        // Continue without failing the request
    }
}

/**
 * API key authentication middleware for SDK/programmatic access
 */
export async function apiKeyMiddleware(request: FastifyRequest, reply: FastifyReply) {
    try {
        const apiKey = request.headers['x-api-key'] as string;

        if (!apiKey) {
            return reply.status(401).send({
                error: 'API key required',
            });
        }

        // TODO: Implement actual API key validation
        // This should check the API key against the database
        // and associate it with a user/project

        // For now, we'll use a simple validation
        if (!apiKey.startsWith('sk_')) {
            return reply.status(401).send({
                error: 'Invalid API key format',
            });
        }

        // Mock user info - replace with actual API key lookup
        (request as any).user = {
            id: 'api-key-user',
            email: 'api@example.com',
            plan: 'pro',
            apiKey: true,
        };

        logger.debug('API key authenticated', {
            apiKeyPrefix: apiKey.substring(0, 8) + '...',
            ip: request.ip,
        });
    } catch (error) {
        logger.error('API key middleware error:', error);
        return reply.status(500).send({
            error: 'Internal server error',
        });
    }
}

/**
 * Combined authentication middleware that accepts both JWT and API key
 */
export async function combinedAuthMiddleware(request: FastifyRequest, reply: FastifyReply) {
    const authHeader = request.headers.authorization;
    const apiKey = request.headers['x-api-key'];

    if (apiKey) {
        return apiKeyMiddleware(request, reply);
    } else if (authHeader) {
        return authMiddleware(request, reply);
    } else {
        return reply.status(401).send({
            error: 'Authentication required (JWT token or API key)',
        });
    }
}

/**
 * WebSocket authentication for real-time connections
 */
export function authenticateWebSocket(request: any): any {
    try {
        // Check for token in query parameters (common for WebSocket)
        const token = request.query?.token || request.headers?.authorization?.replace('Bearer ', '');

        if (!token) {
            return null; // Allow anonymous connections
        }

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            logger.error('JWT_SECRET environment variable not set');
            return null;
        }

        try {
            const decoded = jwt.verify(token, jwtSecret) as JWTPayload;

            return {
                id: decoded.id,
                email: decoded.email,
                plan: decoded.plan,
            };
        } catch (jwtError) {
            logger.warn('Invalid JWT token in WebSocket auth', {
                error: jwtError instanceof Error ? jwtError.message : 'Unknown error',
            });
            return null;
        }
    } catch (error) {
        logger.error('WebSocket authentication error:', error);
        return null;
    }
}