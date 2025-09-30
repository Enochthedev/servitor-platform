import { Request, Response, NextFunction } from 'express';
import { authenticate, requirePlan, optionalAuth, requireOwnership } from '@/middleware/auth';
import { jwtService } from '@/utils/jwt';
import { userModel } from '@database/models/User';
import { UserPlan } from '@database/models/types';

// Mock dependencies
jest.mock('../../utils/jwt');
jest.mock('../../../../../database/models/User');

const mockJwtService = jwtService as jest.Mocked<typeof jwtService>;
const mockUserModel = userModel as jest.Mocked<typeof userModel>;

describe('Auth Middleware', () => {
    let mockRequest: Partial<Request>;
    let mockResponse: Partial<Response>;
    let mockNext: NextFunction;

    const mockUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        name: 'Test User',
        plan: UserPlan.FREE,
        passwordHash: 'hashed-password',
        settings: {},
        createdAt: new Date(),
        updatedAt: new Date()
    };

    const mockPayload = {
        userId: mockUser.id,
        email: mockUser.email,
        plan: mockUser.plan,
        iat: 1234567890,
        exp: 1234567890
    };

    beforeEach(() => {
        mockRequest = {
            headers: {}
        };
        mockResponse = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis()
        };
        mockNext = jest.fn();
        jest.clearAllMocks();
    });

    describe('authenticate', () => {
        it('should authenticate valid token', async () => {
            mockRequest.headers = {
                authorization: 'Bearer valid-token'
            };

            mockJwtService.verifyAccessToken.mockReturnValue(mockPayload);
            mockUserModel.findById.mockResolvedValue(mockUser);

            await authenticate(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockJwtService.verifyAccessToken).toHaveBeenCalledWith('valid-token');
            expect(mockUserModel.findById).toHaveBeenCalledWith(mockUser.id);
            expect(mockRequest.user).toEqual({
                id: mockUser.id,
                email: mockUser.email,
                name: mockUser.name,
                plan: mockUser.plan
            });
            expect(mockNext).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });

        it('should handle missing authorization header', async () => {
            await authenticate(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'Authorization header missing',
                code: 'MISSING_AUTH_HEADER'
            });
            expect(mockNext).not.toHaveBeenCalled();
        });

        it('should handle missing token', async () => {
            mockRequest.headers = {
                authorization: 'Bearer '
            };

            await authenticate(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'Token missing from authorization header',
                code: 'MISSING_TOKEN'
            });
            expect(mockNext).not.toHaveBeenCalled();
        });

        it('should handle invalid token', async () => {
            mockRequest.headers = {
                authorization: 'Bearer invalid-token'
            };

            mockJwtService.verifyAccessToken.mockImplementation(() => {
                throw new Error('Invalid token');
            });

            await authenticate(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'Invalid token',
                code: 'INVALID_TOKEN'
            });
            expect(mockNext).not.toHaveBeenCalled();
        });

        it('should handle user not found', async () => {
            mockRequest.headers = {
                authorization: 'Bearer valid-token'
            };

            mockJwtService.verifyAccessToken.mockReturnValue(mockPayload);
            mockUserModel.findById.mockResolvedValue(null);

            await authenticate(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'User not found',
                code: 'USER_NOT_FOUND'
            });
            expect(mockNext).not.toHaveBeenCalled();
        });

        it('should handle authorization header without Bearer prefix', async () => {
            mockRequest.headers = {
                authorization: 'valid-token'
            };

            mockJwtService.verifyAccessToken.mockReturnValue(mockPayload);
            mockUserModel.findById.mockResolvedValue(mockUser);

            await authenticate(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockJwtService.verifyAccessToken).toHaveBeenCalledWith('valid-token');
            expect(mockNext).toHaveBeenCalled();
        });

        it('should handle database errors', async () => {
            mockRequest.headers = {
                authorization: 'Bearer valid-token'
            };

            mockJwtService.verifyAccessToken.mockReturnValue(mockPayload);
            mockUserModel.findById.mockRejectedValue(new Error('Database error'));

            await authenticate(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockResponse.status).toHaveBeenCalledWith(500);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'Internal server error during authentication',
                code: 'AUTH_INTERNAL_ERROR'
            });
            expect(mockNext).not.toHaveBeenCalled();
        });
    });

    describe('requirePlan', () => {
        beforeEach(() => {
            mockRequest.user = {
                id: mockUser.id,
                email: mockUser.email,
                name: mockUser.name,
                plan: UserPlan.FREE
            };
        });

        it('should allow access for matching plan', () => {
            const middleware = requirePlan(UserPlan.FREE);
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockNext).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });

        it('should allow access for multiple matching plans', () => {
            const middleware = requirePlan(UserPlan.FREE, UserPlan.PRO);
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockNext).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });

        it('should deny access for insufficient plan', () => {
            const middleware = requirePlan(UserPlan.PRO);
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockResponse.status).toHaveBeenCalledWith(403);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'Access denied. Required plan: pro',
                code: 'INSUFFICIENT_PLAN',
                requiredPlans: [UserPlan.PRO],
                currentPlan: UserPlan.FREE
            });
            expect(mockNext).not.toHaveBeenCalled();
        });

        it('should require authentication', () => {
            mockRequest.user = undefined;
            const middleware = requirePlan(UserPlan.FREE);
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'Authentication required',
                code: 'AUTH_REQUIRED'
            });
            expect(mockNext).not.toHaveBeenCalled();
        });
    });

    describe('optionalAuth', () => {
        it('should authenticate valid token', async () => {
            mockRequest.headers = {
                authorization: 'Bearer valid-token'
            };

            mockJwtService.verifyAccessToken.mockReturnValue(mockPayload);
            mockUserModel.findById.mockResolvedValue(mockUser);

            await optionalAuth(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockRequest.user).toEqual({
                id: mockUser.id,
                email: mockUser.email,
                name: mockUser.name,
                plan: mockUser.plan
            });
            expect(mockNext).toHaveBeenCalled();
        });

        it('should continue without authentication when no header provided', async () => {
            await optionalAuth(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockRequest.user).toBeUndefined();
            expect(mockNext).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });

        it('should continue without authentication for invalid token', async () => {
            mockRequest.headers = {
                authorization: 'Bearer invalid-token'
            };

            mockJwtService.verifyAccessToken.mockImplementation(() => {
                throw new Error('Invalid token');
            });

            await optionalAuth(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockRequest.user).toBeUndefined();
            expect(mockNext).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });

        it('should continue without authentication when user not found', async () => {
            mockRequest.headers = {
                authorization: 'Bearer valid-token'
            };

            mockJwtService.verifyAccessToken.mockReturnValue(mockPayload);
            mockUserModel.findById.mockResolvedValue(null);

            await optionalAuth(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockRequest.user).toBeUndefined();
            expect(mockNext).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });
    });

    describe('requireOwnership', () => {
        beforeEach(() => {
            mockRequest.user = {
                id: mockUser.id,
                email: mockUser.email,
                name: mockUser.name,
                plan: UserPlan.FREE
            };
        });

        it('should allow access when user owns resource', () => {
            mockRequest.params = { userId: mockUser.id };
            const middleware = requireOwnership();
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockNext).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });

        it('should allow access when no resource user ID provided', () => {
            mockRequest.params = {};
            mockRequest.body = {};
            const middleware = requireOwnership();
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockNext).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });

        it('should deny access when user does not own resource', () => {
            mockRequest.params = { userId: 'different-user-id' };
            const middleware = requireOwnership();
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockResponse.status).toHaveBeenCalledWith(403);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'Access denied. You can only access your own resources.',
                code: 'OWNERSHIP_REQUIRED'
            });
            expect(mockNext).not.toHaveBeenCalled();
        });

        it('should check custom field name', () => {
            mockRequest.params = { projectUserId: mockUser.id };
            const middleware = requireOwnership('projectUserId');
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockNext).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });

        it('should check body for resource user ID', () => {
            mockRequest.params = {};
            mockRequest.body = { userId: mockUser.id };
            const middleware = requireOwnership();
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockNext).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });

        it('should require authentication', () => {
            mockRequest.user = undefined;
            mockRequest.params = { userId: 'some-user-id' };
            const middleware = requireOwnership();
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                error: 'Authentication required',
                code: 'AUTH_REQUIRED'
            });
            expect(mockNext).not.toHaveBeenCalled();
        });
    });
});