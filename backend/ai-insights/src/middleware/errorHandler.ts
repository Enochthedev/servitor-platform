import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export interface APIError extends Error {
    statusCode?: number;
    code?: string;
    details?: any;
}

export class ValidationError extends Error {
    statusCode = 400;
    code = 'VALIDATION_ERROR';

    constructor(message: string, public details?: any) {
        super(message);
        this.name = 'ValidationError';
    }
}

export class AIServiceError extends Error {
    statusCode = 503;
    code = 'AI_SERVICE_ERROR';

    constructor(message: string, public details?: any) {
        super(message);
        this.name = 'AIServiceError';
    }
}

export class RateLimitError extends Error {
    statusCode = 429;
    code = 'RATE_LIMIT_EXCEEDED';

    constructor(message: string, public details?: any) {
        super(message);
        this.name = 'RateLimitError';
    }
}

export const errorHandler = (
    error: APIError,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    // Log the error
    logger.error('API Error', {
        error: error.message,
        stack: error.stack,
        statusCode: error.statusCode,
        code: error.code,
        url: req.url,
        method: req.method,
        userAgent: req.get('User-Agent'),
        ip: req.ip,
        userId: (req as any).user?.id
    });

    // Don't expose internal errors in production
    const isDevelopment = process.env.NODE_ENV === 'development';

    let statusCode = error.statusCode || 500;
    let message = error.message;
    let code = error.code || 'INTERNAL_SERVER_ERROR';
    let details = error.details;

    // Handle specific error types
    if (error.name === 'ValidationError') {
        statusCode = 400;
        code = 'VALIDATION_ERROR';
    } else if (error.name === 'JsonWebTokenError') {
        statusCode = 401;
        code = 'INVALID_TOKEN';
        message = 'Invalid authentication token';
        details = undefined; // Don't expose JWT details
    } else if (error.name === 'TokenExpiredError') {
        statusCode = 401;
        code = 'TOKEN_EXPIRED';
        message = 'Authentication token expired';
        details = undefined;
    } else if (error.name === 'CastError') {
        statusCode = 400;
        code = 'INVALID_ID';
        message = 'Invalid ID format';
    } else if (error.name === 'MongoError' || error.name === 'MongoServerError') {
        statusCode = 500;
        code = 'DATABASE_ERROR';
        message = isDevelopment ? error.message : 'Database operation failed';
        details = isDevelopment ? details : undefined;
    }

    // Don't expose internal error details in production
    if (!isDevelopment && statusCode === 500) {
        message = 'Internal server error';
        details = undefined;
    }

    const errorResponse: any = {
        error: message,
        code,
        timestamp: new Date().toISOString(),
        path: req.path,
        method: req.method
    };

    if (details) {
        errorResponse.details = details;
    }

    // Add request ID if available
    if (req.headers['x-request-id']) {
        errorResponse.requestId = req.headers['x-request-id'];
    }

    res.status(statusCode).json(errorResponse);
};

export const notFoundHandler = (req: Request, res: Response) => {
    logger.warn('Route not found', {
        url: req.url,
        method: req.method,
        ip: req.ip,
        userAgent: req.get('User-Agent')
    });

    res.status(404).json({
        error: 'Route not found',
        code: 'NOT_FOUND',
        path: req.path,
        method: req.method,
        timestamp: new Date().toISOString()
    });
};

// Async error wrapper
export const asyncHandler = (fn: Function) => {
    return (req: Request, res: Response, next: NextFunction) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};