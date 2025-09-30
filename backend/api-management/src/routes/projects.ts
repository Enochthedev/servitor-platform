import { Router } from 'express';
import { ProjectController } from '@/controllers/ProjectController';
import { authenticate } from '@/middleware/auth';
import rateLimit from 'express-rate-limit';

/**
 * @swagger
 * components:
 *   schemas:
 *     CreateProjectRequest:
 *       type: object
 *       required:
 *         - name
 *         - baseUrl
 *       properties:
 *         name:
 *           type: string
 *           description: Project name
 *           example: My API Project
 *           maxLength: 100
 *         description:
 *           type: string
 *           description: Project description
 *           example: A REST API for managing user data
 *           maxLength: 500
 *         baseUrl:
 *           type: string
 *           format: uri
 *           description: Base URL of the API
 *           example: https://api.example.com
 *         publicShowcase:
 *           $ref: '#/components/schemas/PublicShowcaseSettings'
 *     UpdateProjectRequest:
 *       type: object
 *       properties:
 *         name:
 *           type: string
 *           description: Updated project name
 *           example: My Updated API Project
 *           maxLength: 100
 *         description:
 *           type: string
 *           description: Updated project description
 *           example: An updated REST API for managing user data
 *           maxLength: 500
 *         baseUrl:
 *           type: string
 *           format: uri
 *           description: Updated base URL of the API
 *           example: https://api-v2.example.com
 *         publicShowcase:
 *           $ref: '#/components/schemas/PublicShowcaseSettings'
 *     CreateEnvironmentRequest:
 *       type: object
 *       required:
 *         - name
 *         - baseUrl
 *       properties:
 *         name:
 *           type: string
 *           description: Environment name
 *           example: staging
 *           maxLength: 50
 *         baseUrl:
 *           type: string
 *           format: uri
 *           description: Base URL for this environment
 *           example: https://staging-api.example.com
 *         authConfig:
 *           $ref: '#/components/schemas/AuthConfiguration'
 *         isActive:
 *           type: boolean
 *           description: Whether the environment is active
 *           example: true
 *           default: true
 *     UpdateEnvironmentRequest:
 *       type: object
 *       properties:
 *         name:
 *           type: string
 *           description: Updated environment name
 *           example: production
 *           maxLength: 50
 *         baseUrl:
 *           type: string
 *           format: uri
 *           description: Updated base URL for this environment
 *           example: https://prod-api.example.com
 *         authConfig:
 *           $ref: '#/components/schemas/AuthConfiguration'
 *         isActive:
 *           type: boolean
 *           description: Whether the environment is active
 *           example: false
 *     PublicShowcaseSettings:
 *       type: object
 *       properties:
 *         enabled:
 *           type: boolean
 *           description: Whether public showcase is enabled
 *           example: false
 *           default: false
 *         title:
 *           type: string
 *           description: Custom title for public showcase
 *           example: My Amazing API
 *         description:
 *           type: string
 *           description: Custom description for public showcase
 *           example: A high-performance REST API
 *         hideEndpoints:
 *           type: array
 *           items:
 *             type: string
 *           description: List of endpoints to hide from public view
 *           example: ["/admin", "/internal"]
 *         customBranding:
 *           type: object
 *           properties:
 *             primaryColor:
 *               type: string
 *               description: Primary brand color
 *               example: "#007bff"
 *             logo:
 *               type: string
 *               description: Logo URL
 *               example: "https://example.com/logo.png"
 *     AuthConfiguration:
 *       type: object
 *       properties:
 *         type:
 *           type: string
 *           enum: [none, bearer, basic, apikey]
 *           description: Authentication type
 *           example: bearer
 *           default: none
 *         token:
 *           type: string
 *           description: Bearer token (for bearer auth)
 *           example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *         username:
 *           type: string
 *           description: Username (for basic auth)
 *           example: admin
 *         password:
 *           type: string
 *           description: Password (for basic auth)
 *           example: secret123
 *         apiKey:
 *           type: string
 *           description: API key (for apikey auth)
 *           example: sk_live_123456789
 *         headerName:
 *           type: string
 *           description: Header name for API key
 *           example: X-API-Key
 *     APIProject:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *           description: Project ID
 *           example: 123e4567-e89b-12d3-a456-426614174000
 *         userId:
 *           type: string
 *           format: uuid
 *           description: Owner user ID
 *           example: 456e7890-e89b-12d3-a456-426614174001
 *         name:
 *           type: string
 *           description: Project name
 *           example: My API Project
 *         description:
 *           type: string
 *           nullable: true
 *           description: Project description
 *           example: A REST API for managing user data
 *         baseUrl:
 *           type: string
 *           format: uri
 *           description: Base URL of the API
 *           example: https://api.example.com
 *         publicShowcase:
 *           $ref: '#/components/schemas/PublicShowcaseSettings'
 *         createdAt:
 *           type: string
 *           format: date-time
 *           description: Creation timestamp
 *           example: 2024-01-15T10:30:00.000Z
 *         updatedAt:
 *           type: string
 *           format: date-time
 *           description: Last update timestamp
 *           example: 2024-01-15T10:30:00.000Z
 *         environmentCount:
 *           type: number
 *           description: Number of environments in this project
 *           example: 3
 *     Environment:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *           description: Environment ID
 *           example: 789e0123-e89b-12d3-a456-426614174002
 *         projectId:
 *           type: string
 *           format: uuid
 *           description: Parent project ID
 *           example: 123e4567-e89b-12d3-a456-426614174000
 *         name:
 *           type: string
 *           description: Environment name
 *           example: production
 *         baseUrl:
 *           type: string
 *           format: uri
 *           description: Base URL for this environment
 *           example: https://api.example.com
 *         authConfig:
 *           $ref: '#/components/schemas/AuthConfiguration'
 *         isActive:
 *           type: boolean
 *           description: Whether the environment is active
 *           example: true
 *         createdAt:
 *           type: string
 *           format: date-time
 *           description: Creation timestamp
 *           example: 2024-01-15T10:30:00.000Z
 *         updatedAt:
 *           type: string
 *           format: date-time
 *           description: Last update timestamp
 *           example: 2024-01-15T10:30:00.000Z
 *         testCount:
 *           type: number
 *           description: Number of tests run in this environment
 *           example: 15
 *         scanCount:
 *           type: number
 *           description: Number of security scans in this environment
 *           example: 5
 *         lastTestDate:
 *           type: string
 *           format: date-time
 *           nullable: true
 *           description: Last test execution date
 *           example: 2024-01-15T10:30:00.000Z
 *         lastScanDate:
 *           type: string
 *           format: date-time
 *           nullable: true
 *           description: Last security scan date
 *           example: 2024-01-15T10:30:00.000Z
 */

const router = Router();

// Rate limiting for project endpoints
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
    max: 20, // 20 requests per window
    message: {
        error: 'Too many requests, please try again later',
        code: 'RATE_LIMIT_EXCEEDED'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

/**
 * @swagger
 * /api/v1/projects:
 *   post:
 *     summary: Create a new API project
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateProjectRequest'
 *     responses:
 *       201:
 *         description: Project created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Project created successfully
 *                 project:
 *                   $ref: '#/components/schemas/APIProject'
 *       400:
 *         description: Validation error or invalid base URL
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             examples:
 *               validation_error:
 *                 value:
 *                   error: Validation failed
 *                   code: VALIDATION_ERROR
 *                   details: [{"field": "name", "message": "Project name is required"}]
 *               invalid_url:
 *                 value:
 *                   error: Base URL validation failed
 *                   code: INVALID_BASE_URL
 *                   details: Only HTTP and HTTPS protocols are allowed
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       409:
 *         description: Project name already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error: Project name already exists
 *               code: PROJECT_NAME_EXISTS
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 *   get:
 *     summary: Get all projects for the authenticated user
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number for pagination
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *         description: Number of projects per page
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search term for project name or description
 *     responses:
 *       200:
 *         description: Projects retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 projects:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/APIProject'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: number
 *                       example: 1
 *                     limit:
 *                       type: number
 *                       example: 10
 *                     total:
 *                       type: number
 *                       example: 25
 *                     totalPages:
 *                       type: number
 *                       example: 3
 *                 stats:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: number
 *                       example: 25
 *                     publicShowcases:
 *                       type: number
 *                       example: 5
 *                     recentlyCreated:
 *                       type: number
 *                       example: 3
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.post('/', authenticate, strictRateLimit, ProjectController.createProject);
router.get('/', authenticate, generalRateLimit, ProjectController.getProjects);

/**
 * @swagger
 * /api/v1/projects/{projectId}:
 *   get:
 *     summary: Get a specific project by ID
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Project ID
 *     responses:
 *       200:
 *         description: Project retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 project:
 *                   allOf:
 *                     - $ref: '#/components/schemas/APIProject'
 *                     - type: object
 *                       properties:
 *                         environments:
 *                           type: array
 *                           items:
 *                             $ref: '#/components/schemas/Environment'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       404:
 *         description: Project not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error: Project not found
 *               code: PROJECT_NOT_FOUND
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 *   put:
 *     summary: Update a project
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Project ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateProjectRequest'
 *     responses:
 *       200:
 *         description: Project updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Project updated successfully
 *                 project:
 *                   $ref: '#/components/schemas/APIProject'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 *       409:
 *         description: Project name already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error: Project name already exists
 *               code: PROJECT_NAME_EXISTS
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 *   delete:
 *     summary: Delete a project
 *     tags: [Projects]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Project ID
 *     responses:
 *       200:
 *         description: Project deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Project deleted successfully
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.get('/:projectId', authenticate, generalRateLimit, ProjectController.getProject);
router.put('/:projectId', authenticate, generalRateLimit, ProjectController.updateProject);
router.delete('/:projectId', authenticate, strictRateLimit, ProjectController.deleteProject);

/**
 * @swagger
 * /api/v1/projects/{projectId}/environments:
 *   post:
 *     summary: Create a new environment for a project
 *     tags: [Environments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Project ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateEnvironmentRequest'
 *     responses:
 *       201:
 *         description: Environment created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Environment created successfully
 *                 environment:
 *                   $ref: '#/components/schemas/Environment'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 *       409:
 *         description: Environment name already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error: Environment name already exists in this project
 *               code: ENVIRONMENT_NAME_EXISTS
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 *   get:
 *     summary: Get all environments for a project
 *     tags: [Environments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Project ID
 *     responses:
 *       200:
 *         description: Environments retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 environments:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Environment'
 *                 stats:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: number
 *                       example: 3
 *                     active:
 *                       type: number
 *                       example: 2
 *                     inactive:
 *                       type: number
 *                       example: 1
 *                     byName:
 *                       type: object
 *                       additionalProperties:
 *                         type: number
 *                       example:
 *                         production: 1
 *                         staging: 1
 *                         development: 1
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.post('/:projectId/environments', authenticate, strictRateLimit, ProjectController.createEnvironment);
router.get('/:projectId/environments', authenticate, generalRateLimit, ProjectController.getEnvironments);

/**
 * @swagger
 * /api/v1/projects/{projectId}/environments/{environmentId}:
 *   put:
 *     summary: Update an environment
 *     tags: [Environments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Project ID
 *       - in: path
 *         name: environmentId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Environment ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateEnvironmentRequest'
 *     responses:
 *       200:
 *         description: Environment updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Environment updated successfully
 *                 environment:
 *                   $ref: '#/components/schemas/Environment'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 *       409:
 *         description: Environment name already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error: Environment name already exists in this project
 *               code: ENVIRONMENT_NAME_EXISTS
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 *   delete:
 *     summary: Delete an environment
 *     tags: [Environments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Project ID
 *       - in: path
 *         name: environmentId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Environment ID
 *     responses:
 *       200:
 *         description: Environment deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Environment deleted successfully
 *       400:
 *         description: Cannot delete last environment
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error: Cannot delete the last environment. Projects must have at least one environment.
 *               code: LAST_ENVIRONMENT_DELETE_FORBIDDEN
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.put('/:projectId/environments/:environmentId', authenticate, generalRateLimit, ProjectController.updateEnvironment);
router.delete('/:projectId/environments/:environmentId', authenticate, strictRateLimit, ProjectController.deleteEnvironment);

/**
 * @swagger
 * /api/v1/projects/{projectId}/environments/{environmentId}/toggle:
 *   post:
 *     summary: Toggle environment active status
 *     tags: [Environments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Project ID
 *       - in: path
 *         name: environmentId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Environment ID
 *     responses:
 *       200:
 *         description: Environment status toggled successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Environment activated successfully
 *                 environment:
 *                   $ref: '#/components/schemas/Environment'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.post('/:projectId/environments/:environmentId/toggle', authenticate, generalRateLimit, ProjectController.toggleEnvironment);

export default router;