import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 4010;

// Middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            ...helmet.contentSecurityPolicy.getDefaultDirectives(),
            "script-src": ["'self'", "'unsafe-inline'", "https://unpkg.com"],
            "style-src": ["'self'", "'unsafe-inline'", "https://unpkg.com"],
            "img-src": ["'self'", "data:", "https://unpkg.com"]
        }
    }
}));
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check endpoint
 *     tags: [Health]
 *     security: []
 *     responses:
 *       200:
 *         description: Service is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 service:
 *                   type: string
 *                   example: api-management
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                   example: 2024-01-15T10:30:00.000Z
 */
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        service: 'api-management',
        timestamp: new Date().toISOString()
    });
});

/**
 * @swagger
 * /api/v1/status:
 *   get:
 *     summary: API service status
 *     tags: [Health]
 *     security: []
 *     responses:
 *       200:
 *         description: API service status
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: API Management Service is running
 *                 version:
 *                   type: string
 *                   example: 1.0.0
 */
app.get('/api/v1/status', (req, res) => {
    res.json({
        message: 'API Management Service is running (Demo Mode)',
        version: '1.0.0'
    });
});

// Swagger documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    explorer: true,
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'Servitor API Documentation',
    swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
        filter: true,
        showExtensions: true,
        showCommonExtensions: true
    }
}));

// Swagger JSON endpoint
app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
});

// Demo endpoints that return mock data
app.post('/api/v1/auth/register', (req, res) => {
    res.status(201).json({
        message: 'User registered successfully (Demo)',
        user: {
            id: '123e4567-e89b-12d3-a456-426614174000',
            email: req.body.email || 'demo@example.com',
            name: req.body.name || 'Demo User',
            plan: req.body.plan || 'free'
        },
        tokens: {
            accessToken: 'demo-access-token',
            refreshToken: 'demo-refresh-token'
        }
    });
});

app.post('/api/v1/auth/login', (req, res) => {
    res.json({
        message: 'Login successful (Demo)',
        user: {
            id: '123e4567-e89b-12d3-a456-426614174000',
            email: req.body.email || 'demo@example.com',
            name: 'Demo User',
            plan: 'free'
        },
        tokens: {
            accessToken: 'demo-access-token',
            refreshToken: 'demo-refresh-token'
        }
    });
});

// Error handling middleware
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

app.listen(PORT, () => {
    console.log(`🚀 Servitor API Management Service (Demo) running on port ${PORT}`);
    console.log(`📚 API Documentation available at: http://localhost:${PORT}/api-docs`);
    console.log(`📄 OpenAPI Spec available at: http://localhost:${PORT}/api-docs.json`);
});