import { Request, Response, NextFunction } from 'express';
import { jwtService, JWTPayload } from '@/utils/jwt';
import { userModel } from '@database/models/User';
import { UserPlan } from '@database/models/types';

// Extend Express Request interface to include user
declare global {
    namespace Express {
        interface Request {
            user?: {
                id: string;
                email: string;
                name: string;
                plan: UserPlan;
            };
        }
    }
}

export interface AuthenticatedRequest extends Request {
    user: {
        id: string;
        email: string;
        name: string;
        plan: UserPlan;
    };
}

/**
 * Middleware to authenticate JWT tokens
 */
export const authenticate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            res.status(401).json({
                error: 'Authorization header missing',
                code: 'MISSING_AUTH_HEADER'
            });
            return;
        }

        const token = authHeader.startsWith('Bearer ')
            ? authHeader.slice(7)
            : authHeader;

        if (!token) {
            res.status(401).json({
                error: 'Token missing from authorization header',
                code: 'MISSING_TOKEN'
            });
            return;
        }

        let payload: JWTPayload;
        try {
            payload = jwtService.verifyAccessToken(token);
        } catch (error) {
            res.status(401).json({
                error: error instanceof Error ? error.message : 'Invalid token',
                code: 'INVALID_TOKEN'
            });
            return;
        }

        // Fetch user from database to ensure they still exist and get latest data
        const user = await userModel.findById(payload.userId);
        if (!user) {
            res.status(401).json({
                error: 'User not found',
                code: 'USER_NOT_FOUND'
            });
            return;
        }

        // Attach user to request
        req.user = {
            id: user.id,
            email: user.email,
            name: user.name,
            plan: user.plan
        };

        next();
    } catch (error) {
        console.error('Authentication error:', error);
        res.status(500).json({
            error: 'Internal server error during authentication',
            code: 'AUTH_INTERNAL_ERROR'
        });
    }
};

/**
 * Middleware to require specific user plans
 */
export const requirePlan = (...requiredPlans: UserPlan[]) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (!req.user) {
            res.status(401).json({
                error: 'Authentication required',
                code: 'AUTH_REQUIRED'
            });
            return;
        }

        if (!requiredPlans.includes(req.user.plan)) {
            res.status(403).json({
                error: `Access denied. Required plan: ${requiredPlans.join(' or ')}`,
                code: 'INSUFFICIENT_PLAN',
                requiredPlans,
                currentPlan: req.user.plan
            });
            return;
        }

        next();
    };
};

/**
 * Optional authentication middleware - doesn't fail if no token provided
 */
export const optionalAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            next();
            return;
        }

        const token = authHeader.startsWith('Bearer ')
            ? authHeader.slice(7)
            : authHeader;

        if (!token) {
            next();
            return;
        }

        try {
            const payload = jwtService.verifyAccessToken(token);
            const user = await userModel.findById(payload.userId);

            if (user) {
                req.user = {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    plan: user.plan
                };
            }
        } catch (error) {
            // Ignore token errors in optional auth
        }

        next();
    } catch (error) {
        console.error('Optional authentication error:', error);
        next(); // Continue without authentication
    }
};

/**
 * Middleware to check if user owns a resource
 */
export const requireOwnership = (resourceUserIdField: string = 'userId') => {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (!req.user) {
            res.status(401).json({
                error: 'Authentication required',
                code: 'AUTH_REQUIRED'
            });
            return;
        }

        // Check if the resource belongs to the authenticated user
        const resourceUserId = req.params?.[resourceUserIdField] || req.body?.[resourceUserIdField];

        if (resourceUserId && resourceUserId !== req.user.id) {
            res.status(403).json({
                error: 'Access denied. You can only access your own resources.',
                code: 'OWNERSHIP_REQUIRED'
            });
            return;
        }

        next();
    };
};

/**
 * Rate limiting based on user plan
 */
export const planBasedRateLimit = () => {
    const rateLimits = {
        [UserPlan.FREE]: { requests: 100, window: 3600 }, // 100 requests per hour
        [UserPlan.PRO]: { requests: 1000, window: 3600 }, // 1000 requests per hour
        [UserPlan.ENTERPRISE]: { requests: 10000, window: 3600 } // 10000 requests per hour
    };

    return (req: Request, res: Response, next: NextFunction): void => {
        if (!req.user) {
            // Apply default rate limit for unauthenticated users
            const limit = rateLimits[UserPlan.FREE];
            res.setHeader('X-RateLimit-Limit', limit.requests);
            res.setHeader('X-RateLimit-Window', limit.window);
        } else {
            const limit = rateLimits[req.user.plan];
            res.setHeader('X-RateLimit-Limit', limit.requests);
            res.setHeader('X-RateLimit-Window', limit.window);
            res.setHeader('X-RateLimit-Plan', req.user.plan);
        }

        next();
    };
};