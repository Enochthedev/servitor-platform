import { Request, Response } from 'express';
import { AuthService, LoginCredentials, RegisterData } from '@/services/AuthService';
import { AuthenticatedRequest } from '@/middleware/auth';
import { UserPlan } from '@database/models/types';

export class AuthController {
    /**
     * Register a new user
     */
    static async register(req: Request, res: Response): Promise<void> {
        try {
            const { email, name, password, plan } = req.body;

            // Validate required fields
            if (!email || !name || !password) {
                res.status(400).json({
                    error: 'Missing required fields',
                    code: 'MISSING_FIELDS',
                    required: ['email', 'name', 'password']
                });
                return;
            }

            // Validate plan if provided
            if (plan && !Object.values(UserPlan).includes(plan)) {
                res.status(400).json({
                    error: 'Invalid plan',
                    code: 'INVALID_PLAN',
                    validPlans: Object.values(UserPlan)
                });
                return;
            }

            const registerData: RegisterData = {
                email,
                name,
                password,
                plan: plan || UserPlan.FREE
            };

            const result = await AuthService.register(registerData);

            res.status(201).json({
                message: 'User registered successfully',
                user: result.user,
                tokens: result.tokens
            });
        } catch (error) {
            console.error('Registration error:', error);

            if (error instanceof Error) {
                if (error.message.includes('Email already registered')) {
                    res.status(409).json({
                        error: error.message,
                        code: 'EMAIL_ALREADY_EXISTS'
                    });
                    return;
                }

                if (error.message.includes('Password validation failed')) {
                    res.status(400).json({
                        error: error.message,
                        code: 'INVALID_PASSWORD'
                    });
                    return;
                }

                if (error.message.includes('Invalid email format')) {
                    res.status(400).json({
                        error: error.message,
                        code: 'INVALID_EMAIL'
                    });
                    return;
                }
            }

            res.status(500).json({
                error: 'Internal server error during registration',
                code: 'REGISTRATION_ERROR'
            });
        }
    }

    /**
     * Login user
     */
    static async login(req: Request, res: Response): Promise<void> {
        try {
            const { email, password } = req.body;

            // Validate required fields
            if (!email || !password) {
                res.status(400).json({
                    error: 'Missing required fields',
                    code: 'MISSING_FIELDS',
                    required: ['email', 'password']
                });
                return;
            }

            const credentials: LoginCredentials = { email, password };
            const result = await AuthService.login(credentials);

            res.json({
                message: 'Login successful',
                user: result.user,
                tokens: result.tokens
            });
        } catch (error) {
            console.error('Login error:', error);

            if (error instanceof Error && error.message.includes('Invalid email or password')) {
                res.status(401).json({
                    error: 'Invalid email or password',
                    code: 'INVALID_CREDENTIALS'
                });
                return;
            }

            res.status(500).json({
                error: 'Internal server error during login',
                code: 'LOGIN_ERROR'
            });
        }
    }

    /**
     * Refresh access token
     */
    static async refreshToken(req: Request, res: Response): Promise<void> {
        try {
            const { refreshToken } = req.body;

            if (!refreshToken) {
                res.status(400).json({
                    error: 'Refresh token is required',
                    code: 'MISSING_REFRESH_TOKEN'
                });
                return;
            }

            const result = await AuthService.refreshToken(refreshToken);

            res.json({
                message: 'Token refreshed successfully',
                accessToken: result.accessToken
            });
        } catch (error) {
            console.error('Token refresh error:', error);

            res.status(401).json({
                error: 'Invalid refresh token',
                code: 'INVALID_REFRESH_TOKEN'
            });
        }
    }

    /**
     * Get current user profile
     */
    static async getProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const user = await AuthService.getProfile(req.user.id);

            if (!user) {
                res.status(404).json({
                    error: 'User not found',
                    code: 'USER_NOT_FOUND'
                });
                return;
            }

            // Remove sensitive information
            const { passwordHash, ...userProfile } = user;

            res.json({
                user: userProfile
            });
        } catch (error) {
            console.error('Get profile error:', error);

            res.status(500).json({
                error: 'Internal server error',
                code: 'PROFILE_ERROR'
            });
        }
    }

    /**
     * Update user profile
     */
    static async updateProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { name, email } = req.body;

            if (!name && !email) {
                res.status(400).json({
                    error: 'At least one field (name or email) is required',
                    code: 'NO_UPDATES_PROVIDED'
                });
                return;
            }

            const updatedUser = await AuthService.updateProfile(req.user.id, { name, email });

            // Remove sensitive information
            const { passwordHash, ...userProfile } = updatedUser;

            res.json({
                message: 'Profile updated successfully',
                user: userProfile
            });
        } catch (error) {
            console.error('Update profile error:', error);

            if (error instanceof Error) {
                if (error.message.includes('Email already registered')) {
                    res.status(409).json({
                        error: error.message,
                        code: 'EMAIL_ALREADY_EXISTS'
                    });
                    return;
                }

                if (error.message.includes('Invalid email format')) {
                    res.status(400).json({
                        error: error.message,
                        code: 'INVALID_EMAIL'
                    });
                    return;
                }
            }

            res.status(500).json({
                error: 'Internal server error',
                code: 'UPDATE_PROFILE_ERROR'
            });
        }
    }

    /**
     * Change password
     */
    static async changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { currentPassword, newPassword } = req.body;

            if (!currentPassword || !newPassword) {
                res.status(400).json({
                    error: 'Current password and new password are required',
                    code: 'MISSING_FIELDS',
                    required: ['currentPassword', 'newPassword']
                });
                return;
            }

            await AuthService.changePassword(req.user.id, currentPassword, newPassword);

            res.json({
                message: 'Password changed successfully'
            });
        } catch (error) {
            console.error('Change password error:', error);

            if (error instanceof Error) {
                if (error.message.includes('Current password is incorrect')) {
                    res.status(400).json({
                        error: error.message,
                        code: 'INCORRECT_CURRENT_PASSWORD'
                    });
                    return;
                }

                if (error.message.includes('Password validation failed')) {
                    res.status(400).json({
                        error: error.message,
                        code: 'INVALID_NEW_PASSWORD'
                    });
                    return;
                }
            }

            res.status(500).json({
                error: 'Internal server error',
                code: 'CHANGE_PASSWORD_ERROR'
            });
        }
    }

    /**
     * Logout user
     */
    static async logout(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            await AuthService.logout(req.user.id);

            res.json({
                message: 'Logout successful'
            });
        } catch (error) {
            console.error('Logout error:', error);

            res.status(500).json({
                error: 'Internal server error',
                code: 'LOGOUT_ERROR'
            });
        }
    }

    /**
     * Validate token endpoint
     */
    static async validateToken(req: Request, res: Response): Promise<void> {
        try {
            const authHeader = req.headers.authorization;

            if (!authHeader) {
                res.status(400).json({
                    error: 'Authorization header missing',
                    code: 'MISSING_AUTH_HEADER'
                });
                return;
            }

            const token = authHeader.startsWith('Bearer ')
                ? authHeader.slice(7)
                : authHeader;

            const user = await AuthService.validateToken(token);

            if (!user) {
                res.status(401).json({
                    error: 'Invalid token',
                    code: 'INVALID_TOKEN'
                });
                return;
            }

            // Remove sensitive information
            const { passwordHash, ...userProfile } = user;

            res.json({
                valid: true,
                user: userProfile
            });
        } catch (error) {
            console.error('Token validation error:', error);

            res.status(500).json({
                error: 'Internal server error',
                code: 'TOKEN_VALIDATION_ERROR'
            });
        }
    }

    /**
     * Request password reset
     */
    static async requestPasswordReset(req: Request, res: Response): Promise<void> {
        try {
            const { email } = req.body;

            if (!email) {
                res.status(400).json({
                    error: 'Email is required',
                    code: 'MISSING_EMAIL'
                });
                return;
            }

            const result = await AuthService.generatePasswordResetToken(email);

            if (result.success) {
                res.json({
                    message: result.message
                });
            } else {
                res.status(500).json({
                    error: result.message,
                    code: 'PASSWORD_RESET_REQUEST_ERROR'
                });
            }
        } catch (error) {
            console.error('Password reset request error:', error);

            res.status(500).json({
                error: 'Internal server error',
                code: 'PASSWORD_RESET_REQUEST_ERROR'
            });
        }
    }

    /**
     * Reset password using token
     */
    static async resetPassword(req: Request, res: Response): Promise<void> {
        try {
            const { token, newPassword } = req.body;

            if (!token || !newPassword) {
                res.status(400).json({
                    error: 'Token and new password are required',
                    code: 'MISSING_FIELDS',
                    required: ['token', 'newPassword']
                });
                return;
            }

            await AuthService.resetPassword(token, newPassword);

            res.json({
                message: 'Password reset successfully'
            });
        } catch (error) {
            console.error('Password reset error:', error);

            if (error instanceof Error) {
                if (error.message.includes('Password validation failed')) {
                    res.status(400).json({
                        error: error.message,
                        code: 'INVALID_PASSWORD'
                    });
                    return;
                }

                if (error.message.includes('Invalid or expired')) {
                    res.status(400).json({
                        error: error.message,
                        code: 'INVALID_TOKEN'
                    });
                    return;
                }
            }

            res.status(500).json({
                error: 'Internal server error',
                code: 'PASSWORD_RESET_ERROR'
            });
        }
    }
}