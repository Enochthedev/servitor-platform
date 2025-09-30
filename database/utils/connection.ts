import { Pool, PoolClient, PoolConfig } from 'pg';
import { logger } from './logger';

interface DatabaseConfig {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
    ssl?: boolean;
    maxConnections?: number;
    idleTimeoutMillis?: number;
    connectionTimeoutMillis?: number;
}

class DatabaseConnection {
    private pool: Pool | null = null;
    private timescalePool: Pool | null = null;
    private config: DatabaseConfig;
    private timescaleConfig: DatabaseConfig;

    constructor(config: DatabaseConfig, timescaleConfig?: DatabaseConfig) {
        this.config = config;
        this.timescaleConfig = timescaleConfig || config;
    }

    /**
     * Initialize the main PostgreSQL connection pool
     */
    async initializeMainPool(): Promise<void> {
        if (this.pool) {
            return;
        }

        const poolConfig: PoolConfig = {
            host: this.config.host,
            port: this.config.port,
            database: this.config.database,
            user: this.config.user,
            password: this.config.password,
            max: this.config.maxConnections || 20,
            idleTimeoutMillis: this.config.idleTimeoutMillis || 30000,
            connectionTimeoutMillis: this.config.connectionTimeoutMillis || 2000,
            ssl: this.config.ssl ? { rejectUnauthorized: false } : false,
        };

        this.pool = new Pool(poolConfig);

        // Handle pool errors
        this.pool.on('error', (err) => {
            logger.error('Unexpected error on idle client', err);
        });

        // Test the connection
        try {
            const client = await this.pool.connect();
            await client.query('SELECT NOW()');
            client.release();
            logger.info('Main database connection pool initialized successfully');
        } catch (error) {
            logger.error('Failed to initialize main database connection pool:', error);
            throw error;
        }
    }

    /**
     * Initialize the TimescaleDB connection pool for metrics
     */
    async initializeTimescalePool(): Promise<void> {
        if (this.timescalePool) {
            return;
        }

        const poolConfig: PoolConfig = {
            host: this.timescaleConfig.host,
            port: this.timescaleConfig.port,
            database: this.timescaleConfig.database,
            user: this.timescaleConfig.user,
            password: this.timescaleConfig.password,
            max: this.timescaleConfig.maxConnections || 15,
            idleTimeoutMillis: this.timescaleConfig.idleTimeoutMillis || 30000,
            connectionTimeoutMillis: this.timescaleConfig.connectionTimeoutMillis || 2000,
            ssl: this.timescaleConfig.ssl ? { rejectUnauthorized: false } : false,
        };

        this.timescalePool = new Pool(poolConfig);

        // Handle pool errors
        this.timescalePool.on('error', (err) => {
            logger.error('Unexpected error on idle TimescaleDB client', err);
        });

        // Test the connection
        try {
            const client = await this.timescalePool.connect();
            await client.query('SELECT NOW()');
            client.release();
            logger.info('TimescaleDB connection pool initialized successfully');
        } catch (error) {
            logger.error('Failed to initialize TimescaleDB connection pool:', error);
            throw error;
        }
    }

    /**
     * Get a client from the main database pool
     */
    async getClient(): Promise<PoolClient> {
        if (!this.pool) {
            throw new Error('Main database pool not initialized. Call initializeMainPool() first.');
        }
        return this.pool.connect();
    }

    /**
     * Get a client from the TimescaleDB pool
     */
    async getTimescaleClient(): Promise<PoolClient> {
        if (!this.timescalePool) {
            throw new Error('TimescaleDB pool not initialized. Call initializeTimescalePool() first.');
        }
        return this.timescalePool.connect();
    }

    /**
     * Execute a query on the main database
     */
    async query(text: string, params?: any[]): Promise<any> {
        const client = await this.getClient();
        try {
            const result = await client.query(text, params);
            return result;
        } finally {
            client.release();
        }
    }

    /**
     * Execute a query on TimescaleDB
     */
    async queryTimescale(text: string, params?: any[]): Promise<any> {
        const client = await this.getTimescaleClient();
        try {
            const result = await client.query(text, params);
            return result;
        } finally {
            client.release();
        }
    }

    /**
     * Execute a transaction on the main database
     */
    async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
        const client = await this.getClient();
        try {
            await client.query('BEGIN');
            const result = await callback(client);
            await client.query('COMMIT');
            return result;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Execute a transaction on TimescaleDB
     */
    async timescaleTransaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
        const client = await this.getTimescaleClient();
        try {
            await client.query('BEGIN');
            const result = await callback(client);
            await client.query('COMMIT');
            return result;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Close all database connections
     */
    async close(): Promise<void> {
        const promises: Promise<void>[] = [];

        if (this.pool) {
            promises.push(this.pool.end());
            this.pool = null;
        }

        if (this.timescalePool) {
            promises.push(this.timescalePool.end());
            this.timescalePool = null;
        }

        await Promise.all(promises);
        logger.info('All database connections closed');
    }

    /**
     * Get pool status information
     */
    getPoolStatus() {
        return {
            main: this.pool ? {
                totalCount: this.pool.totalCount,
                idleCount: this.pool.idleCount,
                waitingCount: this.pool.waitingCount,
            } : null,
            timescale: this.timescalePool ? {
                totalCount: this.timescalePool.totalCount,
                idleCount: this.timescalePool.idleCount,
                waitingCount: this.timescalePool.waitingCount,
            } : null,
        };
    }
}

// Create database configuration from environment variables
function createDatabaseConfig(): { main: DatabaseConfig; timescale: DatabaseConfig } {
    const mainConfig: DatabaseConfig = {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432'),
        database: process.env.DB_NAME || 'servitor_dev',
        user: process.env.DB_USER || 'servitor',
        password: process.env.DB_PASSWORD || 'servitor_dev_password',
        ssl: process.env.DB_SSL === 'true',
        maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS || '20'),
        idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT || '30000'),
        connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT || '2000'),
    };

    const timescaleConfig: DatabaseConfig = {
        host: process.env.TIMESCALE_HOST || 'localhost',
        port: parseInt(process.env.TIMESCALE_PORT || '5433'),
        database: process.env.TIMESCALE_DB || 'servitor_metrics_dev',
        user: process.env.TIMESCALE_USER || 'servitor',
        password: process.env.TIMESCALE_PASSWORD || 'servitor_dev_password',
        ssl: process.env.TIMESCALE_SSL === 'true',
        maxConnections: parseInt(process.env.TIMESCALE_MAX_CONNECTIONS || '15'),
        idleTimeoutMillis: parseInt(process.env.TIMESCALE_IDLE_TIMEOUT || '30000'),
        connectionTimeoutMillis: parseInt(process.env.TIMESCALE_CONNECTION_TIMEOUT || '2000'),
    };

    return { main: mainConfig, timescale: timescaleConfig };
}

// Create singleton instance
const { main, timescale } = createDatabaseConfig();
export const db = new DatabaseConnection(main, timescale);

// Initialize connections on module load
export async function initializeDatabases(): Promise<void> {
    await db.initializeMainPool();

    // Try to initialize TimescaleDB, but don't fail if it's not available
    try {
        await db.initializeTimescalePool();
    } catch (error) {
        logger.warn('TimescaleDB connection failed, continuing without metrics database:', error);
        // In development, we can continue without TimescaleDB
        if (process.env.NODE_ENV !== 'production') {
            logger.info('Continuing in development mode without TimescaleDB');
        } else {
            throw error; // In production, TimescaleDB is required
        }
    }
}

// Graceful shutdown
process.on('SIGINT', async () => {
    logger.info('Received SIGINT, closing database connections...');
    await db.close();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    logger.info('Received SIGTERM, closing database connections...');
    await db.close();
    process.exit(0);
});

export default db;