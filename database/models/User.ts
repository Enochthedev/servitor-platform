import bcrypt from 'bcrypt';
import { BaseModelClass } from './BaseModel';
import {
    UUID,
    UserSettings,
    BaseModel
} from './types';

// Re-export UserPlan for external use
export { UserPlan } from './types';
import { UserPlan } from './types';
import {
    CreateUserSchema,
    CreateUserInternalSchema,
    UpdateUserSchema,
    UserSchema
} from './schemas';

export interface User extends BaseModel {
    email: string;
    name: string;
    passwordHash: string;
    plan: UserPlan;
    settings: UserSettings;
}

export interface CreateUserData {
    email: string;
    name: string;
    password: string;
    plan?: UserPlan;
    settings?: UserSettings;
}

export interface UpdateUserData {
    name?: string;
    plan?: UserPlan;
    settings?: UserSettings;
}

class UserModel extends BaseModelClass<User> {
    protected tableName = 'users';
    protected createSchema = CreateUserSchema;
    protected updateSchema = UpdateUserSchema;
    protected schema = UserSchema;

    protected fromRow(row: any): User {
        return {
            id: row.id,
            email: row.email,
            name: row.name,
            passwordHash: row.password_hash,
            plan: row.plan as UserPlan,
            settings: row.settings || {
                notifications: { email: true, webhook: false, sms: false },
                privacy: { publicProfile: false, shareMetrics: true },
                defaultAlertThresholds: { latency: 500, errorRate: 5.0, availability: 99.0 }
            },
            createdAt: new Date(row.created_at),
            updatedAt: new Date(row.updated_at),
        };
    }

    protected toRow(data: Partial<User>): Record<string, any> {
        const row: Record<string, any> = {};

        if (data.email !== undefined) row.email = data.email;
        if (data.name !== undefined) row.name = data.name;
        if (data.passwordHash !== undefined) row.password_hash = data.passwordHash;
        if (data.plan !== undefined) row.plan = data.plan;
        if (data.settings !== undefined) row.settings = JSON.stringify(data.settings);

        return row;
    }

    /**
     * Create a new user with hashed password
     */
    async createUser(data: CreateUserData): Promise<User> {
        const hashedPassword = await bcrypt.hash(data.password, 10);

        // Remove password from the original data and add passwordHash
        const { password, ...dataWithoutPassword } = data;

        const userData = {
            ...dataWithoutPassword,
            passwordHash: hashedPassword,
            settings: data.settings || {
                notifications: { email: true, webhook: false, sms: false },
                privacy: { publicProfile: data.plan !== UserPlan.FREE, shareMetrics: true },
                defaultAlertThresholds: { latency: 500, errorRate: 5.0, availability: 99.0 }
            }
        };

        // Validate the internal user data with passwordHash
        const validatedData = CreateUserInternalSchema.parse(userData);

        // Call the base create method directly without schema validation
        // since we've already validated with the internal schema
        const query = `
            INSERT INTO ${this.tableName} (email, name, password_hash, plan, settings)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `;

        const values = [
            validatedData.email,
            validatedData.name,
            validatedData.passwordHash,
            validatedData.plan,
            JSON.stringify(validatedData.settings)
        ];

        const result = await this.query(query, values);
        return this.fromRow(result.rows[0]);
    }

    /**
     * Find user by email
     */
    async findByEmail(email: string): Promise<User | null> {
        const query = `SELECT * FROM ${this.tableName} WHERE email = $1`;

        try {
            const result = await this.query(query, [email]);

            if (result.rows.length === 0) {
                return null;
            }

            return this.fromRow(result.rows[0]);
        } catch (error) {
            throw error;
        }
    }

    /**
     * Verify user password
     */
    async verifyPassword(user: User, password: string): Promise<boolean> {
        return bcrypt.compare(password, user.passwordHash);
    }

    /**
     * Update user password
     */
    async updatePassword(id: UUID, newPassword: string): Promise<User | null> {
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        return this.update(id, { passwordHash: hashedPassword } as any);
    }

    /**
     * Get users by plan
     */
    async findByPlan(plan: UserPlan): Promise<User[]> {
        const result = await this.find({ filters: { plan } });
        return result.data;
    }

    /**
     * Update user settings
     */
    async updateSettings(id: UUID, settings: Partial<UserSettings>): Promise<User | null> {
        const user = await this.findById(id);
        if (!user) {
            return null;
        }

        const updatedSettings = {
            ...user.settings,
            ...settings,
        };

        return this.update(id, { settings: updatedSettings });
    }

    /**
     * Check if email is already taken
     */
    async isEmailTaken(email: string, excludeUserId?: UUID): Promise<boolean> {
        let query = `SELECT 1 FROM ${this.tableName} WHERE email = $1`;
        const params = [email];

        if (excludeUserId) {
            query += ` AND id != $2`;
            params.push(excludeUserId);
        }

        const result = await this.query(query, params);
        return result.rows.length > 0;
    }

    /**
     * Get user statistics
     */
    async getStats(): Promise<{
        total: number;
        byPlan: Record<UserPlan, number>;
        recentSignups: number;
    }> {
        const queries = [
            // Total users
            `SELECT COUNT(*) as total FROM ${this.tableName}`,

            // Users by plan
            `SELECT plan, COUNT(*) as count FROM ${this.tableName} GROUP BY plan`,

            // Recent signups (last 30 days)
            `SELECT COUNT(*) as recent FROM ${this.tableName} 
       WHERE created_at >= NOW() - INTERVAL '30 days'`
        ];

        const [totalResult, planResult, recentResult] = await Promise.all(
            queries.map(query => this.query(query))
        );

        const byPlan = planResult.rows.reduce((acc: Record<UserPlan, number>, row: any) => {
            acc[row.plan as UserPlan] = parseInt(row.count);
            return acc;
        }, {} as Record<UserPlan, number>);

        // Ensure all plans are represented
        Object.values(UserPlan).forEach(plan => {
            if (!(plan in byPlan)) {
                byPlan[plan] = 0;
            }
        });

        return {
            total: parseInt(totalResult.rows[0].total),
            byPlan,
            recentSignups: parseInt(recentResult.rows[0].recent),
        };
    }

    /**
     * Soft delete user (mark as inactive instead of deleting)
     */
    async softDelete(id: UUID): Promise<boolean> {
        const result = await this.query(
            `UPDATE ${this.tableName} 
       SET email = CONCAT('deleted_', id, '_', email),
           name = 'Deleted User',
           updated_at = NOW()
       WHERE id = $1`,
            [id]
        );

        return result.rowCount > 0;
    }
}

export const userModel = new UserModel();