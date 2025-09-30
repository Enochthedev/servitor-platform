import fs from 'fs/promises';
import path from 'path';
import { db } from './connection';
import { logger } from './logger';

interface Migration {
    version: string;
    filename: string;
    sql: string;
}

class Migrator {
    private migrationsDir: string;

    constructor(migrationsDir: string = path.join(__dirname, '../migrations')) {
        this.migrationsDir = migrationsDir;
    }

    /**
     * Get all migration files from the migrations directory
     */
    private async getMigrationFiles(): Promise<Migration[]> {
        try {
            const files = await fs.readdir(this.migrationsDir);
            const migrationFiles = files
                .filter(file => file.endsWith('.sql'))
                .sort(); // Ensure migrations run in order

            const migrations: Migration[] = [];

            for (const filename of migrationFiles) {
                const filePath = path.join(this.migrationsDir, filename);
                const sql = await fs.readFile(filePath, 'utf-8');
                const version = filename.replace('.sql', '');

                migrations.push({
                    version,
                    filename,
                    sql,
                });
            }

            return migrations;
        } catch (error) {
            logger.error('Failed to read migration files:', error);
            throw error;
        }
    }

    /**
     * Get applied migrations from the database
     */
    private async getAppliedMigrations(): Promise<string[]> {
        try {
            const result = await db.query(
                'SELECT version FROM schema_migrations ORDER BY applied_at'
            );
            return result.rows.map((row: any) => row.version);
        } catch (error) {
            // If the table doesn't exist, no migrations have been applied
            if (error.code === '42P01') {
                return [];
            }
            throw error;
        }
    }

    /**
     * Run pending migrations
     */
    async runMigrations(): Promise<void> {
        logger.info('Starting database migrations...');

        try {
            const allMigrations = await this.getMigrationFiles();
            const appliedMigrations = await this.getAppliedMigrations();

            const pendingMigrations = allMigrations.filter(
                migration => !appliedMigrations.includes(migration.version)
            );

            if (pendingMigrations.length === 0) {
                logger.info('No pending migrations found');
                return;
            }

            logger.info(`Found ${pendingMigrations.length} pending migrations`);

            for (const migration of pendingMigrations) {
                await this.runMigration(migration);
            }

            logger.info('All migrations completed successfully');
        } catch (error) {
            logger.error('Migration failed:', error);
            throw error;
        }
    }

    /**
     * Run a single migration
     */
    private async runMigration(migration: Migration): Promise<void> {
        logger.info(`Running migration: ${migration.filename}`);

        await db.transaction(async (client) => {
            try {
                // Execute the migration SQL
                await client.query(migration.sql);

                // Record the migration as applied (if not already recorded in the SQL)
                const checkResult = await client.query(
                    'SELECT 1 FROM schema_migrations WHERE version = $1',
                    [migration.version]
                );

                if (checkResult.rows.length === 0) {
                    await client.query(
                        'INSERT INTO schema_migrations (version) VALUES ($1)',
                        [migration.version]
                    );
                }

                logger.info(`Migration ${migration.filename} completed successfully`);
            } catch (error) {
                logger.error(`Migration ${migration.filename} failed:`, error);
                throw error;
            }
        });
    }

    /**
     * Create a new migration file
     */
    async createMigration(name: string): Promise<string> {
        const timestamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0];
        const version = `${timestamp}_${name}`;
        const filename = `${version}.sql`;
        const filePath = path.join(this.migrationsDir, filename);

        const template = `-- Migration: ${version}
-- Description: ${name.replace(/_/g, ' ')}
-- Created: ${new Date().toISOString().split('T')[0]}

-- Add your migration SQL here

-- Record migration
INSERT INTO schema_migrations (version) VALUES ('${version}') ON CONFLICT DO NOTHING;`;

        await fs.writeFile(filePath, template);
        logger.info(`Created migration file: ${filename}`);

        return filePath;
    }

    /**
     * Rollback the last migration (basic implementation)
     */
    async rollbackLastMigration(): Promise<void> {
        logger.warn('Rolling back last migration...');

        try {
            const appliedMigrations = await this.getAppliedMigrations();

            if (appliedMigrations.length === 0) {
                logger.info('No migrations to rollback');
                return;
            }

            const lastMigration = appliedMigrations[appliedMigrations.length - 1];

            await db.transaction(async (client) => {
                // Remove the migration record
                await client.query(
                    'DELETE FROM schema_migrations WHERE version = $1',
                    [lastMigration]
                );

                logger.warn(`Rolled back migration: ${lastMigration}`);
                logger.warn('Note: This only removes the migration record. Manual cleanup of schema changes may be required.');
            });
        } catch (error) {
            logger.error('Rollback failed:', error);
            throw error;
        }
    }

    /**
     * Get migration status
     */
    async getStatus(): Promise<{ applied: string[]; pending: string[] }> {
        const allMigrations = await this.getMigrationFiles();
        const appliedMigrations = await this.getAppliedMigrations();

        const applied = appliedMigrations;
        const pending = allMigrations
            .filter(migration => !appliedMigrations.includes(migration.version))
            .map(migration => migration.version);

        return { applied, pending };
    }
}

export const migrator = new Migrator();

// CLI interface for running migrations
if (require.main === module) {
    const command = process.argv[2];

    async function runCLI() {
        try {
            await db.initializeMainPool();

            switch (command) {
                case 'migrate':
                    await migrator.runMigrations();
                    break;
                case 'create':
                    const name = process.argv[3];
                    if (!name) {
                        console.error('Usage: npm run migrate create <migration_name>');
                        process.exit(1);
                    }
                    await migrator.createMigration(name);
                    break;
                case 'rollback':
                    await migrator.rollbackLastMigration();
                    break;
                case 'status':
                    const status = await migrator.getStatus();
                    console.log('Applied migrations:', status.applied);
                    console.log('Pending migrations:', status.pending);
                    break;
                default:
                    console.log('Available commands:');
                    console.log('  migrate  - Run pending migrations');
                    console.log('  create   - Create a new migration');
                    console.log('  rollback - Rollback the last migration');
                    console.log('  status   - Show migration status');
            }
        } catch (error) {
            logger.error('CLI command failed:', error);
            process.exit(1);
        } finally {
            await db.close();
        }
    }

    runCLI();
}