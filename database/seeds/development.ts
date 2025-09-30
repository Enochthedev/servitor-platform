import { db } from '../utils/connection';
import { logger } from '../utils/logger';
import bcrypt from 'bcrypt';

interface SeedUser {
    email: string;
    name: string;
    password: string;
    plan: 'free' | 'pro' | 'enterprise';
}

interface SeedProject {
    name: string;
    description: string;
    baseUrl: string;
    userEmail: string;
    publicShowcase?: {
        enabled: boolean;
        title?: string;
        description?: string;
    };
}

interface SeedEnvironment {
    name: string;
    baseUrl: string;
    projectName: string;
    authConfig?: any;
    isActive: boolean;
}

class DevelopmentSeeder {
    private users: SeedUser[] = [
        {
            email: 'admin@servitor.dev',
            name: 'Admin User',
            password: 'admin123',
            plan: 'enterprise',
        },
        {
            email: 'developer@example.com',
            name: 'John Developer',
            password: 'dev123',
            plan: 'pro',
        },
        {
            email: 'tester@example.com',
            name: 'Jane Tester',
            password: 'test123',
            plan: 'free',
        },
    ];

    private projects: SeedProject[] = [
        {
            name: 'E-commerce API',
            description: 'RESTful API for an e-commerce platform with user management, product catalog, and order processing',
            baseUrl: 'https://api.ecommerce-demo.com',
            userEmail: 'developer@example.com',
            publicShowcase: {
                enabled: true,
                title: 'E-commerce Platform API',
                description: 'High-performance API serving 10k+ requests per minute',
            },
        },
        {
            name: 'Social Media API',
            description: 'Social networking API with real-time messaging, posts, and user interactions',
            baseUrl: 'https://api.social-demo.com',
            userEmail: 'developer@example.com',
            publicShowcase: {
                enabled: true,
                title: 'Social Network API',
                description: 'Scalable social media backend with real-time features',
            },
        },
        {
            name: 'Internal Analytics API',
            description: 'Private analytics API for internal business intelligence',
            baseUrl: 'https://internal-analytics.company.com',
            userEmail: 'admin@servitor.dev',
            publicShowcase: {
                enabled: false,
            },
        },
        {
            name: 'Weather Service API',
            description: 'Weather data aggregation and forecasting API',
            baseUrl: 'https://api.weather-service.com',
            userEmail: 'tester@example.com',
        },
    ];

    private environments: SeedEnvironment[] = [
        {
            name: 'production',
            baseUrl: 'https://api.ecommerce-demo.com',
            projectName: 'E-commerce API',
            isActive: true,
        },
        {
            name: 'staging',
            baseUrl: 'https://staging-api.ecommerce-demo.com',
            projectName: 'E-commerce API',
            isActive: true,
        },
        {
            name: 'development',
            baseUrl: 'https://dev-api.ecommerce-demo.com',
            projectName: 'E-commerce API',
            isActive: false,
        },
        {
            name: 'production',
            baseUrl: 'https://api.social-demo.com',
            projectName: 'Social Media API',
            isActive: true,
        },
        {
            name: 'staging',
            baseUrl: 'https://staging-api.social-demo.com',
            projectName: 'Social Media API',
            isActive: true,
        },
        {
            name: 'production',
            baseUrl: 'https://internal-analytics.company.com',
            projectName: 'Internal Analytics API',
            isActive: true,
        },
        {
            name: 'production',
            baseUrl: 'https://api.weather-service.com',
            projectName: 'Weather Service API',
            isActive: true,
        },
    ];

    async seed(): Promise<void> {
        logger.info('Starting development database seeding...');

        try {
            await this.clearExistingData();
            await this.seedUsers();
            await this.seedProjects();
            await this.seedEnvironments();
            await this.seedAlertConfigurations();
            await this.seedSampleSecurityScans();

            logger.info('Development database seeding completed successfully');
        } catch (error) {
            logger.error('Database seeding failed:', error);
            throw error;
        }
    }

    private async clearExistingData(): Promise<void> {
        logger.info('Clearing existing development data...');

        await db.transaction(async (client) => {
            // Delete in reverse order of dependencies
            await client.query('DELETE FROM alert_configurations');
            await client.query('DELETE FROM security_scans');
            await client.query('DELETE FROM test_results');
            await client.query('DELETE FROM environments');
            await client.query('DELETE FROM api_projects');
            await client.query('DELETE FROM users');
        });

        logger.info('Existing data cleared');
    }

    private async seedUsers(): Promise<void> {
        logger.info('Seeding users...');

        for (const user of this.users) {
            const hashedPassword = await bcrypt.hash(user.password, 10);

            await db.query(
                `INSERT INTO users (email, name, password_hash, plan, settings) 
         VALUES ($1, $2, $3, $4, $5)`,
                [
                    user.email,
                    user.name,
                    hashedPassword,
                    user.plan,
                    JSON.stringify({
                        notifications: {
                            email: true,
                            webhook: false,
                            sms: false,
                        },
                        privacy: {
                            publicProfile: user.plan !== 'free',
                            shareMetrics: true,
                        },
                        defaultAlertThresholds: {
                            latency: 500,
                            errorRate: 5.0,
                            availability: 99.0,
                        },
                    }),
                ]
            );
        }

        logger.info(`Seeded ${this.users.length} users`);
    }

    private async seedProjects(): Promise<void> {
        logger.info('Seeding projects...');

        for (const project of this.projects) {
            // Get user ID
            const userResult = await db.query(
                'SELECT id FROM users WHERE email = $1',
                [project.userEmail]
            );

            if (userResult.rows.length === 0) {
                throw new Error(`User not found: ${project.userEmail}`);
            }

            const userId = userResult.rows[0].id;

            await db.query(
                `INSERT INTO api_projects (user_id, name, description, base_url, public_showcase) 
         VALUES ($1, $2, $3, $4, $5)`,
                [
                    userId,
                    project.name,
                    project.description,
                    project.baseUrl,
                    JSON.stringify(project.publicShowcase || { enabled: false }),
                ]
            );
        }

        logger.info(`Seeded ${this.projects.length} projects`);
    }

    private async seedEnvironments(): Promise<void> {
        logger.info('Seeding environments...');

        for (const env of this.environments) {
            // Get project ID
            const projectResult = await db.query(
                'SELECT id FROM api_projects WHERE name = $1',
                [env.projectName]
            );

            if (projectResult.rows.length === 0) {
                throw new Error(`Project not found: ${env.projectName}`);
            }

            const projectId = projectResult.rows[0].id;

            await db.query(
                `INSERT INTO environments (project_id, name, base_url, auth_config, is_active) 
         VALUES ($1, $2, $3, $4, $5)`,
                [
                    projectId,
                    env.name,
                    env.baseUrl,
                    JSON.stringify(env.authConfig || {}),
                    env.isActive,
                ]
            );
        }

        logger.info(`Seeded ${this.environments.length} environments`);
    }

    private async seedAlertConfigurations(): Promise<void> {
        logger.info('Seeding alert configurations...');

        // Get all projects and environments
        const projectsResult = await db.query(`
      SELECT p.id as project_id, p.name as project_name, e.id as environment_id, e.name as environment_name
      FROM api_projects p
      JOIN environments e ON p.id = e.project_id
      WHERE e.is_active = true
    `);

        const alertConfigs = [
            {
                metric_type: 'latency',
                threshold_value: 500,
                comparison_operator: '>',
                notification_channels: ['email'],
            },
            {
                metric_type: 'error_rate',
                threshold_value: 5.0,
                comparison_operator: '>',
                notification_channels: ['email', 'webhook'],
            },
            {
                metric_type: 'availability',
                threshold_value: 99.0,
                comparison_operator: '<',
                notification_channels: ['email'],
            },
        ];

        for (const project of projectsResult.rows) {
            for (const config of alertConfigs) {
                await db.query(
                    `INSERT INTO alert_configurations 
           (project_id, environment_id, metric_type, threshold_value, comparison_operator, notification_channels) 
           VALUES ($1, $2, $3, $4, $5, $6)`,
                    [
                        project.project_id,
                        project.environment_id,
                        config.metric_type,
                        config.threshold_value,
                        config.comparison_operator,
                        JSON.stringify(config.notification_channels),
                    ]
                );
            }
        }

        logger.info('Seeded alert configurations');
    }

    private async seedSampleSecurityScans(): Promise<void> {
        logger.info('Seeding sample security scans...');

        // Get all projects
        const projectsResult = await db.query('SELECT id, name FROM api_projects');

        const sampleFindings = [
            {
                severity: 'medium',
                category: 'Security Headers',
                description: 'Missing Content-Security-Policy header',
                endpoint: '/api/v1/users',
                recommendation: 'Add Content-Security-Policy header to prevent XSS attacks',
            },
            {
                severity: 'low',
                category: 'Information Disclosure',
                description: 'Server version exposed in response headers',
                endpoint: '/api/v1/health',
                recommendation: 'Remove or obfuscate server version information',
            },
            {
                severity: 'high',
                category: 'Authentication',
                description: 'Weak password policy detected',
                endpoint: '/api/v1/auth/register',
                recommendation: 'Implement stronger password requirements (min 8 chars, special characters)',
            },
        ];

        for (const project of projectsResult.rows) {
            await db.query(
                `INSERT INTO security_scans 
         (project_id, scan_type, status, findings, overall_score, ai_analysis) 
         VALUES ($1, $2, $3, $4, $5, $6)`,
                [
                    project.id,
                    'automated',
                    'completed',
                    JSON.stringify(sampleFindings),
                    75,
                    JSON.stringify({
                        summary: 'Overall security posture is good with some areas for improvement',
                        recommendations: [
                            'Implement missing security headers',
                            'Strengthen authentication mechanisms',
                            'Regular security scanning schedule',
                        ],
                        riskLevel: 'medium',
                    }),
                ]
            );
        }

        logger.info('Seeded sample security scans');
    }
}

export const developmentSeeder = new DevelopmentSeeder();

// CLI interface
if (require.main === module) {
    async function runSeeder() {
        try {
            await db.initializeMainPool();
            await developmentSeeder.seed();
        } catch (error) {
            logger.error('Seeding failed:', error);
            process.exit(1);
        } finally {
            await db.close();
        }
    }

    runSeeder();
}