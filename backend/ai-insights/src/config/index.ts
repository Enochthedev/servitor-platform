import dotenv from 'dotenv';
import { AIServiceConfig } from '../types/analysis';

dotenv.config();

export const config = {
    server: {
        port: parseInt(process.env.PORT || '3004', 10),
        nodeEnv: process.env.NODE_ENV || 'development',
        corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000'
    },

    ai: {
        provider: 'openai' as const,
        model: process.env.OPENAI_MODEL || 'gpt-4',
        maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS || '2000', 10),
        temperature: parseFloat(process.env.OPENAI_TEMPERATURE || '0.3'),
        timeout: 30000,
        retryAttempts: 3,
        fallbackModel: 'gpt-3.5-turbo'
    } as AIServiceConfig,

    database: {
        url: process.env.DATABASE_URL || 'postgresql://username:password@localhost:5432/servitor_db'
    },

    redis: {
        url: process.env.REDIS_URL || 'redis://localhost:6379',
        password: process.env.REDIS_PASSWORD || undefined
    },

    auth: {
        jwtSecret: process.env.JWT_SECRET || 'your_jwt_secret_here'
    },

    rateLimit: {
        windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutes
        maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10)
    },

    logging: {
        level: process.env.LOG_LEVEL || 'info'
    }
};

// Validate required environment variables
const requiredEnvVars = ['OPENAI_API_KEY', 'DATABASE_URL', 'JWT_SECRET'];

for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
        throw new Error(`Required environment variable ${envVar} is not set`);
    }
}

export default config;