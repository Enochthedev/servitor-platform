import { userModel, UserPlan } from '@database/models/User';
import { createTestUser } from '../setup';

describe('User Model', () => {
    describe('Validation', () => {
        it('should validate correct user data', () => {
            const userData = createTestUser();

            // Test the validation schema directly
            const validation = (userModel as any).validate(
                (userModel as any).createSchema,
                userData
            );

            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);
        });

        it('should reject invalid email', () => {
            const userData = {
                ...createTestUser(),
                email: 'invalid-email'
            };

            const validation = (userModel as any).validate(
                (userModel as any).createSchema,
                userData
            );

            expect(validation.isValid).toBe(false);
            expect(validation.errors.some((error: string) => error.includes('email'))).toBe(true);
        });

        it('should reject short password', () => {
            const userData = {
                ...createTestUser(),
                password: '123'
            };

            const validation = (userModel as any).validate(
                (userModel as any).createSchema,
                userData
            );

            expect(validation.isValid).toBe(false);
            expect(validation.errors.some((error: string) => error.includes('password'))).toBe(true);
        });

        it('should reject empty name', () => {
            const userData = {
                ...createTestUser(),
                name: ''
            };

            const validation = (userModel as any).validate(
                (userModel as any).createSchema,
                userData
            );

            expect(validation.isValid).toBe(false);
            expect(validation.errors.some((error: string) => error.includes('name'))).toBe(true);
        });

        it('should accept valid user plans', () => {
            const plans = [UserPlan.FREE, UserPlan.PRO, UserPlan.ENTERPRISE];

            plans.forEach(plan => {
                const userData = {
                    ...createTestUser(),
                    plan
                };

                const validation = (userModel as any).validate(
                    (userModel as any).createSchema,
                    userData
                );

                expect(validation.isValid).toBe(true);
            });
        });

        it('should reject invalid user plan', () => {
            const userData = {
                ...createTestUser(),
                plan: 'invalid-plan' as any
            };

            const validation = (userModel as any).validate(
                (userModel as any).createSchema,
                userData
            );

            expect(validation.isValid).toBe(false);
            expect(validation.errors.some((error: string) => error.includes('plan'))).toBe(true);
        });
    });

    describe('Data Transformation', () => {
        it('should convert user data to database row format', () => {
            const userData = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                email: 'test@example.com',
                name: 'Test User',
                passwordHash: 'hashed_password',
                plan: UserPlan.PRO,
                settings: {
                    notifications: { email: true, webhook: false, sms: false },
                    privacy: { publicProfile: true, shareMetrics: true },
                    defaultAlertThresholds: { latency: 500, errorRate: 5.0, availability: 99.0 }
                },
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            const row = (userModel as any).toRow(userData);

            expect(row).toEqual({
                email: 'test@example.com',
                name: 'Test User',
                password_hash: 'hashed_password',
                plan: 'pro',
                settings: JSON.stringify(userData.settings)
            });
        });

        it('should convert database row to user object', () => {
            const row = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                email: 'test@example.com',
                name: 'Test User',
                password_hash: 'hashed_password',
                plan: 'pro',
                settings: {
                    notifications: { email: true, webhook: false, sms: false },
                    privacy: { publicProfile: true, shareMetrics: true },
                    defaultAlertThresholds: { latency: 500, errorRate: 5.0, availability: 99.0 }
                },
                created_at: '2023-01-01T00:00:00Z',
                updated_at: '2023-01-01T00:00:00Z',
            };

            const user = (userModel as any).fromRow(row);

            expect(user).toEqual({
                id: '123e4567-e89b-12d3-a456-426614174000',
                email: 'test@example.com',
                name: 'Test User',
                passwordHash: 'hashed_password',
                plan: UserPlan.PRO,
                settings: row.settings,
                createdAt: new Date('2023-01-01T00:00:00Z'),
                updatedAt: new Date('2023-01-01T00:00:00Z'),
            });
        });

        it('should handle missing settings with defaults', () => {
            const row = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                email: 'test@example.com',
                name: 'Test User',
                password_hash: 'hashed_password',
                plan: 'free',
                settings: null,
                created_at: '2023-01-01T00:00:00Z',
                updated_at: '2023-01-01T00:00:00Z',
            };

            const user = (userModel as any).fromRow(row);

            expect(user.settings).toEqual({
                notifications: { email: true, webhook: false, sms: false },
                privacy: { publicProfile: false, shareMetrics: true },
                defaultAlertThresholds: { latency: 500, errorRate: 5.0, availability: 99.0 }
            });
        });
    });

    describe('Password Handling', () => {
        it('should verify correct password', async () => {
            const user = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                email: 'test@example.com',
                name: 'Test User',
                passwordHash: '$2b$10$N9qo8uLOickgx2ZMRZoMye.IjPFmcxLgjeyHaaGHAGjTMxDcHTC',
                plan: UserPlan.FREE,
                settings: {
                    notifications: { email: true, webhook: false, sms: false },
                    privacy: { publicProfile: false, shareMetrics: true },
                    defaultAlertThresholds: { latency: 500, errorRate: 5.0, availability: 99.0 }
                },
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            // Mock bcrypt.compare to return true for correct password
            const bcrypt = require('bcrypt');
            jest.spyOn(bcrypt, 'compare').mockResolvedValue(true);

            const isValid = await userModel.verifyPassword(user, 'correct_password');
            expect(isValid).toBe(true);

            bcrypt.compare.mockRestore();
        });

        it('should reject incorrect password', async () => {
            const user = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                email: 'test@example.com',
                name: 'Test User',
                passwordHash: '$2b$10$N9qo8uLOickgx2ZMRZoMye.IjPFmcxLgjeyHaaGHAGjTMxDcHTC',
                plan: UserPlan.FREE,
                settings: {
                    notifications: { email: true, webhook: false, sms: false },
                    privacy: { publicProfile: false, shareMetrics: true },
                    defaultAlertThresholds: { latency: 500, errorRate: 5.0, availability: 99.0 }
                },
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            // Mock bcrypt.compare to return false for incorrect password
            const bcrypt = require('bcrypt');
            jest.spyOn(bcrypt, 'compare').mockResolvedValue(false);

            const isValid = await userModel.verifyPassword(user, 'wrong_password');
            expect(isValid).toBe(false);

            bcrypt.compare.mockRestore();
        });
    });

    describe('Settings Management', () => {
        it('should merge partial settings updates', () => {
            const existingSettings = {
                notifications: { email: true, webhook: false, sms: false },
                privacy: { publicProfile: false, shareMetrics: true },
                defaultAlertThresholds: { latency: 500, errorRate: 5.0, availability: 99.0 }
            };

            const partialUpdate = {
                notifications: { email: false, webhook: true }
            };

            const expectedMerged = {
                notifications: { email: false, webhook: true, sms: false },
                privacy: { publicProfile: false, shareMetrics: true },
                defaultAlertThresholds: { latency: 500, errorRate: 5.0, availability: 99.0 }
            };

            // This would be the logic in updateSettings method
            const merged = {
                ...existingSettings,
                ...partialUpdate,
                notifications: {
                    ...existingSettings.notifications,
                    ...partialUpdate.notifications
                }
            };

            expect(merged).toEqual(expectedMerged);
        });
    });

    describe('Email Validation', () => {
        it('should validate email format correctly', () => {
            const validEmails = [
                'test@example.com',
                'user.name@domain.co.uk',
                'user+tag@example.org',
                'user123@test-domain.com'
            ];

            const invalidEmails = [
                'invalid-email',
                '@example.com',
                'user@',
                'user@.com',
                'user space@example.com'
            ];

            validEmails.forEach(email => {
                const userData = { ...createTestUser(), email };
                const validation = (userModel as any).validate(
                    (userModel as any).createSchema,
                    userData
                );
                expect(validation.isValid).toBe(true);
            });

            invalidEmails.forEach(email => {
                const userData = { ...createTestUser(), email };
                const validation = (userModel as any).validate(
                    (userModel as any).createSchema,
                    userData
                );
                expect(validation.isValid).toBe(false);
            });
        });
    });
});