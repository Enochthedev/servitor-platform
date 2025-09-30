import request from 'supertest';
import express from 'express';
import { ProjectController } from '@/controllers/ProjectController';
import { authenticate } from '@/middleware/auth';
import { apiProjectModel, environmentModel } from '@database/models';

// Mock the database models
jest.mock('@database/models', () => ({
    apiProjectModel: {
        createForUser: jest.fn(),
        findByUserId: jest.fn(),
        findByUserAndId: jest.fn(),
        findWithEnvironmentCount: jest.fn(),
        search: jest.fn(),
        getUserProjectStats: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
    },
    environmentModel: {
        createForProject: jest.fn(),
        findWithActivityCounts: jest.fn(),
        findByProjectId: jest.fn(),
        findByProjectAndId: jest.fn(),
        isNameUniqueInProject: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        toggleActive: jest.fn(),
        deleteByProjectId: jest.fn(),
        getProjectEnvironmentStats: jest.fn(),
    }
}));

// Mock fetch for URL validation
global.fetch = jest.fn();

// Mock authentication middleware
jest.mock('@/middleware/auth', () => ({
    authenticate: (req: any, res: any, next: any) => {
        req.user = {
            id: 'user-123',
            email: 'test@example.com',
            name: 'Test User',
            plan: 'free'
        };
        next();
    }
}));

const app = express();
app.use(express.json());

// Set up routes
app.post('/projects', authenticate, ProjectController.createProject);
app.get('/projects', authenticate, ProjectController.getProjects);
app.get('/projects/:projectId', authenticate, ProjectController.getProject);
app.put('/projects/:projectId', authenticate, ProjectController.updateProject);
app.delete('/projects/:projectId', authenticate, ProjectController.deleteProject);
app.post('/projects/:projectId/environments', authenticate, ProjectController.createEnvironment);
app.get('/projects/:projectId/environments', authenticate, ProjectController.getEnvironments);
app.put('/projects/:projectId/environments/:environmentId', authenticate, ProjectController.updateEnvironment);
app.delete('/projects/:projectId/environments/:environmentId', authenticate, ProjectController.deleteEnvironment);
app.post('/projects/:projectId/environments/:environmentId/toggle', authenticate, ProjectController.toggleEnvironment);

describe('ProjectController', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        (fetch as jest.Mock).mockResolvedValue({
            ok: true,
            status: 200
        });
    });

    describe('POST /projects', () => {
        it('should create a new project successfully', async () => {
            const mockProject = {
                id: 'project-123',
                userId: 'user-123',
                name: 'Test Project',
                description: 'A test project',
                baseUrl: 'https://api.example.com',
                publicShowcase: { enabled: false },
                createdAt: new Date(),
                updatedAt: new Date()
            };

            (apiProjectModel.findByUserId as jest.Mock).mockResolvedValue([]);
            (apiProjectModel.createForUser as jest.Mock).mockResolvedValue(mockProject);
            (environmentModel.createForProject as jest.Mock).mockResolvedValue({
                id: 'env-123',
                projectId: 'project-123',
                name: 'production',
                baseUrl: 'https://api.example.com',
                authConfig: { type: 'none' },
                isActive: true
            });

            const response = await request(app)
                .post('/projects')
                .send({
                    name: 'Test Project',
                    description: 'A test project',
                    baseUrl: 'https://api.example.com'
                });

            expect(response.status).toBe(201);
            expect(response.body.message).toBe('Project created successfully');
            expect(response.body.project).toMatchObject({
                id: 'project-123',
                userId: 'user-123',
                name: 'Test Project',
                description: 'A test project',
                baseUrl: 'https://api.example.com',
                publicShowcase: { enabled: false }
            });
            expect(apiProjectModel.createForUser).toHaveBeenCalledWith('user-123', {
                name: 'Test Project',
                description: 'A test project',
                baseUrl: 'https://api.example.com',
                publicShowcase: { enabled: false }
            });
        });

        it('should return 400 for invalid data', async () => {
            const response = await request(app)
                .post('/projects')
                .send({
                    name: '', // Invalid: empty name
                    baseUrl: 'invalid-url' // Invalid: not a URL
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Validation failed');
            expect(response.body.code).toBe('VALIDATION_ERROR');
        });

        it('should return 409 for duplicate project name', async () => {
            (apiProjectModel.findByUserId as jest.Mock).mockResolvedValue([
                { id: 'existing-project', name: 'Test Project' }
            ]);

            const response = await request(app)
                .post('/projects')
                .send({
                    name: 'Test Project',
                    baseUrl: 'https://api.example.com'
                });

            expect(response.status).toBe(409);
            expect(response.body.error).toBe('Project name already exists');
            expect(response.body.code).toBe('PROJECT_NAME_EXISTS');
        });

        it('should return 400 for invalid URL', async () => {
            (fetch as jest.Mock).mockRejectedValue(new Error('Invalid URL'));
            (apiProjectModel.findByUserId as jest.Mock).mockResolvedValue([]);

            const response = await request(app)
                .post('/projects')
                .send({
                    name: 'Test Project',
                    baseUrl: 'invalid://url'
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Base URL validation failed');
            expect(response.body.code).toBe('INVALID_BASE_URL');
        });
    });

    describe('GET /projects', () => {
        it('should get all projects for user', async () => {
            const mockProjects = [
                {
                    id: 'project-1',
                    name: 'Project 1',
                    environmentCount: 2
                },
                {
                    id: 'project-2',
                    name: 'Project 2',
                    environmentCount: 1
                }
            ];

            const mockStats = {
                total: 2,
                publicShowcases: 1,
                recentlyCreated: 1
            };

            (apiProjectModel.findWithEnvironmentCount as jest.Mock).mockResolvedValue(mockProjects);
            (apiProjectModel.getUserProjectStats as jest.Mock).mockResolvedValue(mockStats);

            const response = await request(app).get('/projects');

            expect(response.status).toBe(200);
            expect(response.body.projects).toEqual(mockProjects);
            expect(response.body.stats).toEqual(mockStats);
            expect(response.body.pagination).toEqual({
                page: 1,
                limit: 10,
                total: 2,
                totalPages: 1
            });
        });

        it('should search projects when search query provided', async () => {
            const mockProjects = [
                { id: 'project-1', name: 'API Project' }
            ];

            (apiProjectModel.search as jest.Mock).mockResolvedValue(mockProjects);
            (apiProjectModel.getUserProjectStats as jest.Mock).mockResolvedValue({
                total: 1,
                publicShowcases: 0,
                recentlyCreated: 1
            });

            const response = await request(app).get('/projects?search=API');

            expect(response.status).toBe(200);
            expect(apiProjectModel.search).toHaveBeenCalledWith('API', 'user-123');
        });
    });

    describe('GET /projects/:projectId', () => {
        it('should get a specific project with environments', async () => {
            const mockProject = {
                id: 'project-123',
                name: 'Test Project',
                userId: 'user-123'
            };

            const mockEnvironments = [
                {
                    id: 'env-1',
                    name: 'production',
                    testCount: 5,
                    scanCount: 2
                }
            ];

            (apiProjectModel.findByUserAndId as jest.Mock).mockResolvedValue(mockProject);
            (environmentModel.findWithActivityCounts as jest.Mock).mockResolvedValue(mockEnvironments);

            const response = await request(app).get('/projects/project-123');

            expect(response.status).toBe(200);
            expect(response.body.project).toEqual({
                ...mockProject,
                environments: mockEnvironments
            });
        });

        it('should return 404 for non-existent project', async () => {
            (apiProjectModel.findByUserAndId as jest.Mock).mockResolvedValue(null);

            const response = await request(app).get('/projects/non-existent');

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Project not found');
            expect(response.body.code).toBe('PROJECT_NOT_FOUND');
        });
    });

    describe('PUT /projects/:projectId', () => {
        it('should update a project successfully', async () => {
            const mockProject = {
                id: 'project-123',
                name: 'Old Name',
                userId: 'user-123'
            };

            const updatedProject = {
                ...mockProject,
                name: 'New Name'
            };

            (apiProjectModel.findByUserAndId as jest.Mock).mockResolvedValue(mockProject);
            (apiProjectModel.findByUserId as jest.Mock).mockResolvedValue([mockProject]);
            (apiProjectModel.update as jest.Mock).mockResolvedValue(updatedProject);

            const response = await request(app)
                .put('/projects/project-123')
                .send({
                    name: 'New Name'
                });

            expect(response.status).toBe(200);
            expect(response.body.message).toBe('Project updated successfully');
            expect(response.body.project).toEqual(updatedProject);
        });

        it('should return 404 for non-existent project', async () => {
            (apiProjectModel.findByUserAndId as jest.Mock).mockResolvedValue(null);

            const response = await request(app)
                .put('/projects/non-existent')
                .send({
                    name: 'New Name'
                });

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Project not found');
        });
    });

    describe('DELETE /projects/:projectId', () => {
        it('should delete a project successfully', async () => {
            const mockProject = {
                id: 'project-123',
                userId: 'user-123'
            };

            (apiProjectModel.findByUserAndId as jest.Mock).mockResolvedValue(mockProject);
            (environmentModel.deleteByProjectId as jest.Mock).mockResolvedValue(2);
            (apiProjectModel.delete as jest.Mock).mockResolvedValue(true);

            const response = await request(app).delete('/projects/project-123');

            expect(response.status).toBe(200);
            expect(response.body.message).toBe('Project deleted successfully');
            expect(environmentModel.deleteByProjectId).toHaveBeenCalledWith('project-123');
            expect(apiProjectModel.delete).toHaveBeenCalledWith('project-123');
        });

        it('should return 404 for non-existent project', async () => {
            (apiProjectModel.findByUserAndId as jest.Mock).mockResolvedValue(null);

            const response = await request(app).delete('/projects/non-existent');

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Project not found');
        });
    });

    describe('POST /projects/:projectId/environments', () => {
        it('should create an environment successfully', async () => {
            const mockProject = {
                id: 'project-123',
                userId: 'user-123'
            };

            const mockEnvironment = {
                id: 'env-123',
                projectId: 'project-123',
                name: 'staging',
                baseUrl: 'https://staging.example.com',
                authConfig: { type: 'none' },
                isActive: true
            };

            (apiProjectModel.findByUserAndId as jest.Mock).mockResolvedValue(mockProject);
            (environmentModel.isNameUniqueInProject as jest.Mock).mockResolvedValue(true);
            (environmentModel.createForProject as jest.Mock).mockResolvedValue(mockEnvironment);

            const response = await request(app)
                .post('/projects/project-123/environments')
                .send({
                    name: 'staging',
                    baseUrl: 'https://staging.example.com'
                });

            expect(response.status).toBe(201);
            expect(response.body.message).toBe('Environment created successfully');
            expect(response.body.environment).toEqual(mockEnvironment);
        });

        it('should return 409 for duplicate environment name', async () => {
            const mockProject = {
                id: 'project-123',
                userId: 'user-123'
            };

            (apiProjectModel.findByUserAndId as jest.Mock).mockResolvedValue(mockProject);
            (environmentModel.isNameUniqueInProject as jest.Mock).mockResolvedValue(false);

            const response = await request(app)
                .post('/projects/project-123/environments')
                .send({
                    name: 'production',
                    baseUrl: 'https://api.example.com'
                });

            expect(response.status).toBe(409);
            expect(response.body.error).toBe('Environment name already exists in this project');
            expect(response.body.code).toBe('ENVIRONMENT_NAME_EXISTS');
        });
    });

    describe('DELETE /projects/:projectId/environments/:environmentId', () => {
        it('should delete an environment successfully', async () => {
            const mockProject = {
                id: 'project-123',
                userId: 'user-123'
            };

            const mockEnvironment = {
                id: 'env-123',
                projectId: 'project-123'
            };

            (apiProjectModel.findByUserAndId as jest.Mock).mockResolvedValue(mockProject);
            (environmentModel.findByProjectAndId as jest.Mock).mockResolvedValue(mockEnvironment);
            (environmentModel.findByProjectId as jest.Mock).mockResolvedValue([
                mockEnvironment,
                { id: 'env-456', projectId: 'project-123' }
            ]);
            (environmentModel.delete as jest.Mock).mockResolvedValue(true);

            const response = await request(app)
                .delete('/projects/project-123/environments/env-123');

            expect(response.status).toBe(200);
            expect(response.body.message).toBe('Environment deleted successfully');
        });

        it('should return 400 when trying to delete last environment', async () => {
            const mockProject = {
                id: 'project-123',
                userId: 'user-123'
            };

            const mockEnvironment = {
                id: 'env-123',
                projectId: 'project-123'
            };

            (apiProjectModel.findByUserAndId as jest.Mock).mockResolvedValue(mockProject);
            (environmentModel.findByProjectAndId as jest.Mock).mockResolvedValue(mockEnvironment);
            (environmentModel.findByProjectId as jest.Mock).mockResolvedValue([mockEnvironment]);

            const response = await request(app)
                .delete('/projects/project-123/environments/env-123');

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Cannot delete the last environment. Projects must have at least one environment.');
            expect(response.body.code).toBe('LAST_ENVIRONMENT_DELETE_FORBIDDEN');
        });
    });

    describe('POST /projects/:projectId/environments/:environmentId/toggle', () => {
        it('should toggle environment status successfully', async () => {
            const mockProject = {
                id: 'project-123',
                userId: 'user-123'
            };

            const mockEnvironment = {
                id: 'env-123',
                projectId: 'project-123',
                isActive: false
            };

            const toggledEnvironment = {
                ...mockEnvironment,
                isActive: true
            };

            (apiProjectModel.findByUserAndId as jest.Mock).mockResolvedValue(mockProject);
            (environmentModel.findByProjectAndId as jest.Mock).mockResolvedValue(mockEnvironment);
            (environmentModel.toggleActive as jest.Mock).mockResolvedValue(toggledEnvironment);

            const response = await request(app)
                .post('/projects/project-123/environments/env-123/toggle');

            expect(response.status).toBe(200);
            expect(response.body.message).toBe('Environment activated successfully');
            expect(response.body.environment).toEqual(toggledEnvironment);
        });
    });
});