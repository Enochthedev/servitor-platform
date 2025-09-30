import { db } from '../utils/connection';

// Mock environment variables for testing
process.env.NODE_ENV = 'test';
process.env.DB_HOST = 'localhost';
process.env.DB_PORT = '5432';
process.env.DB_NAME = 'servitor_test';
process.env.DB_USER = 'servitor';
process.env.DB_PASSWORD = 'servitor_test_password';
process.env.TIMESCALE_HOST = 'localhost';
process.env.TIMESCALE_PORT = '5433';
process.env.TIMESCALE_DB = 'servitor_metrics_test';
process.env.TIMESCALE_USER = 'servitor';
process.env.TIMESCALE_PASSWORD = 'servitor_test_password';

// Global test setup
beforeAll(async () => {
    // Initialize database connections for testing
    // Note: In a real test environment, you would set up test databases
    console.log('Test setup: Database connections would be initialized here');
});

afterAll(async () => {
    // Close database connections after all tests
    await db.close();
});

// Helper function to create test data
export const createTestUser = () => ({
    email: `test-${Date.now()}@example.com`,
    name: 'Test User',
    password: 'testpassword123',
    plan: 'free' as const,
});

export const createTestProject = (userId: string) => ({
    name: `Test Project ${Date.now()}`,
    description: 'A test project',
    baseUrl: 'https://api.test.com',
    userId,
});

export const createTestEnvironment = (projectId: string) => ({
    name: 'test',
    baseUrl: 'https://test-api.example.com',
    projectId,
    isActive: true,
});

export const createTestMetric = (projectId: string) => ({
    projectId,
    environment: 'test',
    endpoint: '/api/test',
    method: 'GET',
    statusCode: 200,
    latencyMs: 150,
    throughputRps: 10,
    errorRate: 0,
});