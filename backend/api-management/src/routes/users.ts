import { Router } from 'express';
import { UserController } from '@/controllers/UserController';
import { authenticate, requirePlan, requireOwnership } from '@/middleware/auth';
import { UserPlan } from '@database/models/types';
import rateLimit from 'express-rate-limit';

/**
 * @swagger
 * components:
 *   schemas:
 *     UpdateUserSettingsRequest:
 *       type: object
 *       required:
 *         - settings
 *       properties:
 *         settings:
 *           $ref: '#/components/schemas/UserSettings'
 *     EmailAvailabilityResponse:
 *       type: object
 *       properties:
 *         email:
 *           type: string
 *           format: email
 *           example: user@example.com
 *         available:
 *           type: boolean
 *           example: true
 *     UserStatsResponse:
 *       type: object
 *       properties:
 *         stats:
 *           type: object
 *           properties:
 *             total:
 *               type: number
 *               description: Total number of users
 *               example: 1250
 *             byPlan:
 *               type: object
 *               properties:
 *                 free:
 *                   type: number
 *                   example: 1000
 *                 pro:
 *                   type: number
 *                   example: 200
 *                 enterprise:
 *                   type: number
 *                   example: 50
 *             recentSignups:
 *               type: number
 *               description: New signups in the last 30 days
 *               example: 45
 */

const router = Router();

// Rate limiting for user endpoints
const generalRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // 100 requests per window
    message: {
        error: 'Too many requests, please try again later',
        code: 'RATE_LIMIT_EXCEEDED'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

const strictRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // 10 requests per window
    message: {
        error: 'Too many requests, please try again later',
        code: 'RATE_LIMIT_EXCEEDED'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

/**
 * @swagger
 * /api/v1/users/check-email:
 *   get:
 *     summary: Check if email address is available
 *     tags: [User Management]
 *     security: []
 *     parameters:
 *       - in: query
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *           format: email
 *         description: Email address to check
 *         example: user@example.com
 *     responses:
 *       200:
 *         description: Email availability status
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/EmailAvailabilityResponse'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.get('/check-email', generalRateLimit, UserController.checkEmailAvailability);

/**
 * @swagger
 * /api/v1/users/{userId}:
 *   get:
 *     summary: Get user profile by ID
 *     tags: [User Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: User ID (must be your own user ID)
 *         example: 123e4567-e89b-12d3-a456-426614174000
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       403:
 *         $ref: '#/components/responses/ForbiddenError'
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 *   delete:
 *     summary: Delete user account (soft delete)
 *     tags: [User Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: User ID (must be your own user ID)
 *         example: 123e4567-e89b-12d3-a456-426614174000
 *     responses:
 *       200:
 *         description: Account deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Account deleted successfully
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       403:
 *         $ref: '#/components/responses/ForbiddenError'
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.get('/:userId', authenticate, requireOwnership('userId'), generalRateLimit, UserController.getUserById);
router.delete('/:userId', authenticate, requireOwnership('userId'), strictRateLimit, UserController.deleteUser);

/**
 * @swagger
 * /api/v1/users/{userId}/settings:
 *   put:
 *     summary: Update user settings
 *     tags: [User Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: User ID (must be your own user ID)
 *         example: 123e4567-e89b-12d3-a456-426614174000
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateUserSettingsRequest'
 *           example:
 *             settings:
 *               notifications:
 *                 email: true
 *                 webhook: false
 *                 sms: false
 *               privacy:
 *                 publicProfile: false
 *                 shareMetrics: true
 *               defaultAlertThresholds:
 *                 latency: 500
 *                 errorRate: 5.0
 *                 availability: 99.0
 *     responses:
 *       200:
 *         description: Settings updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Settings updated successfully
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       403:
 *         $ref: '#/components/responses/ForbiddenError'
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.put('/:userId/settings', authenticate, requireOwnership('userId'), generalRateLimit, UserController.updateUserSettings);

// Admin routes (placeholder - would require admin role in future)
// For now, these are commented out as we don't have role-based access control yet
// router.get('/', authenticate, requirePlan(UserPlan.ENTERPRISE), generalRateLimit, UserController.getAllUsers);
// router.get('/stats', authenticate, requirePlan(UserPlan.ENTERPRISE), generalRateLimit, UserController.getUserStats);
// router.put('/:userId/plan', authenticate, requirePlan(UserPlan.ENTERPRISE), generalRateLimit, UserController.updateUserPlan);

export default router;