export interface User {
    id: string;
    email: string;
    name: string;
    plan: 'free' | 'pro' | 'enterprise';
    createdAt: string;
    updatedAt: string;
}

export interface AuthConfiguration {
    type: 'none' | 'bearer' | 'basic' | 'apikey';
    token?: string;
    username?: string;
    password?: string;
    apiKey?: string;
    headerName?: string;
}

export interface PublicShowcaseSettings {
    enabled: boolean;
    title?: string;
    description?: string;
    hideEndpoints?: string[];
    customBranding?: {
        primaryColor?: string;
        logo?: string;
    };
}

export interface Environment {
    id: string;
    projectId: string;
    name: string;
    baseUrl: string;
    authConfig: AuthConfiguration;
    isActive: boolean;
    createdAt: string;
    updatedAt?: string;
    testCount?: number;
    scanCount?: number;
    lastTestDate?: string;
    lastScanDate?: string;
}

export interface APIProject {
    id: string;
    userId: string;
    name: string;
    description: string | null;
    baseUrl: string;
    publicShowcase: PublicShowcaseSettings;
    createdAt: string;
    updatedAt: string;
    environmentCount?: number;
    environments?: Environment[];
}

export interface CreateProjectData {
    name: string;
    description?: string;
    baseUrl: string;
    publicShowcase?: PublicShowcaseSettings;
}

export interface UpdateProjectData {
    name?: string;
    description?: string;
    baseUrl?: string;
    publicShowcase?: PublicShowcaseSettings;
}

export interface CreateEnvironmentData {
    name: string;
    baseUrl: string;
    authConfig?: AuthConfiguration;
    isActive?: boolean;
}

export interface UpdateEnvironmentData {
    name?: string;
    baseUrl?: string;
    authConfig?: AuthConfiguration;
    isActive?: boolean;
}

export interface ProjectStats {
    total: number;
    publicShowcases: number;
    recentlyCreated: number;
}

export interface EnvironmentStats {
    total: number;
    active: number;
    inactive: number;
    byName: Record<string, number>;
}

export interface PaginationInfo {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

export interface APIResponse<T> {
    data?: T;
    message?: string;
    error?: string;
    code?: string;
    details?: any;
}

export interface ProjectsResponse {
    projects: APIProject[];
    pagination: PaginationInfo;
    stats: ProjectStats;
}

export interface EnvironmentsResponse {
    environments: Environment[];
    stats: EnvironmentStats;
}

export interface AuthResponse {
    user: User;
    accessToken: string;
    refreshToken: string;
}

export interface LoginCredentials {
    email: string;
    password: string;
}

export interface RegisterData {
    email: string;
    name: string;
    password: string;
    plan?: 'free' | 'pro' | 'enterprise';
}