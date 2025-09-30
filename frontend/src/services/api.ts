import {
    APIProject,
    Environment,
    CreateProjectData,
    UpdateProjectData,
    CreateEnvironmentData,
    UpdateEnvironmentData,
    ProjectsResponse,
    EnvironmentsResponse,
    AuthResponse,
    LoginCredentials,
    RegisterData,
    APIResponse
} from '@/types/api';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4010';

class APIError extends Error {
    constructor(
        message: string,
        public status: number,
        public code?: string,
        public details?: any
    ) {
        super(message);
        this.name = 'APIError';
    }
}

class APIService {
    private baseURL: string;
    private token: string | null = null;

    constructor(baseURL: string = API_BASE_URL) {
        this.baseURL = baseURL;

        // Initialize token from localStorage if available
        if (typeof window !== 'undefined') {
            this.token = localStorage.getItem('accessToken');
        }
    }

    setToken(token: string | null) {
        this.token = token;
        if (typeof window !== 'undefined') {
            if (token) {
                localStorage.setItem('accessToken', token);
            } else {
                localStorage.removeItem('accessToken');
            }
        }
    }

    getToken(): string | null {
        return this.token;
    }

    private async request<T>(
        endpoint: string,
        options: RequestInit = {}
    ): Promise<T> {
        const url = `${this.baseURL}${endpoint}`;

        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            ...(options.headers as Record<string, string>),
        };

        if (this.token) {
            headers.Authorization = `Bearer ${this.token}`;
        }

        const config: RequestInit = {
            ...options,
            headers,
        };

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            if (!response.ok) {
                throw new APIError(
                    data.error || 'An error occurred',
                    response.status,
                    data.code,
                    data.details
                );
            }

            return data;
        } catch (error) {
            if (error instanceof APIError) {
                throw error;
            }

            // Network or other errors
            throw new APIError(
                error instanceof Error ? error.message : 'Network error',
                0
            );
        }
    }

    // Authentication methods
    async login(credentials: LoginCredentials): Promise<AuthResponse> {
        const response = await this.request<AuthResponse>('/api/v1/auth/login', {
            method: 'POST',
            body: JSON.stringify(credentials),
        });

        this.setToken(response.accessToken);
        return response;
    }

    async register(data: RegisterData): Promise<AuthResponse> {
        const response = await this.request<AuthResponse>('/api/v1/auth/register', {
            method: 'POST',
            body: JSON.stringify(data),
        });

        this.setToken(response.accessToken);
        return response;
    }

    async logout(): Promise<void> {
        try {
            await this.request('/api/v1/auth/logout', {
                method: 'POST',
            });
        } finally {
            this.setToken(null);
        }
    }

    async refreshToken(refreshToken: string): Promise<{ accessToken: string }> {
        const response = await this.request<{ accessToken: string }>('/api/v1/auth/refresh-token', {
            method: 'POST',
            body: JSON.stringify({ refreshToken }),
        });

        this.setToken(response.accessToken);
        return response;
    }

    // Project methods
    async getProjects(params?: {
        page?: number;
        limit?: number;
        search?: string;
    }): Promise<ProjectsResponse> {
        const searchParams = new URLSearchParams();

        if (params?.page) searchParams.set('page', params.page.toString());
        if (params?.limit) searchParams.set('limit', params.limit.toString());
        if (params?.search) searchParams.set('search', params.search);

        const query = searchParams.toString();
        const endpoint = `/api/v1/projects${query ? `?${query}` : ''}`;

        return this.request<ProjectsResponse>(endpoint);
    }

    async getProject(projectId: string): Promise<{ project: APIProject }> {
        return this.request<{ project: APIProject }>(`/api/v1/projects/${projectId}`);
    }

    async createProject(data: CreateProjectData): Promise<{ project: APIProject; message: string }> {
        return this.request<{ project: APIProject; message: string }>('/api/v1/projects', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    async updateProject(
        projectId: string,
        data: UpdateProjectData
    ): Promise<{ project: APIProject; message: string }> {
        return this.request<{ project: APIProject; message: string }>(`/api/v1/projects/${projectId}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }

    async deleteProject(projectId: string): Promise<{ message: string }> {
        return this.request<{ message: string }>(`/api/v1/projects/${projectId}`, {
            method: 'DELETE',
        });
    }

    // Environment methods
    async getEnvironments(projectId: string): Promise<EnvironmentsResponse> {
        return this.request<EnvironmentsResponse>(`/api/v1/projects/${projectId}/environments`);
    }

    async createEnvironment(
        projectId: string,
        data: CreateEnvironmentData
    ): Promise<{ environment: Environment; message: string }> {
        return this.request<{ environment: Environment; message: string }>(
            `/api/v1/projects/${projectId}/environments`,
            {
                method: 'POST',
                body: JSON.stringify(data),
            }
        );
    }

    async updateEnvironment(
        projectId: string,
        environmentId: string,
        data: UpdateEnvironmentData
    ): Promise<{ environment: Environment; message: string }> {
        return this.request<{ environment: Environment; message: string }>(
            `/api/v1/projects/${projectId}/environments/${environmentId}`,
            {
                method: 'PUT',
                body: JSON.stringify(data),
            }
        );
    }

    async deleteEnvironment(
        projectId: string,
        environmentId: string
    ): Promise<{ message: string }> {
        return this.request<{ message: string }>(
            `/api/v1/projects/${projectId}/environments/${environmentId}`,
            {
                method: 'DELETE',
            }
        );
    }

    async toggleEnvironment(
        projectId: string,
        environmentId: string
    ): Promise<{ environment: Environment; message: string }> {
        return this.request<{ environment: Environment; message: string }>(
            `/api/v1/projects/${projectId}/environments/${environmentId}/toggle`,
            {
                method: 'POST',
            }
        );
    }

    // Health check
    async healthCheck(): Promise<{ status: string; service: string; timestamp: string }> {
        return this.request<{ status: string; service: string; timestamp: string }>('/health');
    }
}

export const apiService = new APIService();
export { APIError };