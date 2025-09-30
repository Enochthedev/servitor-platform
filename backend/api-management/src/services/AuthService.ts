import { userModel, User, CreateUserData } from '@database/models/User';
import { UserPlan } from '@database/models/types';
import { jwtService, TokenPair } from '@/utils/jwt';
import { PasswordService } from '@/utils/password';

export interface LoginCredentials {
    email: string;
    password: string;
}

export interface RegisterData {
    email: string;
    name: string;
    password: string;
    plan?: UserPlan;
}

export interface AuthResponse {
    user: {
        id: string;
        email: string;
        name: string;
        plan: UserPlan;
    };
    tokens: TokenPair;
}

export interface RefreshTokenResponse {
    accessToken: string;
}

export class AuthService {
    /**
     * Register a new user
     */
    static async register(data: RegisterData): Promise<AuthResponse> {
        const { email, name, password, plan = UserPlan.FREE } = data;

        // Validate email format
        if (!this.isValidEmail(email)) {
            throw new Error('Invalid email format');
        }

        // Check if email is already taken
        const normalizedEmail = email.toLowerCase().trim();
        const existingUser = await userModel.findByEmail(normalizedEmail);
        if (existingUser) {
            throw new Error('Email already registered');
        }

        // Validate password strength
        const passwordValidation = PasswordService.validatePassword(password);
        if (!passwordValidation.isValid) {
            throw new Error(`Password validation failed: ${passwordValidation.errors.join(', ')}`);
        }

        // Create user
        const createUserData: CreateUserData = {
            email: normalizedEmail,
            name: name.trim(),
            password,
            plan,
            settings: {
                notifications: {
                    email: true,
                    webhook: false,
                    sms: false
                },
                privacy: {
                    publicProfile: plan !== UserPlan.FREE,
                    shareMetrics: true
                },
                defaultAlertThresholds: {
                    latency: 500,
                    errorRate: 5.0,
                    availability: 99.0
                }
            }
        };

        const user = await userModel.createUser(createUserData);

        // Generate tokens
        const tokens = jwtService.generateTokenPair({
            userId: user.id,
            email: user.email,
            plan: user.plan
        });

        return {
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                plan: user.plan
            },
            tokens
        };
    }

    /**
     * Login user
     */
    static async login(credentials: LoginCredentials): Promise<AuthResponse> {
        const { email, password } = credentials;

        // Find user by email
        const user = await userModel.findByEmail(email.toLowerCase().trim());
        if (!user) {
            throw new Error('Invalid email or password');
        }

        // Verify password
        const isPasswordValid = await userModel.verifyPassword(user, password);
        if (!isPasswordValid) {
            throw new Error('Invalid email or password');
        }

        // Generate tokens
        const tokens = jwtService.generateTokenPair({
            userId: user.id,
            email: user.email,
            plan: user.plan
        });

        return {
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                plan: user.plan
            },
            tokens
        };
    }

    /**
     * Refresh access token
     */
    static async refreshToken(refreshToken: string): Promise<RefreshTokenResponse> {
        try {
            const payload = jwtService.verifyRefreshToken(refreshToken);

            // Verify user still exists
            const user = await userModel.findById(payload.userId);
            if (!user) {
                throw new Error('User not found');
            }

            // Generate new access token with updated user data
            const accessToken = jwtService.refreshAccessToken(refreshToken);

            return { accessToken };
        } catch (error) {
            throw new Error('Invalid refresh token');
        }
    }

    /**
     * Get user profile
     */
    static async getProfile(userId: string): Promise<User | null> {
        return userModel.findById(userId);
    }

    /**
     * Update user profile
     */
    static async updateProfile(userId: string, updates: {
        name?: string;
        email?: string;
    }): Promise<User> {
        const user = await userModel.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        // If email is being updated, check if it's already taken
        if (updates.email && updates.email !== user.email) {
            if (!this.isValidEmail(updates.email)) {
                throw new Error('Invalid email format');
            }

            const emailTaken = await userModel.isEmailTaken(updates.email, userId);
            if (emailTaken) {
                throw new Error('Email already registered');
            }
        }

        const updatedUser = await userModel.update(userId, {
            name: updates.name?.trim(),
            email: updates.email?.toLowerCase().trim()
        });

        if (!updatedUser) {
            throw new Error('Failed to update user profile');
        }

        return updatedUser;
    }

    /**
     * Change user password
     */
    static async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
        const user = await userModel.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        // Verify current password
        const isCurrentPasswordValid = await userModel.verifyPassword(user, currentPassword);
        if (!isCurrentPasswordValid) {
            throw new Error('Current password is incorrect');
        }

        // Validate new password
        const passwordValidation = PasswordService.validatePassword(newPassword);
        if (!passwordValidation.isValid) {
            throw new Error(`Password validation failed: ${passwordValidation.errors.join(', ')}`);
        }

        // Update password
        await userModel.updatePassword(userId, newPassword);
    }

    /**
     * Validate email format
     */
    private static isValidEmail(email: string): boolean {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    /**
     * Generate password reset token and send email
     */
    static async generatePasswordResetToken(email: string): Promise<{ success: boolean; message: string }> {
        try {
            const { PasswordResetService } = await import('./PasswordResetService');
            const { EmailService } = await import('./EmailService');

            const result = await PasswordResetService.generateResetToken(email);

            if (!result) {
                // Don't reveal if email exists for security
                return {
                    success: true,
                    message: 'If an account with that email exists, a password reset link has been sent'
                };
            }

            const { token, user } = result;
            const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${token}`;

            // Send password reset email
            const emailResult = await EmailService.sendPasswordResetEmail(user.email, {
                userName: user.name,
                resetUrl,
                expiryHours: 1
            });

            if (!emailResult.success) {
                console.error('Failed to send password reset email:', emailResult.error);
                // Don't reveal email sending failure to user for security
            }

            return {
                success: true,
                message: 'If an account with that email exists, a password reset link has been sent'
            };
        } catch (error) {
            console.error('Password reset token generation error:', error);
            return {
                success: false,
                message: 'Failed to process password reset request'
            };
        }
    }

    /**
     * Reset password using token
     */
    static async resetPassword(token: string, newPassword: string): Promise<void> {
        // Validate new password
        const passwordValidation = PasswordService.validatePassword(newPassword);
        if (!passwordValidation.isValid) {
            throw new Error(`Password validation failed: ${passwordValidation.errors.join(', ')}`);
        }

        const { PasswordResetService } = await import('./PasswordResetService');
        const result = await PasswordResetService.resetPassword(token, newPassword);

        if (!result.success) {
            throw new Error(result.error || 'Failed to reset password');
        }
    }

    /**
     * Logout user (placeholder - in a stateless JWT system, logout is typically handled client-side)
     */
    static async logout(userId: string): Promise<void> {
        // In a stateless JWT system, logout is typically handled by:
        // 1. Client removes tokens from storage
        // 2. Optional: Add token to blacklist (requires additional infrastructure)

        // For now, this is a no-op as we're using stateless JWTs
        // In the future, we might implement token blacklisting using Redis
    }

    /**
     * Validate token and return user info
     */
    static async validateToken(token: string): Promise<User | null> {
        try {
            const payload = jwtService.verifyAccessToken(token);
            return await userModel.findById(payload.userId);
        } catch {
            return null;
        }
    }
}