import request from 'supertest';
import express from 'express';
import { UserController } from '@/controllers/UserController';
import { userModel } from '@database/models/User';
import { authenticate } from '@/middleware/auth';
import { UserPlan } from '@database/models/types';

// Mock dependencies
jest.mock('../../../../../database/models/User');
jest.mock('../../middleware/auth');

const mockUserModel = userModel as jest.Mocked<typeof userModel>;
const mockAuthenticate = authenticate as jest.MockedFunction<typeof authenticate>;

// Create test app
const app = express();
app.use(express.json());

// Add routes
app.get('/users/check-email', UserController.checkEmailAvailability);
app.get('/users/stats', UserController.getUserStats);
app.get('/users/:userId', authenticate, UserController.getUserById);
app.put('/users/:userId/settings', authenticate, UserController.updateUserSettings);
app.delete('/users/:userId', authenticate, UserController.deleteUser);

describe('UserController', () => {
    const mockUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        name: 'Test User',
        plan: UserPlan.FREE,
        passwordHash: 'hashed-password',
        settings: {
            notifications: { email: true, webhook: false, sms: false },
            privacy: { publicProfile: false, shareMetrics: true },
            defaultAlertThresholds: { latency: 500, errorRate: 5.0, availability: 99.0 }
        },
        createdAt: new Date(),
        updatedAt: new Date()
    };

    beforeEach(() => {
        jest.clearAllMocks();

        // Mock authenticate middleware to add user to request
        mockAuthenticate.mockImplementation((req: any, res, next) => {
            req.user = {
                id: mockUser.id,
                email: mockUser.email,
                name: mockUser.name,
                plan: mockUser.plan
            };
            next();
        });
    });

    describe('GET /users/:userId', () => {
        it('should get user profile successfully', async () => {
            mockUserModel.findById.mockResolvedValue(mockUser);

            const response = await request(app)
                .get(`/users/${mockUser.id}`)
                .set('Authorization', 'Bearer valid-token');

            expect(response.status).toBe(200);
            expect(response.body.user).toBeDefined();
            expect(response.body.user.passwordHash).toBeUndefined(); // Should be removed
            expect(response.body.user.id).toBe(mockUser.id);
            expect(response.body.user.email).toBe(mockUser.email);
            expect(mockUserModel.findById).toHaveBeenCalledWith(mockUser.id);
        });

        it('should deny access to other users profile', async () => {
            const otherUserId = 'other-user-id';

            const response = await request(app)
                .get(`/users/${otherUserId}`)
                .set('Authorization', 'Bearer valid-token');

            expect(response.status).toBe(403);
            expect(response.body).toEqual({
                error: 'Access denied. You can only access your own profile.',
                code: 'ACCESS_DENIED'
            });
            expect(mockUserModel.findById).not.toHaveBeenCalled();
        });

        it('should return 404 if user not found', async () => {
            mockUserModel.findById.mockResolvedValue(null);

            const response = await request(app)
                .get(`/users/${mockUser.id}`)
                .set('Authorization', 'Bearer valid-token');

            expect(response.status).toBe(404);
            expect(response.body).toEqual({
                error: 'User not found',
                code: 'USER_NOT_FOUND'
            });
        });
    });

    describe('PUT /users/:userId/settings', () => {
        const newSettings = {
            notifications: { email: false, webhook: true, sms: false },
            privacy: { publicProfile: true, shareMetrics: false }
        };

        it('should update user settings successfully', async () => {
            const updatedUser = { ...mockUser, settings: newSettings };
            mockUserModel.updateSettings.mockResolvedValue(updatedUser);

            const response = await request(app)
                .put(`/users/${mockUser.id}/settings`)
                .set('Authorization', 'Bearer valid-token')
                .send({ settings: newSettings });

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                message: 'Settings updated successfully',
                user: expect.objectContaining({
                    id: mockUser.id,
                    settings: newSettings
                })
            });
            expect(response.body.user.passwordHash).toBeUndefined();
            expect(mockUserModel.updateSettings).toHaveBeenCalledWith(mockUser.id, newSettings);
        });

        it('should deny access to other users settings', async () => {
            const otherUserId = 'other-user-id';

            const response = await request(app)
                .put(`/users/${otherUserId}/settings`)
                .set('Authorization', 'Bearer valid-token')
                .send({ settings: newSettings });

            expect(response.status).toBe(403);
            expect(response.body).toEqual({
                error: 'Access denied. You can only update your own settings.',
                code: 'ACCESS_DENIED'
            });
            expect(mockUserModel.updateSettings).not.toHaveBeenCalled();
        });

        it('should return 400 if settings not provided', async () => {
            const response = await request(app)
                .put(`/users/${mockUser.id}/settings`)
                .set('Authorization', 'Bearer valid-token')
                .send({});

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Settings object is required',
                code: 'MISSING_SETTINGS'
            });
            expect(mockUserModel.updateSettings).not.toHaveBeenCalled();
        });

        it('should return 404 if user not found', async () => {
            mockUserModel.updateSettings.mockResolvedValue(null);

            const response = await request(app)
                .put(`/users/${mockUser.id}/settings`)
                .set('Authorization', 'Bearer valid-token')
                .send({ settings: newSettings });

            expect(response.status).toBe(404);
            expect(response.body).toEqual({
                error: 'User not found',
                code: 'USER_NOT_FOUND'
            });
        });
    });

    describe('DELETE /users/:userId', () => {
        it('should delete user successfully', async () => {
            mockUserModel.softDelete.mockResolvedValue(true);

            const response = await request(app)
                .delete(`/users/${mockUser.id}`)
                .set('Authorization', 'Bearer valid-token');

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                message: 'Account deleted successfully'
            });
            expect(mockUserModel.softDelete).toHaveBeenCalledWith(mockUser.id);
        });

        it('should deny access to delete other users', async () => {
            const otherUserId = 'other-user-id';

            const response = await request(app)
                .delete(`/users/${otherUserId}`)
                .set('Authorization', 'Bearer valid-token');

            expect(response.status).toBe(403);
            expect(response.body).toEqual({
                error: 'Access denied. You can only delete your own account.',
                code: 'ACCESS_DENIED'
            });
            expect(mockUserModel.softDelete).not.toHaveBeenCalled();
        });

        it('should return 404 if user not found', async () => {
            mockUserModel.softDelete.mockResolvedValue(false);

            const response = await request(app)
                .delete(`/users/${mockUser.id}`)
                .set('Authorization', 'Bearer valid-token');

            expect(response.status).toBe(404);
            expect(response.body).toEqual({
                error: 'User not found',
                code: 'USER_NOT_FOUND'
            });
        });
    });

    describe('GET /users/check-email', () => {
        it('should return email availability', async () => {
            mockUserModel.isEmailTaken.mockResolvedValue(false);

            const response = await request(app)
                .get('/users/check-email')
                .query({ email: 'available@example.com' });

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                email: 'available@example.com',
                available: true
            });
            expect(mockUserModel.isEmailTaken).toHaveBeenCalledWith('available@example.com');
        });

        it('should return email not available', async () => {
            mockUserModel.isEmailTaken.mockResolvedValue(true);

            const response = await request(app)
                .get('/users/check-email')
                .query({ email: 'taken@example.com' });

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                email: 'taken@example.com',
                available: false
            });
        });

        it('should return 400 if email not provided', async () => {
            const response = await request(app)
                .get('/users/check-email');

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Email parameter is required',
                code: 'MISSING_EMAIL'
            });
            expect(mockUserModel.isEmailTaken).not.toHaveBeenCalled();
        });
    });

    describe('GET /users/stats', () => {
        it('should return user statistics', async () => {
            const mockStats = {
                total: 100,
                byPlan: {
                    [UserPlan.FREE]: 80,
                    [UserPlan.PRO]: 15,
                    [UserPlan.ENTERPRISE]: 5
                },
                recentSignups: 10
            };

            mockUserModel.getStats.mockResolvedValue(mockStats);

            const response = await request(app)
                .get('/users/stats');

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                stats: mockStats
            });
            expect(mockUserModel.getStats).toHaveBeenCalled();
        });

        it('should handle database errors', async () => {
            mockUserModel.getStats.mockRejectedValue(new Error('Database error'));

            const response = await request(app)
                .get('/users/stats');

            expect(response.status).toBe(500);
            expect(response.body).toEqual({
                error: 'Internal server error',
                code: 'GET_STATS_ERROR'
            });
        });
    });
});