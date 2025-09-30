import { Request, Response } from 'express';
import { apiProjectModel, environmentModel } from '@database/models';
import { AuthenticatedRequest } from '@/middleware/auth';
import { CreateAPIProjectData, UpdateAPIProjectData } from '@database/models/APIProject';
import { CreateEnvironmentData, UpdateEnvironmentData } from '@database/models/Environment';
import { z } from 'zod';

// Validation schemas
const createProjectSchema = z.object({
    name: z.string().min(1, 'Project name is required').max(100, 'Project name too long'),
    description: z.string().max(500, 'Description too long').optional(),
    baseUrl: z.string().url('Invalid base URL format'),
    publicShowcase: z.object({
        enabled: z.boolean().default(false),
        title: z.string().optional(),
        description: z.string().optional(),
        hideEndpoints: z.array(z.string()).optional(),
        customBranding: z.object({
            primaryColor: z.string().optional(),
            logo: z.string().optional()
        }).optional()
    }).optional()
});

const updateProjectSchema = z.object({
    name: z.string().min(1, 'Project name is required').max(100, 'Project name too long').optional(),
    description: z.string().max(500, 'Description too long').optional(),
    baseUrl: z.string().url('Invalid base URL format').optional(),
    publicShowcase: z.object({
        enabled: z.boolean().optional(),
        title: z.string().optional(),
        description: z.string().optional(),
        hideEndpoints: z.array(z.string()).optional(),
        customBranding: z.object({
            primaryColor: z.string().optional(),
            logo: z.string().optional()
        }).optional()
    }).optional()
});

const createEnvironmentSchema = z.object({
    name: z.string().min(1, 'Environment name is required').max(50, 'Environment name too long'),
    baseUrl: z.string().url('Invalid base URL format'),
    authConfig: z.object({
        type: z.enum(['none', 'bearer', 'basic', 'apikey']).default('none'),
        token: z.string().optional(),
        username: z.string().optional(),
        password: z.string().optional(),
        apiKey: z.string().optional(),
        headerName: z.string().optional()
    }).optional(),
    isActive: z.boolean().default(true)
});

const updateEnvironmentSchema = createEnvironmentSchema.partial();

export class ProjectController {
    /**
     * Create a new API project
     */
    static async createProject(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const validation = createProjectSchema.safeParse(req.body);
            if (!validation.success) {
                res.status(400).json({
                    error: 'Validation failed',
                    code: 'VALIDATION_ERROR',
                    details: validation.error.errors
                });
                return;
            }

            const { name, description, baseUrl, publicShowcase } = validation.data;

            // Check if user already has a project with this name
            const existingProjects = await apiProjectModel.findByUserId(req.user.id);
            const nameExists = existingProjects.some(p => p.name.toLowerCase() === name.toLowerCase());

            if (nameExists) {
                res.status(409).json({
                    error: 'Project name already exists',
                    code: 'PROJECT_NAME_EXISTS'
                });
                return;
            }

            // Validate URL format and accessibility
            const urlValidation = await ProjectController.validateUrl(baseUrl);
            if (!urlValidation.valid) {
                res.status(400).json({
                    error: 'Base URL validation failed',
                    code: 'INVALID_BASE_URL',
                    details: urlValidation.error
                });
                return;
            }

            const projectData: CreateAPIProjectData = {
                name,
                description,
                baseUrl,
                publicShowcase: publicShowcase || { enabled: false }
            };

            const project = await apiProjectModel.createForUser(req.user.id, projectData);

            // Create default environment
            await environmentModel.createForProject(project.id, {
                name: 'production',
                baseUrl: baseUrl,
                authConfig: { type: 'none' },
                isActive: true
            });

            res.status(201).json({
                message: 'Project created successfully',
                project
            });
        } catch (error) {
            console.error('Create project error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'CREATE_PROJECT_ERROR'
            });
        }
    }

    /**
     * Get all projects for the authenticated user
     */
    static async getProjects(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 10;
            const search = req.query.search as string;

            let projects;
            if (search) {
                projects = await apiProjectModel.search(search, req.user.id);
            } else {
                projects = await apiProjectModel.findWithEnvironmentCount(req.user.id);
            }

            // Apply pagination
            const startIndex = (page - 1) * limit;
            const endIndex = startIndex + limit;
            const paginatedProjects = projects.slice(startIndex, endIndex);

            // Get user project statistics
            const stats = await apiProjectModel.getUserProjectStats(req.user.id);

            res.json({
                projects: paginatedProjects,
                pagination: {
                    page,
                    limit,
                    total: projects.length,
                    totalPages: Math.ceil(projects.length / limit)
                },
                stats
            });
        } catch (error) {
            console.error('Get projects error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'GET_PROJECTS_ERROR'
            });
        }
    }

    /**
     * Get a specific project by ID
     */
    static async getProject(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { projectId } = req.params;

            const project = await apiProjectModel.findByUserAndId(req.user.id, projectId);
            if (!project) {
                res.status(404).json({
                    error: 'Project not found',
                    code: 'PROJECT_NOT_FOUND'
                });
                return;
            }

            // Get environments for this project
            const environments = await environmentModel.findWithActivityCounts(projectId);

            res.json({
                project: {
                    ...project,
                    environments
                }
            });
        } catch (error) {
            console.error('Get project error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'GET_PROJECT_ERROR'
            });
        }
    }

    /**
     * Update a project
     */
    static async updateProject(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { projectId } = req.params;

            // Check if project exists and belongs to user
            const existingProject = await apiProjectModel.findByUserAndId(req.user.id, projectId);
            if (!existingProject) {
                res.status(404).json({
                    error: 'Project not found',
                    code: 'PROJECT_NOT_FOUND'
                });
                return;
            }

            const validation = updateProjectSchema.safeParse(req.body);
            if (!validation.success) {
                res.status(400).json({
                    error: 'Validation failed',
                    code: 'VALIDATION_ERROR',
                    details: validation.error.errors
                });
                return;
            }

            const updateData = validation.data;

            // Check for name conflicts if name is being updated
            if (updateData.name && updateData.name !== existingProject.name) {
                const existingProjects = await apiProjectModel.findByUserId(req.user.id);
                const nameExists = existingProjects.some(p =>
                    p.id !== projectId && p.name.toLowerCase() === updateData.name!.toLowerCase()
                );

                if (nameExists) {
                    res.status(409).json({
                        error: 'Project name already exists',
                        code: 'PROJECT_NAME_EXISTS'
                    });
                    return;
                }
            }

            // Validate URL if being updated
            if (updateData.baseUrl) {
                const urlValidation = await ProjectController.validateUrl(updateData.baseUrl);
                if (!urlValidation.valid) {
                    res.status(400).json({
                        error: 'Base URL validation failed',
                        code: 'INVALID_BASE_URL',
                        details: urlValidation.error
                    });
                    return;
                }
            }

            const updatedProject = await apiProjectModel.update(projectId, updateData as UpdateAPIProjectData);

            res.json({
                message: 'Project updated successfully',
                project: updatedProject
            });
        } catch (error) {
            console.error('Update project error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'UPDATE_PROJECT_ERROR'
            });
        }
    }

    /**
     * Delete a project
     */
    static async deleteProject(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { projectId } = req.params;

            // Check if project exists and belongs to user
            const project = await apiProjectModel.findByUserAndId(req.user.id, projectId);
            if (!project) {
                res.status(404).json({
                    error: 'Project not found',
                    code: 'PROJECT_NOT_FOUND'
                });
                return;
            }

            // Delete associated environments first
            await environmentModel.deleteByProjectId(projectId);

            // Delete the project
            const success = await apiProjectModel.delete(projectId);
            if (!success) {
                res.status(500).json({
                    error: 'Failed to delete project',
                    code: 'DELETE_PROJECT_FAILED'
                });
                return;
            }

            res.json({
                message: 'Project deleted successfully'
            });
        } catch (error) {
            console.error('Delete project error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'DELETE_PROJECT_ERROR'
            });
        }
    }

    /**
     * Create an environment for a project
     */
    static async createEnvironment(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { projectId } = req.params;

            // Check if project exists and belongs to user
            const project = await apiProjectModel.findByUserAndId(req.user.id, projectId);
            if (!project) {
                res.status(404).json({
                    error: 'Project not found',
                    code: 'PROJECT_NOT_FOUND'
                });
                return;
            }

            const validation = createEnvironmentSchema.safeParse(req.body);
            if (!validation.success) {
                res.status(400).json({
                    error: 'Validation failed',
                    code: 'VALIDATION_ERROR',
                    details: validation.error.errors
                });
                return;
            }

            const { name, baseUrl, authConfig, isActive } = validation.data;

            // Check if environment name is unique within the project
            const isNameUnique = await environmentModel.isNameUniqueInProject(projectId, name);
            if (!isNameUnique) {
                res.status(409).json({
                    error: 'Environment name already exists in this project',
                    code: 'ENVIRONMENT_NAME_EXISTS'
                });
                return;
            }

            // Validate URL
            const urlValidation = await ProjectController.validateUrl(baseUrl);
            if (!urlValidation.valid) {
                res.status(400).json({
                    error: 'Base URL validation failed',
                    code: 'INVALID_BASE_URL',
                    details: urlValidation.error
                });
                return;
            }

            const environmentData: CreateEnvironmentData = {
                name,
                baseUrl,
                authConfig: authConfig || { type: 'none' },
                isActive: isActive !== undefined ? isActive : true
            };

            const environment = await environmentModel.createForProject(projectId, environmentData);

            res.status(201).json({
                message: 'Environment created successfully',
                environment
            });
        } catch (error) {
            console.error('Create environment error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'CREATE_ENVIRONMENT_ERROR'
            });
        }
    }

    /**
     * Get environments for a project
     */
    static async getEnvironments(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { projectId } = req.params;

            // Check if project exists and belongs to user
            const project = await apiProjectModel.findByUserAndId(req.user.id, projectId);
            if (!project) {
                res.status(404).json({
                    error: 'Project not found',
                    code: 'PROJECT_NOT_FOUND'
                });
                return;
            }

            const environments = await environmentModel.findWithActivityCounts(projectId);
            const stats = await environmentModel.getProjectEnvironmentStats(projectId);

            res.json({
                environments,
                stats
            });
        } catch (error) {
            console.error('Get environments error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'GET_ENVIRONMENTS_ERROR'
            });
        }
    }

    /**
     * Update an environment
     */
    static async updateEnvironment(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { projectId, environmentId } = req.params;

            // Check if project exists and belongs to user
            const project = await apiProjectModel.findByUserAndId(req.user.id, projectId);
            if (!project) {
                res.status(404).json({
                    error: 'Project not found',
                    code: 'PROJECT_NOT_FOUND'
                });
                return;
            }

            // Check if environment exists and belongs to project
            const environment = await environmentModel.findByProjectAndId(projectId, environmentId);
            if (!environment) {
                res.status(404).json({
                    error: 'Environment not found',
                    code: 'ENVIRONMENT_NOT_FOUND'
                });
                return;
            }

            const validation = updateEnvironmentSchema.safeParse(req.body);
            if (!validation.success) {
                res.status(400).json({
                    error: 'Validation failed',
                    code: 'VALIDATION_ERROR',
                    details: validation.error.errors
                });
                return;
            }

            const updateData = validation.data;

            // Check for name conflicts if name is being updated
            if (updateData.name && updateData.name !== environment.name) {
                const isNameUnique = await environmentModel.isNameUniqueInProject(
                    projectId,
                    updateData.name,
                    environmentId
                );
                if (!isNameUnique) {
                    res.status(409).json({
                        error: 'Environment name already exists in this project',
                        code: 'ENVIRONMENT_NAME_EXISTS'
                    });
                    return;
                }
            }

            // Validate URL if being updated
            if (updateData.baseUrl) {
                const urlValidation = await ProjectController.validateUrl(updateData.baseUrl);
                if (!urlValidation.valid) {
                    res.status(400).json({
                        error: 'Base URL validation failed',
                        code: 'INVALID_BASE_URL',
                        details: urlValidation.error
                    });
                    return;
                }
            }

            const updatedEnvironment = await environmentModel.update(environmentId, updateData as UpdateEnvironmentData);

            res.json({
                message: 'Environment updated successfully',
                environment: updatedEnvironment
            });
        } catch (error) {
            console.error('Update environment error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'UPDATE_ENVIRONMENT_ERROR'
            });
        }
    }

    /**
     * Delete an environment
     */
    static async deleteEnvironment(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { projectId, environmentId } = req.params;

            // Check if project exists and belongs to user
            const project = await apiProjectModel.findByUserAndId(req.user.id, projectId);
            if (!project) {
                res.status(404).json({
                    error: 'Project not found',
                    code: 'PROJECT_NOT_FOUND'
                });
                return;
            }

            // Check if environment exists and belongs to project
            const environment = await environmentModel.findByProjectAndId(projectId, environmentId);
            if (!environment) {
                res.status(404).json({
                    error: 'Environment not found',
                    code: 'ENVIRONMENT_NOT_FOUND'
                });
                return;
            }

            // Check if this is the last environment (prevent deletion)
            const allEnvironments = await environmentModel.findByProjectId(projectId);
            if (allEnvironments.length <= 1) {
                res.status(400).json({
                    error: 'Cannot delete the last environment. Projects must have at least one environment.',
                    code: 'LAST_ENVIRONMENT_DELETE_FORBIDDEN'
                });
                return;
            }

            const success = await environmentModel.delete(environmentId);
            if (!success) {
                res.status(500).json({
                    error: 'Failed to delete environment',
                    code: 'DELETE_ENVIRONMENT_FAILED'
                });
                return;
            }

            res.json({
                message: 'Environment deleted successfully'
            });
        } catch (error) {
            console.error('Delete environment error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'DELETE_ENVIRONMENT_ERROR'
            });
        }
    }

    /**
     * Toggle environment active status
     */
    static async toggleEnvironment(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { projectId, environmentId } = req.params;

            // Check if project exists and belongs to user
            const project = await apiProjectModel.findByUserAndId(req.user.id, projectId);
            if (!project) {
                res.status(404).json({
                    error: 'Project not found',
                    code: 'PROJECT_NOT_FOUND'
                });
                return;
            }

            // Check if environment exists and belongs to project
            const environment = await environmentModel.findByProjectAndId(projectId, environmentId);
            if (!environment) {
                res.status(404).json({
                    error: 'Environment not found',
                    code: 'ENVIRONMENT_NOT_FOUND'
                });
                return;
            }

            const updatedEnvironment = await environmentModel.toggleActive(environmentId);

            res.json({
                message: `Environment ${updatedEnvironment?.isActive ? 'activated' : 'deactivated'} successfully`,
                environment: updatedEnvironment
            });
        } catch (error) {
            console.error('Toggle environment error:', error);
            res.status(500).json({
                error: 'Internal server error',
                code: 'TOGGLE_ENVIRONMENT_ERROR'
            });
        }
    }

    /**
     * Validate URL accessibility and format
     */
    private static async validateUrl(url: string): Promise<{ valid: boolean; error?: string }> {
        try {
            // Basic URL format validation
            const urlObj = new URL(url);

            // Only allow HTTP and HTTPS
            if (!['http:', 'https:'].includes(urlObj.protocol)) {
                return { valid: false, error: 'Only HTTP and HTTPS protocols are allowed' };
            }

            // Try to make a HEAD request to check if URL is accessible
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout

            try {
                const response = await fetch(url, {
                    method: 'HEAD',
                    signal: controller.signal,
                    headers: {
                        'User-Agent': 'Servitor-Bot/1.0'
                    }
                });
                clearTimeout(timeoutId);

                // Accept any response (including errors) as long as the URL is reachable
                return { valid: true };
            } catch (fetchError) {
                clearTimeout(timeoutId);

                // If it's a network error, still consider the URL format valid
                // The actual connectivity will be tested during monitoring
                if (fetchError instanceof Error && fetchError.name === 'AbortError') {
                    return { valid: false, error: 'URL request timed out' };
                }

                // For other fetch errors, consider URL format valid but note the connectivity issue
                return { valid: true }; // Allow URL even if not currently accessible
            }
        } catch (error) {
            return { valid: false, error: 'Invalid URL format' };
        }
    }
}