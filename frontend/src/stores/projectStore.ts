import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import {
    APIProject,
    Environment,
    CreateProjectData,
    UpdateProjectData,
    CreateEnvironmentData,
    UpdateEnvironmentData,
    ProjectStats,
    EnvironmentStats,
    PaginationInfo
} from '@/types/api';
import { apiService, APIError } from '@/services/api';

interface ProjectStore {
    // State
    projects: APIProject[];
    currentProject: APIProject | null;
    environments: Environment[];
    projectStats: ProjectStats | null;
    environmentStats: EnvironmentStats | null;
    pagination: PaginationInfo | null;
    isLoading: boolean;
    error: string | null;

    // Actions
    fetchProjects: (params?: { page?: number; limit?: number; search?: string }) => Promise<void>;
    fetchProject: (projectId: string) => Promise<void>;
    createProject: (data: CreateProjectData) => Promise<APIProject>;
    updateProject: (projectId: string, data: UpdateProjectData) => Promise<APIProject>;
    deleteProject: (projectId: string) => Promise<void>;

    fetchEnvironments: (projectId: string) => Promise<void>;
    createEnvironment: (projectId: string, data: CreateEnvironmentData) => Promise<Environment>;
    updateEnvironment: (projectId: string, environmentId: string, data: UpdateEnvironmentData) => Promise<Environment>;
    deleteEnvironment: (projectId: string, environmentId: string) => Promise<void>;
    toggleEnvironment: (projectId: string, environmentId: string) => Promise<Environment>;

    setCurrentProject: (project: APIProject | null) => void;
    clearError: () => void;
    reset: () => void;
}

const initialState = {
    projects: [],
    currentProject: null,
    environments: [],
    projectStats: null,
    environmentStats: null,
    pagination: null,
    isLoading: false,
    error: null,
};

export const useProjectStore = create<ProjectStore>()(
    devtools(
        (set, get) => ({
            ...initialState,

            fetchProjects: async (params) => {
                set({ isLoading: true, error: null });
                try {
                    const response = await apiService.getProjects(params);
                    set({
                        projects: response.projects,
                        projectStats: response.stats,
                        pagination: response.pagination,
                        isLoading: false,
                    });
                } catch (error) {
                    const errorMessage = error instanceof APIError ? error.message : 'Failed to fetch projects';
                    set({ error: errorMessage, isLoading: false });
                    throw error;
                }
            },

            fetchProject: async (projectId) => {
                set({ isLoading: true, error: null });
                try {
                    const response = await apiService.getProject(projectId);
                    set({
                        currentProject: response.project,
                        environments: response.project.environments || [],
                        isLoading: false,
                    });
                } catch (error) {
                    const errorMessage = error instanceof APIError ? error.message : 'Failed to fetch project';
                    set({ error: errorMessage, isLoading: false });
                    throw error;
                }
            },

            createProject: async (data) => {
                set({ isLoading: true, error: null });
                try {
                    const response = await apiService.createProject(data);
                    const newProject = response.project;

                    set((state) => ({
                        projects: [newProject, ...state.projects],
                        isLoading: false,
                    }));

                    return newProject;
                } catch (error) {
                    const errorMessage = error instanceof APIError ? error.message : 'Failed to create project';
                    set({ error: errorMessage, isLoading: false });
                    throw error;
                }
            },

            updateProject: async (projectId, data) => {
                set({ isLoading: true, error: null });
                try {
                    const response = await apiService.updateProject(projectId, data);
                    const updatedProject = response.project;

                    set((state) => ({
                        projects: state.projects.map((p) =>
                            p.id === projectId ? updatedProject : p
                        ),
                        currentProject: state.currentProject?.id === projectId ? updatedProject : state.currentProject,
                        isLoading: false,
                    }));

                    return updatedProject;
                } catch (error) {
                    const errorMessage = error instanceof APIError ? error.message : 'Failed to update project';
                    set({ error: errorMessage, isLoading: false });
                    throw error;
                }
            },

            deleteProject: async (projectId) => {
                set({ isLoading: true, error: null });
                try {
                    await apiService.deleteProject(projectId);

                    set((state) => ({
                        projects: state.projects.filter((p) => p.id !== projectId),
                        currentProject: state.currentProject?.id === projectId ? null : state.currentProject,
                        environments: state.currentProject?.id === projectId ? [] : state.environments,
                        isLoading: false,
                    }));
                } catch (error) {
                    const errorMessage = error instanceof APIError ? error.message : 'Failed to delete project';
                    set({ error: errorMessage, isLoading: false });
                    throw error;
                }
            },

            fetchEnvironments: async (projectId) => {
                set({ isLoading: true, error: null });
                try {
                    const response = await apiService.getEnvironments(projectId);
                    set({
                        environments: response.environments,
                        environmentStats: response.stats,
                        isLoading: false,
                    });
                } catch (error) {
                    const errorMessage = error instanceof APIError ? error.message : 'Failed to fetch environments';
                    set({ error: errorMessage, isLoading: false });
                    throw error;
                }
            },

            createEnvironment: async (projectId, data) => {
                set({ isLoading: true, error: null });
                try {
                    const response = await apiService.createEnvironment(projectId, data);
                    const newEnvironment = response.environment;

                    set((state) => ({
                        environments: [...state.environments, newEnvironment],
                        isLoading: false,
                    }));

                    return newEnvironment;
                } catch (error) {
                    const errorMessage = error instanceof APIError ? error.message : 'Failed to create environment';
                    set({ error: errorMessage, isLoading: false });
                    throw error;
                }
            },

            updateEnvironment: async (projectId, environmentId, data) => {
                set({ isLoading: true, error: null });
                try {
                    const response = await apiService.updateEnvironment(projectId, environmentId, data);
                    const updatedEnvironment = response.environment;

                    set((state) => ({
                        environments: state.environments.map((e) =>
                            e.id === environmentId ? updatedEnvironment : e
                        ),
                        isLoading: false,
                    }));

                    return updatedEnvironment;
                } catch (error) {
                    const errorMessage = error instanceof APIError ? error.message : 'Failed to update environment';
                    set({ error: errorMessage, isLoading: false });
                    throw error;
                }
            },

            deleteEnvironment: async (projectId, environmentId) => {
                set({ isLoading: true, error: null });
                try {
                    await apiService.deleteEnvironment(projectId, environmentId);

                    set((state) => ({
                        environments: state.environments.filter((e) => e.id !== environmentId),
                        isLoading: false,
                    }));
                } catch (error) {
                    const errorMessage = error instanceof APIError ? error.message : 'Failed to delete environment';
                    set({ error: errorMessage, isLoading: false });
                    throw error;
                }
            },

            toggleEnvironment: async (projectId, environmentId) => {
                set({ isLoading: true, error: null });
                try {
                    const response = await apiService.toggleEnvironment(projectId, environmentId);
                    const updatedEnvironment = response.environment;

                    set((state) => ({
                        environments: state.environments.map((e) =>
                            e.id === environmentId ? updatedEnvironment : e
                        ),
                        isLoading: false,
                    }));

                    return updatedEnvironment;
                } catch (error) {
                    const errorMessage = error instanceof APIError ? error.message : 'Failed to toggle environment';
                    set({ error: errorMessage, isLoading: false });
                    throw error;
                }
            },

            setCurrentProject: (project) => {
                set({ currentProject: project });
            },

            clearError: () => {
                set({ error: null });
            },

            reset: () => {
                set(initialState);
            },
        }),
        {
            name: 'project-store',
        }
    )
);