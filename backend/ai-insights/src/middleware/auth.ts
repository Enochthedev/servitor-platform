import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../config';
import { logger } from '../utils/logger';

export interface AuthenticatedRequest extends Request {
    user?: {
        id: string;
        email: string;
        plan: string;
    };
}

export const authenticateToken = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        return res.status(401).json({
            error: 'Access token required',
            code: 'MISSING_TOKEN'
        });
    }

    try {
        const decoded = jwt.verify(token, config.auth.jwtSecret) as any;
        req.user = {
            id: decoded.userId || decoded.id,
            email: decoded.email,
            plan: decoded.plan || 'free'
        };

        logger.debug('Token authenticated successfully', {
            userId: req.user.id,
            email: req.user.email
        });

        next();
    } catch (error: any) {
        logger.warn('Token authentication failed', {
            error: error.message,
            token: token.substring(0, 20) + '...'
        });

        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                error: 'Token expired',
                code: 'TOKEN_EXPIRED'
            });
        } else if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({
                error: 'Invalid token',
                code: 'INVALID_TOKEN'
            });
        } else {
            return res.status(401).json({
                error: 'Token verification failed',
                code: 'TOKEN_VERIFICATION_FAILED'
            });
        }
    }
};

export const requirePlan = (requiredPlan: 'free' | 'pro' | 'enterprise') => {
    const planHierarchy = { free: 0, pro: 1, enterprise: 2 };

    return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        if (!req.user) {
            return res.status(401).json({
                error: 'Authentication required',
                code: 'AUTHENTICATION_REQUIRED'
            });
        }

        const userPlanLevel = planHierarchy[req.user.plan as keyof typeof planHierarchy] ?? 0;
        const requiredPlanLevel = planHierarchy[requiredPlan];

        if (userPlanLevel < requiredPlanLevel) {
            return res.status(403).json({
                error: `${requiredPlan} plan required`,
                code: 'INSUFFICIENT_PLAN',
                details: {
                    currentPlan: req.user.plan,
                    requiredPlan
                }
            });
        }

        next();
    };
};