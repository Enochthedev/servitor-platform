import { AuthService } from '@/services/AuthService';
import { userModel } from '@database/models/User';
import { UserPlan } from '@database/models/types';
import { jwtService } from '@/utils/jwt';

// Mock the user model
jest.mock('../../../../../database/models/User');
jest.mock('../../utils/jwt');

const mockUserModel = userModel as jest.Mocked<typeof userModel>;
const mockJwtService = jwtService as jest.Mocked<typeof jwtService>;

describe('AuthService', () => {
    const mockUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        name: 'Test User',
        passwordHash: '$2b$12$hashedpassword',
        plan: UserPlan.FREE,
        settings: {
            notifications: { email: true, webhook: false, sms: false },
            privacy: { publicProfile: false, shareMetrics: true },
            defaultAlertThresholds: { latency: 500, errorRate: 5.0, availability: 99.0 }
        },
        createdAt: new Date(),
        updatedAt: new Date()
    };

    const mockTokens = {
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token'
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('register', () => {
        const registerData = {
            email: 'test@example.com',
            name: 'Test User',
            password: 'StrongPassword123!',
            plan: UserPlan.FREE
        };

        it('should register a new user successfully', async () => {
            mockUserModel.findByEmail.mockResolvedValue(null);
            mockUserModel.createUser.mockResolvedValue(mockUser);
            mockJwtService.generateTokenPair.mockReturnValue(mockTokens);

            const result = await AuthService.register(registerData);

            expect(mockUserModel.findByEmail).toHaveBeenCalledWith('test@example.com');
            expect(mockUserModel.createUser).toHaveBeenCalledWith(
                expect.objectContaining({
                    email: 'test@example.com',
                    name: 'Test User',
                    password: 'StrongPassword123!',
                    plan: UserPlan.FREE
                })
            );
            expect(mockJwtService.generateTokenPair).toHaveBeenCalledWith({
                userId: mockUser.id,
                email: mockUser.email,
                plan: mockUser.plan
            });

            expect(result).toEqual({
                user: {
                    id: mockUser.id,
                    email: mockUser.email,
                    name: mockUser.name,
                    plan: mockUser.plan
                },
                tokens: mockTokens
            });
        });

        it('should throw error if email already exists', async () => {
            mockUserModel.findByEmail.mockResolvedValue(mockUser);

            await expect(AuthService.register(registerData)).rejects.toThrow('Email already registered');
            expect(mockUserModel.createUser).not.toHaveBeenCalled();
        });

        it('should throw error for invalid email format', async () => {
            const invalidEmailData = { ...registerData, email: 'invalid-email' };

            await expect(AuthService.register(invalidEmailData)).rejects.toThrow('Invalid email format');
            expect(mockUserModel.findByEmail).not.toHaveBeenCalled();
        });

        it('should throw error for weak password', async () => {
            const weakPasswordData = { ...registerData, password: 'weak' };

            mockUserModel.findByEmail.mockResolvedValue(null); // No existing user

            await expect(AuthService.register(weakPasswordData)).rejects.toThrow('Password validation failed');
        });

        it('should normalize email to lowercase', async () => {
            const upperCaseEmailData = { ...registerData, email: 'TEST@EXAMPLE.COM' };

            mockUserModel.findByEmail.mockResolvedValue(null);
            mockUserModel.createUser.mockResolvedValue(mockUser);
            mockJwtService.generateTokenPair.mockReturnValue(mockTokens);

            await AuthService.register(upperCaseEmailData);

            expect(mockUserModel.findByEmail).toHaveBeenCalledWith('test@example.com');
        });
    });

    describe('login', () => {
        const loginCredentials = {
            email: 'test@example.com',
            password: 'StrongPassword123!'
        };

        it('should login user successfully', async () => {
            mockUserModel.findByEmail.mockResolvedValue(mockUser);
            mockUserModel.verifyPassword.mockResolvedValue(true);
            mockJwtService.generateTokenPair.mockReturnValue(mockTokens);

            const result = await AuthService.login(loginCredentials);

            expect(mockUserModel.findByEmail).toHaveBeenCalledWith('test@example.com');
            expect(mockUserModel.verifyPassword).toHaveBeenCalledWith(mockUser, 'StrongPassword123!');
            expect(mockJwtService.generateTokenPair).toHaveBeenCalledWith({
                userId: mockUser.id,
                email: mockUser.email,
                plan: mockUser.plan
            });

            expect(result).toEqual({
                user: {
                    id: mockUser.id,
                    email: mockUser.email,
                    name: mockUser.name,
                    plan: mockUser.plan
                },
                tokens: mockTokens
            });
        });

        it('should throw error for non-existent user', async () => {
            mockUserModel.findByEmail.mockResolvedValue(null);

            await expect(AuthService.login(loginCredentials)).rejects.toThrow('Invalid email or password');
            expect(mockUserModel.verifyPassword).not.toHaveBeenCalled();
        });

        it('should throw error for incorrect password', async () => {
            mockUserModel.findByEmail.mockResolvedValue(mockUser);
            mockUserModel.verifyPassword.mockResolvedValue(false);

            await expect(AuthService.login(loginCredentials)).rejects.toThrow('Invalid email or password');
            expect(mockJwtService.generateTokenPair).not.toHaveBeenCalled();
        });
    });

    describe('refreshToken', () => {
        const refreshToken = 'valid-refresh-token';
        const mockPayload = {
            userId: mockUser.id,
            email: mockUser.email,
            plan: mockUser.plan,
            iat: 1234567890,
            exp: 1234567890
        };

        it('should refresh token successfully', async () => {
            mockJwtService.verifyRefreshToken.mockReturnValue(mockPayload);
            mockUserModel.findById.mockResolvedValue(mockUser);
            mockJwtService.refreshAccessToken.mockReturnValue('new-access-token');

            const result = await AuthService.refreshToken(refreshToken);

            expect(mockJwtService.verifyRefreshToken).toHaveBeenCalledWith(refreshToken);
            expect(mockUserModel.findById).toHaveBeenCalledWith(mockUser.id);
            expect(mockJwtService.refreshAccessToken).toHaveBeenCalledWith(refreshToken);

            expect(result).toEqual({
                accessToken: 'new-access-token'
            });
        });

        it('should throw error for invalid refresh token', async () => {
            mockJwtService.verifyRefreshToken.mockImplementation(() => {
                throw new Error('Invalid token');
            });

            await expect(AuthService.refreshToken(refreshToken)).rejects.toThrow('Invalid refresh token');
            expect(mockUserModel.findById).not.toHaveBeenCalled();
        });

        it('should throw error if user not found', async () => {
            mockJwtService.verifyRefreshToken.mockReturnValue(mockPayload);
            mockUserModel.findById.mockResolvedValue(null);

            await expect(AuthService.refreshToken(refreshToken)).rejects.toThrow('Invalid refresh token');
        });
    });

    describe('getProfile', () => {
        it('should return user profile', async () => {
            mockUserModel.findById.mockResolvedValue(mockUser);

            const result = await AuthService.getProfile(mockUser.id);

            expect(mockUserModel.findById).toHaveBeenCalledWith(mockUser.id);
            expect(result).toBe(mockUser);
        });

        it('should return null if user not found', async () => {
            mockUserModel.findById.mockResolvedValue(null);

            const result = await AuthService.getProfile(mockUser.id);

            expect(result).toBeNull();
        });
    });

    describe('updateProfile', () => {
        const updates = {
            name: 'Updated Name',
            email: 'updated@example.com'
        };

        it('should update user profile successfully', async () => {
            const updatedUser = { ...mockUser, ...updates };

            mockUserModel.findById.mockResolvedValue(mockUser);
            mockUserModel.isEmailTaken.mockResolvedValue(false);
            mockUserModel.update.mockResolvedValue(updatedUser);

            const result = await AuthService.updateProfile(mockUser.id, updates);

            expect(mockUserModel.findById).toHaveBeenCalledWith(mockUser.id);
            expect(mockUserModel.isEmailTaken).toHaveBeenCalledWith('updated@example.com', mockUser.id);
            expect(mockUserModel.update).toHaveBeenCalledWith(mockUser.id, {
                name: 'Updated Name',
                email: 'updated@example.com'
            });

            expect(result).toBe(updatedUser);
        });

        it('should throw error if user not found', async () => {
            mockUserModel.findById.mockResolvedValue(null);

            await expect(AuthService.updateProfile(mockUser.id, updates)).rejects.toThrow('User not found');
            expect(mockUserModel.update).not.toHaveBeenCalled();
        });

        it('should throw error if email already taken', async () => {
            mockUserModel.findById.mockResolvedValue(mockUser);
            mockUserModel.isEmailTaken.mockResolvedValue(true);

            await expect(AuthService.updateProfile(mockUser.id, updates)).rejects.toThrow('Email already registered');
            expect(mockUserModel.update).not.toHaveBeenCalled();
        });

        it('should throw error for invalid email format', async () => {
            const invalidEmailUpdates = { ...updates, email: 'invalid-email' };

            mockUserModel.findById.mockResolvedValue(mockUser);

            await expect(AuthService.updateProfile(mockUser.id, invalidEmailUpdates)).rejects.toThrow('Invalid email format');
            expect(mockUserModel.isEmailTaken).not.toHaveBeenCalled();
        });
    });

    describe('changePassword', () => {
        const currentPassword = 'CurrentPassword123!';
        const newPassword = 'NewPassword123!';

        it('should change password successfully', async () => {
            mockUserModel.findById.mockResolvedValue(mockUser);
            mockUserModel.verifyPassword.mockResolvedValue(true);
            mockUserModel.updatePassword.mockResolvedValue(mockUser);

            await AuthService.changePassword(mockUser.id, currentPassword, newPassword);

            expect(mockUserModel.findById).toHaveBeenCalledWith(mockUser.id);
            expect(mockUserModel.verifyPassword).toHaveBeenCalledWith(mockUser, currentPassword);
            expect(mockUserModel.updatePassword).toHaveBeenCalledWith(mockUser.id, newPassword);
        });

        it('should throw error if user not found', async () => {
            mockUserModel.findById.mockResolvedValue(null);

            await expect(AuthService.changePassword(mockUser.id, currentPassword, newPassword))
                .rejects.toThrow('User not found');
            expect(mockUserModel.verifyPassword).not.toHaveBeenCalled();
        });

        it('should throw error for incorrect current password', async () => {
            mockUserModel.findById.mockResolvedValue(mockUser);
            mockUserModel.verifyPassword.mockResolvedValue(false);

            await expect(AuthService.changePassword(mockUser.id, currentPassword, newPassword))
                .rejects.toThrow('Current password is incorrect');
            expect(mockUserModel.updatePassword).not.toHaveBeenCalled();
        });

        it('should throw error for weak new password', async () => {
            const weakNewPassword = 'weak';

            mockUserModel.findById.mockResolvedValue(mockUser);
            mockUserModel.verifyPassword.mockResolvedValue(true);

            await expect(AuthService.changePassword(mockUser.id, currentPassword, weakNewPassword))
                .rejects.toThrow('Password validation failed');
            expect(mockUserModel.updatePassword).not.toHaveBeenCalled();
        });
    });

    describe('validateToken', () => {
        const token = 'valid-token';
        const mockPayload = {
            userId: mockUser.id,
            email: mockUser.email,
            plan: mockUser.plan,
            iat: 1234567890,
            exp: 1234567890
        };

        it('should validate token and return user', async () => {
            mockJwtService.verifyAccessToken.mockReturnValue(mockPayload);
            mockUserModel.findById.mockResolvedValue(mockUser);

            const result = await AuthService.validateToken(token);

            expect(mockJwtService.verifyAccessToken).toHaveBeenCalledWith(token);
            expect(mockUserModel.findById).toHaveBeenCalledWith(mockUser.id);
            expect(result).toBe(mockUser);
        });

        it('should return null for invalid token', async () => {
            mockJwtService.verifyAccessToken.mockImplementation(() => {
                throw new Error('Invalid token');
            });

            const result = await AuthService.validateToken(token);

            expect(result).toBeNull();
            expect(mockUserModel.findById).not.toHaveBeenCalled();
        });

        it('should return null if user not found', async () => {
            mockJwtService.verifyAccessToken.mockReturnValue(mockPayload);
            mockUserModel.findById.mockResolvedValue(null);

            const result = await AuthService.validateToken(token);

            expect(result).toBeNull();
        });
    });
});