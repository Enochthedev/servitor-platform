import { logger } from '../utils/logger';

// Mock environment variables for testing
process.env.NODE_ENV = 'test';
process.env.OPENAI_API_KEY = 'test-api-key';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test_db';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.JWT_SECRET = 'test-jwt-secret';

// Suppress logs during testing
logger.transports.forEach((transport) => {
    transport.silent = true;
});

// Global test setup
beforeAll(async () => {
    // Setup code that runs before all tests
});

afterAll(async () => {
    // Cleanup code that runs after all tests
});

// Mock console methods to reduce noise in tests
global.console = {
    ...console,
    log: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
};