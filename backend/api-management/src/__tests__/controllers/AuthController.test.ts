import request from 'supertest';
import express from 'express';
import { AuthController } from '@/controllers/AuthController';
import { AuthService } from '@/services/AuthService';
import { authenticate } from '@/middleware/auth';
import { UserPlan } from '@database/models/types';

// Mock the AuthService
jest.mock('../../services/AuthService');
jest.mock('../../middleware/auth');

const mockAuthService = AuthService as jest.Mocked<typeof AuthService>;
const mockAuthenticate = authenticate as jest.MockedFunction<typeof authenticate>;

// Create test app
const app = express();
app.use(express.json());

// Add routes
app.post('/register', AuthController.register);
app.post('/login', AuthController.login);
app.post('/refresh-token', AuthController.refreshToken);
app.get('/profile', authenticate, AuthController.getProfile);
app.put('/profile', authenticate, AuthController.updateProfile);
app.post('/change-password', authenticate, AuthController.changePassword);
app.post('/logout', authenticate, AuthController.logout);
app.post('/validate-token', AuthController.validateToken);

describe('AuthController', () => {
    const mockUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        name: 'Test User',
        plan: UserPlan.FREE
    };

    const mockTokens = {
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token'
    };

    const mockAuthResponse = {
        user: mockUser,
        tokens: mockTokens
    };

    beforeEach(() => {
        jest.clearAllMocks();

        // Mock authenticate middleware to add user to request
        mockAuthenticate.mockImplementation((req: any, res, next) => {
            req.user = mockUser;
            next();
        });
    });

    describe('POST /register', () => {
        const registerData = {
            email: 'test@example.com',
            name: 'Test User',
            password: 'StrongPassword123!'
        };

        it('should register user successfully', async () => {
            mockAuthService.register.mockResolvedValue(mockAuthResponse);

            const response = await request(app)
                .post('/register')
                .send(registerData);

            expect(response.status).toBe(201);
            expect(response.body).toEqual({
                message: 'User registered successfully',
                user: mockUser,
                tokens: mockTokens
            });
            expect(mockAuthService.register).toHaveBeenCalledWith({
                ...registerData,
                plan: UserPlan.FREE
            });
        });

        it('should return 400 for missing required fields', async () => {
            const response = await request(app)
                .post('/register')
                .send({ email: 'test@example.com' }); // missing name and password

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Missing required fields',
                code: 'MISSING_FIELDS',
                required: ['email', 'name', 'password']
            });
            expect(mockAuthService.register).not.toHaveBeenCalled();
        });

        it('should return 400 for invalid plan', async () => {
            const response = await request(app)
                .post('/register')
                .send({ ...registerData, plan: 'invalid-plan' });

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Invalid plan',
                code: 'INVALID_PLAN',
                validPlans: Object.values(UserPlan)
            });
            expect(mockAuthService.register).not.toHaveBeenCalled();
        });

        it('should return 409 for existing email', async () => {
            mockAuthService.register.mockRejectedValue(new Error('Email already registered'));

            const response = await request(app)
                .post('/register')
                .send(registerData);

            expect(response.status).toBe(409);
            expect(response.body).toEqual({
                error: 'Email already registered',
                code: 'EMAIL_ALREADY_EXISTS'
            });
        });

        it('should return 400 for password validation failure', async () => {
            mockAuthService.register.mockRejectedValue(new Error('Password validation failed: too weak'));

            const response = await request(app)
                .post('/register')
                .send(registerData);

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Password validation failed: too weak',
                code: 'INVALID_PASSWORD'
            });
        });
    });

    describe('POST /login', () => {
        const loginData = {
            email: 'test@example.com',
            password: 'StrongPassword123!'
        };

        it('should login user successfully', async () => {
            mockAuthService.login.mockResolvedValue(mockAuthResponse);

            const response = await request(app)
                .post('/login')
                .send(loginData);

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                message: 'Login successful',
                user: mockUser,
                tokens: mockTokens
            });
            expect(mockAuthService.login).toHaveBeenCalledWith(loginData);
        });

        it('should return 400 for missing credentials', async () => {
            const response = await request(app)
                .post('/login')
                .send({ email: 'test@example.com' }); // missing password

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Missing required fields',
                code: 'MISSING_FIELDS',
                required: ['email', 'password']
            });
            expect(mockAuthService.login).not.toHaveBeenCalled();
        });

        it('should return 401 for invalid credentials', async () => {
            mockAuthService.login.mockRejectedValue(new Error('Invalid email or password'));

            const response = await request(app)
                .post('/login')
                .send(loginData);

            expect(response.status).toBe(401);
            expect(response.body).toEqual({
                error: 'Invalid email or password',
                code: 'INVALID_CREDENTIALS'
            });
        });
    });

    describe('POST /refresh-token', () => {
        const refreshTokenData = {
            refreshToken: 'valid-refresh-token'
        };

        it('should refresh token successfully', async () => {
            mockAuthService.refreshToken.mockResolvedValue({ accessToken: 'new-access-token' });

            const response = await request(app)
                .post('/refresh-token')
                .send(refreshTokenData);

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                message: 'Token refreshed successfully',
                accessToken: 'new-access-token'
            });
            expect(mockAuthService.refreshToken).toHaveBeenCalledWith('valid-refresh-token');
        });

        it('should return 400 for missing refresh token', async () => {
            const response = await request(app)
                .post('/refresh-token')
                .send({});

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Refresh token is required',
                code: 'MISSING_REFRESH_TOKEN'
            });
            expect(mockAuthService.refreshToken).not.toHaveBeenCalled();
        });

        it('should return 401 for invalid refresh token', async () => {
            mockAuthService.refreshToken.mockRejectedValue(new Error('Invalid refresh token'));

            const response = await request(app)
                .post('/refresh-token')
                .send(refreshTokenData);

            expect(response.status).toBe(401);
            expect(response.body).toEqual({
                error: 'Invalid refresh token',
                code: 'INVALID_REFRESH_TOKEN'
            });
        });
    });

    describe('GET /profile', () => {
        const mockFullUser = {
            ...mockUser,
            passwordHash: 'hashed-password',
            settings: {},
            createdAt: new Date(),
            updatedAt: new Date()
        };

        it('should get user profile successfully', async () => {
            mockAuthService.getProfile.mockResolvedValue(mockFullUser);

            const response = await request(app)
                .get('/profile')
                .set('Authorization', 'Bearer valid-token');

            expect(response.status).toBe(200);
            expect(response.body.user).toBeDefined();
            expect(response.body.user.passwordHash).toBeUndefined(); // Should be removed
            expect(mockAuthService.getProfile).toHaveBeenCalledWith(mockUser.id);
        });

        it('should return 404 if user not found', async () => {
            mockAuthService.getProfile.mockResolvedValue(null);

            const response = await request(app)
                .get('/profile')
                .set('Authorization', 'Bearer valid-token');

            expect(response.status).toBe(404);
            expect(response.body).toEqual({
                error: 'User not found',
                code: 'USER_NOT_FOUND'
            });
        });
    });

    describe('PUT /profile', () => {
        const updateData = {
            name: 'Updated Name',
            email: 'updated@example.com'
        };

        const mockUpdatedUser = {
            ...mockUser,
            ...updateData,
            passwordHash: 'hashed-password',
            settings: {},
            createdAt: new Date(),
            updatedAt: new Date()
        };

        it('should update profile successfully', async () => {
            mockAuthService.updateProfile.mockResolvedValue(mockUpdatedUser);

            const response = await request(app)
                .put('/profile')
                .set('Authorization', 'Bearer valid-token')
                .send(updateData);

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                message: 'Profile updated successfully',
                user: expect.objectContaining({
                    name: 'Updated Name',
                    email: 'updated@example.com'
                })
            });
            expect(response.body.user.passwordHash).toBeUndefined();
            expect(mockAuthService.updateProfile).toHaveBeenCalledWith(mockUser.id, updateData);
        });

        it('should return 400 if no updates provided', async () => {
            const response = await request(app)
                .put('/profile')
                .set('Authorization', 'Bearer valid-token')
                .send({});

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'At least one field (name or email) is required',
                code: 'NO_UPDATES_PROVIDED'
            });
            expect(mockAuthService.updateProfile).not.toHaveBeenCalled();
        });

        it('should return 409 for existing email', async () => {
            mockAuthService.updateProfile.mockRejectedValue(new Error('Email already registered'));

            const response = await request(app)
                .put('/profile')
                .set('Authorization', 'Bearer valid-token')
                .send(updateData);

            expect(response.status).toBe(409);
            expect(response.body).toEqual({
                error: 'Email already registered',
                code: 'EMAIL_ALREADY_EXISTS'
            });
        });
    });

    describe('POST /change-password', () => {
        const passwordData = {
            currentPassword: 'CurrentPassword123!',
            newPassword: 'NewPassword123!'
        };

        it('should change password successfully', async () => {
            mockAuthService.changePassword.mockResolvedValue();

            const response = await request(app)
                .post('/change-password')
                .set('Authorization', 'Bearer valid-token')
                .send(passwordData);

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                message: 'Password changed successfully'
            });
            expect(mockAuthService.changePassword).toHaveBeenCalledWith(
                mockUser.id,
                'CurrentPassword123!',
                'NewPassword123!'
            );
        });

        it('should return 400 for missing fields', async () => {
            const response = await request(app)
                .post('/change-password')
                .set('Authorization', 'Bearer valid-token')
                .send({ currentPassword: 'CurrentPassword123!' }); // missing newPassword

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Current password and new password are required',
                code: 'MISSING_FIELDS',
                required: ['currentPassword', 'newPassword']
            });
            expect(mockAuthService.changePassword).not.toHaveBeenCalled();
        });

        it('should return 400 for incorrect current password', async () => {
            mockAuthService.changePassword.mockRejectedValue(new Error('Current password is incorrect'));

            const response = await request(app)
                .post('/change-password')
                .set('Authorization', 'Bearer valid-token')
                .send(passwordData);

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Current password is incorrect',
                code: 'INCORRECT_CURRENT_PASSWORD'
            });
        });
    });

    describe('POST /validate-token', () => {
        const mockFullUser = {
            ...mockUser,
            passwordHash: 'hashed-password',
            settings: {},
            createdAt: new Date(),
            updatedAt: new Date()
        };

        it('should validate token successfully', async () => {
            mockAuthService.validateToken.mockResolvedValue(mockFullUser);

            const response = await request(app)
                .post('/validate-token')
                .set('Authorization', 'Bearer valid-token');

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                valid: true,
                user: expect.objectContaining({
                    id: mockUser.id,
                    email: mockUser.email,
                    name: mockUser.name,
                    plan: mockUser.plan
                })
            });
            expect(response.body.user.passwordHash).toBeUndefined();
            expect(mockAuthService.validateToken).toHaveBeenCalledWith('valid-token');
        });

        it('should return 400 for missing authorization header', async () => {
            const response = await request(app)
                .post('/validate-token');

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Authorization header missing',
                code: 'MISSING_AUTH_HEADER'
            });
            expect(mockAuthService.validateToken).not.toHaveBeenCalled();
        });

        it('should return 401 for invalid token', async () => {
            mockAuthService.validateToken.mockResolvedValue(null);

            const response = await request(app)
                .post('/validate-token')
                .set('Authorization', 'Bearer invalid-token');

            expect(response.status).toBe(401);
            expect(response.body).toEqual({
                error: 'Invalid token',
                code: 'INVALID_TOKEN'
            });
        });
    });

    describe('POST /logout', () => {
        it('should logout successfully', async () => {
            mockAuthService.logout.mockResolvedValue();

            const response = await request(app)
                .post('/logout')
                .set('Authorization', 'Bearer valid-token');

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                message: 'Logout successful'
            });
            expect(mockAuthService.logout).toHaveBeenCalledWith(mockUser.id);
        });
    });
});