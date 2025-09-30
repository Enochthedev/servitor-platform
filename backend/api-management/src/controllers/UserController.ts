import { Request, Response } from 'express';
import { userModel, User } from '@database/models/User';
import { AuthenticatedRequest } from '@/middleware/auth';
import { UserPlan } from '@database/models/types';

export class UserController {
    /**
     * Get all users (admin only - placeholder for future implementation)
     */
    static async getAllUsers(req: Request, res: Response): Promise<void> {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 10;
            const plan = req.query.plan as UserPlan;

            const offset = (page - 1) * limit;

            let users: User[];
            if (plan && Object.values(UserPlan).includes(plan)) {
                users = await userModel.findByPlan(plan);
            } else {
                const result = await userModel.find({
                    limit,
                    offset,
                    orderBy: 'created_at',
                    orderDirection: 'DESC'
                });
                users = result.data;
            }

            // Remove sensitive information
            const sanitizedUsers = users.map(user => {
                const { passwordHash, ...userWithoutPassword } = user;
                return userWithoutPassword;
            });

            res.json({
                users: sanitizedUsers,
                pagination: {
                    page,
                    limit,
                    total: users.length
                }
            });
        } catch (error) {
            console.error('Get all users error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'GET_USERS_ERROR'
            });
        }
    }

    /**
     * Get user by ID
     */
    static async getUserById(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { userId } = req.params;

            // Users can only access their own profile unless they're admin
            if (userId !== req.user.id) {
                res.status(403).json({
                    error: 'Access denied. You can only access your own profile.',
                    code: 'ACCESS_DENIED'
                });
                return;
            }

            const user = await userModel.findById(userId);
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
            console.error('Get user by ID error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'GET_USER_ERROR'
            });
        }
    }

    /**
     * Update user settings
     */
    static async updateUserSettings(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { userId } = req.params;
            const { settings } = req.body;

            // Users can only update their own settings
            if (userId !== req.user.id) {
                res.status(403).json({
                    error: 'Access denied. You can only update your own settings.',
                    code: 'ACCESS_DENIED'
                });
                return;
            }

            if (!settings) {
                res.status(400).json({
                    error: 'Settings object is required',
                    code: 'MISSING_SETTINGS'
                });
                return;
            }

            const updatedUser = await userModel.updateSettings(userId, settings);
            if (!updatedUser) {
                res.status(404).json({
                    error: 'User not found',
                    code: 'USER_NOT_FOUND'
                });
                return;
            }

            // Remove sensitive information
            const { passwordHash, ...userProfile } = updatedUser;

            res.json({
                message: 'Settings updated successfully',
                user: userProfile
            });
        } catch (error) {
            console.error('Update user settings error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'UPDATE_SETTINGS_ERROR'
            });
        }
    }

    /**
     * Delete user account (soft delete)
     */
    static async deleteUser(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { userId } = req.params;

            // Users can only delete their own account
            if (userId !== req.user.id) {
                res.status(403).json({
                    error: 'Access denied. You can only delete your own account.',
                    code: 'ACCESS_DENIED'
                });
                return;
            }

            const success = await userModel.softDelete(userId);
            if (!success) {
                res.status(404).json({
                    error: 'User not found',
                    code: 'USER_NOT_FOUND'
                });
                return;
            }

            res.json({
                message: 'Account deleted successfully'
            });
        } catch (error) {
            console.error('Delete user error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'DELETE_USER_ERROR'
            });
        }
    }

    /**
     * Get user statistics (admin only - placeholder)
     */
    static async getUserStats(req: Request, res: Response): Promise<void> {
        try {
            const stats = await userModel.getStats();

            res.json({
                stats
            });
        } catch (error) {
            console.error('Get user stats error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'GET_STATS_ERROR'
            });
        }
    }

    /**
     * Update user plan (admin only - placeholder)
     */
    static async updateUserPlan(req: Request, res: Response): Promise<void> {
        try {
            const { userId } = req.params;
            const { plan } = req.body;

            if (!plan || !Object.values(UserPlan).includes(plan)) {
                res.status(400).json({
                    error: 'Valid plan is required',
                    code: 'INVALID_PLAN',
                    validPlans: Object.values(UserPlan)
                });
                return;
            }

            const updatedUser = await userModel.update(userId, { plan });
            if (!updatedUser) {
                res.status(404).json({
                    error: 'User not found',
                    code: 'USER_NOT_FOUND'
                });
                return;
            }

            // Remove sensitive information
            const { passwordHash, ...userProfile } = updatedUser;

            res.json({
                message: 'User plan updated successfully',
                user: userProfile
            });
        } catch (error) {
            console.error('Update user plan error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'UPDATE_PLAN_ERROR'
            });
        }
    }

    /**
     * Check if email is available
     */
    static async checkEmailAvailability(req: Request, res: Response): Promise<void> {
        try {
            const { email } = req.query;

            if (!email || typeof email !== 'string') {
                res.status(400).json({
                    error: 'Email parameter is required',
                    code: 'MISSING_EMAIL'
                });
                return;
            }

            const isEmailTaken = await userModel.isEmailTaken(email);

            res.json({
                email,
                available: !isEmailTaken
            });
        } catch (error) {
            console.error('Check email availability error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'CHECK_EMAIL_ERROR'
            });
        }
    }
}