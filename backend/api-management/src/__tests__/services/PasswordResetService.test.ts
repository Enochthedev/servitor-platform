import { PasswordResetService } from '@/services/PasswordResetService';
import { userModel } from '@database/models/User';
import { db } from '@database/utils/connection';

// Mock dependencies
jest.mock('../../../../../database/models/User');
jest.mock('../../../../../database/utils/connection');

const mockUserModel = userModel as jest.Mocked<typeof userModel>;
const mockDb = db as jest.Mocked<typeof db>;

describe('PasswordResetService', () => {
    const mockUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        name: 'Test User',
        passwordHash: 'hashed-password',
        plan: 'free',
        settings: {},
        createdAt: new Date(),
        updatedAt: new Date()
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('generateResetToken', () => {
        it('should generate reset token for existing user', async () => {
            mockUserModel.findByEmail.mockResolvedValue(mockUser);
            mockDb.query.mockResolvedValue({ rows: [{ id: 'token-id' }] });

            const result = await PasswordResetService.generateResetToken('test@example.com');

            expect(result).not.toBeNull();
            expect(result!.token).toBeDefined();
            expect(typeof result!.token).toBe('string');
            expect(result!.token.length).toBe(64); // 32 bytes = 64 hex chars
            expect(result!.user).toBe(mockUser);
            expect(mockUserModel.findByEmail).toHaveBeenCalledWith('test@example.com');
            expect(mockDb.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO password_reset_tokens'),
                expect.arrayContaining([mockUser.id, expect.any(String), expect.any(Date)])
            );
        });

        it('should return null for non-existent user', async () => {
            mockUserModel.findByEmail.mockResolvedValue(null);

            const result = await PasswordResetService.generateResetToken('nonexistent@example.com');

            expect(result).toBeNull();
            expect(mockUserModel.findByEmail).toHaveBeenCalledWith('nonexistent@example.com');
            expect(mockDb.query).not.toHaveBeenCalled();
        });

        it('should handle database errors', async () => {
            mockUserModel.findByEmail.mockResolvedValue(mockUser);
            mockDb.query.mockRejectedValue(new Error('Database error'));

            await expect(PasswordResetService.generateResetToken('test@example.com'))
                .rejects.toThrow('Failed to generate password reset token');
        });

        it('should normalize email to lowercase', async () => {
            mockUserModel.findByEmail.mockResolvedValue(mockUser);
            mockDb.query.mockResolvedValue({ rows: [{ id: 'token-id' }] });

            await PasswordResetService.generateResetToken('TEST@EXAMPLE.COM');

            expect(mockUserModel.findByEmail).toHaveBeenCalledWith('test@example.com');
        });
    });

    describe('verifyResetToken', () => {
        const validToken = 'valid-token-123';
        const expiredToken = 'expired-token-123';
        const usedToken = 'used-token-123';

        it('should verify valid token', async () => {
            const futureDate = new Date();
            futureDate.setHours(futureDate.getHours() + 1);

            mockDb.query.mockResolvedValue({
                rows: [{
                    user_id: mockUser.id,
                    expires_at: futureDate.toISOString(),
                    used: false
                }]
            });

            const result = await PasswordResetService.verifyResetToken(validToken);

            expect(result.isValid).toBe(true);
            expect(result.userId).toBe(mockUser.id);
            expect(mockDb.query).toHaveBeenCalledWith(
                expect.stringContaining('SELECT user_id, expires_at, used'),
                [validToken]
            );
        });

        it('should reject expired token', async () => {
            const pastDate = new Date();
            pastDate.setHours(pastDate.getHours() - 1);

            mockDb.query.mockResolvedValue({
                rows: [{
                    user_id: mockUser.id,
                    expires_at: pastDate.toISOString(),
                    used: false
                }]
            });

            const result = await PasswordResetService.verifyResetToken(expiredToken);

            expect(result.isValid).toBe(false);
            expect(result.userId).toBe(mockUser.id);
        });

        it('should reject used token', async () => {
            const futureDate = new Date();
            futureDate.setHours(futureDate.getHours() + 1);

            mockDb.query.mockResolvedValue({
                rows: [{
                    user_id: mockUser.id,
                    expires_at: futureDate.toISOString(),
                    used: true
                }]
            });

            const result = await PasswordResetService.verifyResetToken(usedToken);

            expect(result.isValid).toBe(false);
            expect(result.userId).toBe(mockUser.id);
        });

        it('should reject non-existent token', async () => {
            mockDb.query.mockResolvedValue({ rows: [] });

            const result = await PasswordResetService.verifyResetToken('non-existent-token');

            expect(result.isValid).toBe(false);
            expect(result.userId).toBe('');
        });

        it('should handle database errors gracefully', async () => {
            mockDb.query.mockRejectedValue(new Error('Database error'));

            const result = await PasswordResetService.verifyResetToken(validToken);

            expect(result.isValid).toBe(false);
            expect(result.userId).toBe('');
        });
    });

    describe('markTokenAsUsed', () => {
        it('should mark token as used', async () => {
            mockDb.query.mockResolvedValue({ rowCount: 1 });

            await PasswordResetService.markTokenAsUsed('valid-token');

            expect(mockDb.query).toHaveBeenCalledWith(
                expect.stringContaining('UPDATE password_reset_tokens'),
                ['valid-token']
            );
        });

        it('should handle database errors', async () => {
            mockDb.query.mockRejectedValue(new Error('Database error'));

            await expect(PasswordResetService.markTokenAsUsed('valid-token'))
                .rejects.toThrow('Failed to mark token as used');
        });
    });

    describe('resetPassword', () => {
        const validToken = 'valid-token';
        const newPassword = 'NewPassword123!';

        it('should reset password successfully', async () => {
            // Mock verifyResetToken to return valid
            jest.spyOn(PasswordResetService, 'verifyResetToken')
                .mockResolvedValue({ userId: mockUser.id, isValid: true });

            // Mock markTokenAsUsed
            jest.spyOn(PasswordResetService, 'markTokenAsUsed')
                .mockResolvedValue();

            mockUserModel.updatePassword.mockResolvedValue(mockUser);

            const result = await PasswordResetService.resetPassword(validToken, newPassword);

            expect(result.success).toBe(true);
            expect(result.error).toBeUndefined();
            expect(mockUserModel.updatePassword).toHaveBeenCalledWith(mockUser.id, newPassword);
        });

        it('should fail for invalid token', async () => {
            jest.spyOn(PasswordResetService, 'verifyResetToken')
                .mockResolvedValue({ userId: '', isValid: false });

            const result = await PasswordResetService.resetPassword('invalid-token', newPassword);

            expect(result.success).toBe(false);
            expect(result.error).toBe('Invalid or expired reset token');
            expect(mockUserModel.updatePassword).not.toHaveBeenCalled();
        });

        it('should handle password update errors', async () => {
            jest.spyOn(PasswordResetService, 'verifyResetToken')
                .mockResolvedValue({ userId: mockUser.id, isValid: true });

            mockUserModel.updatePassword.mockRejectedValue(new Error('Update failed'));

            const result = await PasswordResetService.resetPassword(validToken, newPassword);

            expect(result.success).toBe(false);
            expect(result.error).toBe('Failed to reset password');
        });
    });

    describe('cleanupExpiredTokens', () => {
        it('should clean up expired tokens', async () => {
            mockDb.query.mockResolvedValue({ rowCount: 5 });

            const deletedCount = await PasswordResetService.cleanupExpiredTokens();

            expect(deletedCount).toBe(5);
            expect(mockDb.query).toHaveBeenCalledWith(
                expect.stringContaining('DELETE FROM password_reset_tokens')
            );
        });

        it('should handle database errors', async () => {
            mockDb.query.mockRejectedValue(new Error('Database error'));

            const deletedCount = await PasswordResetService.cleanupExpiredTokens();

            expect(deletedCount).toBe(0);
        });
    });

    describe('getTokenInfo', () => {
        it('should return token info', async () => {
            const tokenData = {
                id: 'token-id',
                user_id: mockUser.id,
                token: 'test-token',
                expires_at: new Date().toISOString(),
                used: false,
                created_at: new Date().toISOString()
            };

            mockDb.query.mockResolvedValue({ rows: [tokenData] });

            const result = await PasswordResetService.getTokenInfo('test-token');

            expect(result).not.toBeNull();
            expect(result!.id).toBe(tokenData.id);
            expect(result!.userId).toBe(tokenData.user_id);
            expect(result!.token).toBe(tokenData.token);
            expect(result!.used).toBe(tokenData.used);
        });

        it('should return null for non-existent token', async () => {
            mockDb.query.mockResolvedValue({ rows: [] });

            const result = await PasswordResetService.getTokenInfo('non-existent');

            expect(result).toBeNull();
        });

        it('should handle database errors', async () => {
            mockDb.query.mockRejectedValue(new Error('Database error'));

            const result = await PasswordResetService.getTokenInfo('test-token');

            expect(result).toBeNull();
        });
    });
});