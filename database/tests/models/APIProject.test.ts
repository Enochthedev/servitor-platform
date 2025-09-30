import { apiProjectModel } from '@database/models/APIProject';
import { createTestProject } from '../setup';

describe('APIProject Model', () => {
    const userId = '123e4567-e89b-12d3-a456-426614174000';

    describe('Validation', () => {
        it('should validate correct project data', () => {
            const projectData = {
                name: 'Test API',
                description: 'A test API project',
                baseUrl: 'https://api.example.com'
            };

            const validation = (apiProjectModel as any).validate(
                (apiProjectModel as any).createSchema,
                projectData
            );

            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);
        });

        it('should reject empty name', () => {
            const projectData = {
                name: '',
                baseUrl: 'https://api.example.com'
            };

            const validation = (apiProjectModel as any).validate(
                (apiProjectModel as any).createSchema,
                projectData
            );

            expect(validation.isValid).toBe(false);
            expect(validation.errors.some((error: string) => error.includes('name'))).toBe(true);
        });

        it('should reject invalid URL', () => {
            const projectData = {
                name: 'Test API',
                baseUrl: 'not-a-url'
            };

            const validation = (apiProjectModel as any).validate(
                (apiProjectModel as any).createSchema,
                projectData
            );

            expect(validation.isValid).toBe(false);
            expect(validation.errors.some((error: string) => error.includes('baseUrl'))).toBe(true);
        });

        it('should accept valid URLs', () => {
            const validUrls = [
                'https://api.example.com',
                'http://localhost:3000',
                'https://api.subdomain.example.co.uk/v1',
                'https://192.168.1.1:8080'
            ];

            validUrls.forEach(baseUrl => {
                const projectData = {
                    name: 'Test API',
                    baseUrl
                };

                const validation = (apiProjectModel as any).validate(
                    (apiProjectModel as any).createSchema,
                    projectData
                );

                expect(validation.isValid).toBe(true);
            });
        });

        it('should validate public showcase settings', () => {
            const projectData = {
                name: 'Test API',
                baseUrl: 'https://api.example.com',
                publicShowcase: {
                    enabled: true,
                    title: 'My API Showcase',
                    description: 'A showcase of my API performance',
                    visibleMetrics: ['latency', 'throughput'],
                    customBadges: true
                }
            };

            const validation = (apiProjectModel as any).validate(
                (apiProjectModel as any).createSchema,
                projectData
            );

            expect(validation.isValid).toBe(true);
        });

        it('should reject invalid showcase settings', () => {
            const projectData = {
                name: 'Test API',
                baseUrl: 'https://api.example.com',
                publicShowcase: {
                    enabled: 'yes' as any, // should be boolean
                    title: 'My API Showcase'
                }
            };

            const validation = (apiProjectModel as any).validate(
                (apiProjectModel as any).createSchema,
                projectData
            );

            expect(validation.isValid).toBe(false);
        });
    });

    describe('Data Transformation', () => {
        it('should convert project data to database row format', () => {
            const projectData = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                userId: '456e7890-e89b-12d3-a456-426614174000',
                name: 'Test API',
                description: 'A test API project',
                baseUrl: 'https://api.example.com',
                publicShowcase: {
                    enabled: true,
                    title: 'My API'
                },
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            const row = (apiProjectModel as any).toRow(projectData);

            expect(row).toEqual({
                user_id: '456e7890-e89b-12d3-a456-426614174000',
                name: 'Test API',
                description: 'A test API project',
                base_url: 'https://api.example.com',
                public_showcase: JSON.stringify({
                    enabled: true,
                    title: 'My API'
                })
            });
        });

        it('should convert database row to project object', () => {
            const row = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                user_id: '456e7890-e89b-12d3-a456-426614174000',
                name: 'Test API',
                description: 'A test API project',
                base_url: 'https://api.example.com',
                public_showcase: {
                    enabled: true,
                    title: 'My API'
                },
                created_at: '2023-01-01T00:00:00Z',
                updated_at: '2023-01-01T00:00:00Z',
            };

            const project = (apiProjectModel as any).fromRow(row);

            expect(project).toEqual({
                id: '123e4567-e89b-12d3-a456-426614174000',
                userId: '456e7890-e89b-12d3-a456-426614174000',
                name: 'Test API',
                description: 'A test API project',
                baseUrl: 'https://api.example.com',
                publicShowcase: {
                    enabled: true,
                    title: 'My API'
                },
                createdAt: new Date('2023-01-01T00:00:00Z'),
                updatedAt: new Date('2023-01-01T00:00:00Z'),
            });
        });

        it('should handle null description', () => {
            const row = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                user_id: '456e7890-e89b-12d3-a456-426614174000',
                name: 'Test API',
                description: null,
                base_url: 'https://api.example.com',
                public_showcase: { enabled: false },
                created_at: '2023-01-01T00:00:00Z',
                updated_at: '2023-01-01T00:00:00Z',
            };

            const project = (apiProjectModel as any).fromRow(row);

            expect(project.description).toBeNull();
        });

        it('should handle missing public showcase with default', () => {
            const row = {
                id: '123e4567-e89b-12d3-a456-426614174000',
                user_id: '456e7890-e89b-12d3-a456-426614174000',
                name: 'Test API',
                description: 'A test API project',
                base_url: 'https://api.example.com',
                public_showcase: null,
                created_at: '2023-01-01T00:00:00Z',
                updated_at: '2023-01-01T00:00:00Z',
            };

            const project = (apiProjectModel as any).fromRow(row);

            expect(project.publicShowcase).toEqual({ enabled: false });
        });
    });

    describe('Public Showcase Settings', () => {
        it('should validate showcase configuration', () => {
            const showcaseConfigs = [
                { enabled: false },
                {
                    enabled: true,
                    title: 'My API',
                    description: 'High performance API',
                    visibleMetrics: ['latency', 'throughput', 'errorRate'],
                    customBadges: true
                },
                {
                    enabled: true,
                    title: 'Simple API'
                }
            ];

            showcaseConfigs.forEach(publicShowcase => {
                const projectData = {
                    name: 'Test API',
                    baseUrl: 'https://api.example.com',
                    publicShowcase
                };

                const validation = (apiProjectModel as any).validate(
                    (apiProjectModel as any).createSchema,
                    projectData
                );

                expect(validation.isValid).toBe(true);
            });
        });

        it('should reject invalid showcase title length', () => {
            const projectData = {
                name: 'Test API',
                baseUrl: 'https://api.example.com',
                publicShowcase: {
                    enabled: true,
                    title: 'x'.repeat(256), // Too long
                    description: 'Valid description'
                }
            };

            const validation = (apiProjectModel as any).validate(
                (apiProjectModel as any).createSchema,
                projectData
            );

            expect(validation.isValid).toBe(false);
        });

        it('should reject invalid showcase description length', () => {
            const projectData = {
                name: 'Test API',
                baseUrl: 'https://api.example.com',
                publicShowcase: {
                    enabled: true,
                    title: 'Valid title',
                    description: 'x'.repeat(1001) // Too long
                }
            };

            const validation = (apiProjectModel as any).validate(
                (apiProjectModel as any).createSchema,
                projectData
            );

            expect(validation.isValid).toBe(false);
        });
    });

    describe('URL Validation', () => {
        it('should accept various valid URL formats', () => {
            const validUrls = [
                'https://api.example.com',
                'http://api.example.com',
                'https://api.example.com:8080',
                'https://api.example.com/v1',
                'https://subdomain.api.example.com',
                'https://192.168.1.1:3000',
                'http://localhost:8080'
            ];

            validUrls.forEach(baseUrl => {
                const projectData = {
                    name: 'Test API',
                    baseUrl
                };

                const validation = (apiProjectModel as any).validate(
                    (apiProjectModel as any).createSchema,
                    projectData
                );

                expect(validation.isValid).toBe(true);
            });
        });

        it('should reject invalid URLs', () => {
            const invalidUrls = [
                'not-a-url',
                'api.example.com', // Missing protocol
                '',
                'just-text'
            ];

            invalidUrls.forEach(baseUrl => {
                const projectData = {
                    name: 'Test API',
                    baseUrl
                };

                const validation = (apiProjectModel as any).validate(
                    (apiProjectModel as any).createSchema,
                    projectData
                );

                expect(validation.isValid).toBe(false);
            });
        });
    });

    describe('Update Validation', () => {
        it('should validate partial updates', () => {
            const updateData = {
                name: 'Updated API Name'
            };

            const validation = (apiProjectModel as any).validate(
                (apiProjectModel as any).updateSchema,
                updateData
            );

            expect(validation.isValid).toBe(true);
        });

        it('should validate multiple field updates', () => {
            const updateData = {
                name: 'Updated API Name',
                description: 'Updated description',
                baseUrl: 'https://new-api.example.com',
                publicShowcase: {
                    enabled: true,
                    title: 'New showcase title'
                }
            };

            const validation = (apiProjectModel as any).validate(
                (apiProjectModel as any).updateSchema,
                updateData
            );

            expect(validation.isValid).toBe(true);
        });

        it('should reject invalid update data', () => {
            const updateData = {
                name: '', // Empty name should be rejected
                baseUrl: 'invalid-url'
            };

            const validation = (apiProjectModel as any).validate(
                (apiProjectModel as any).updateSchema,
                updateData
            );

            expect(validation.isValid).toBe(false);
        });
    });
});