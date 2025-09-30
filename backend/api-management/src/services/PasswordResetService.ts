import crypto from 'crypto';
import { userModel } from '@database/models/User';
import { db } from '@database/utils/connection';

export interface PasswordResetToken {
    id: string;
    userId: string;
    token: string;
    expiresAt: Date;
    used: boolean;
    createdAt: Date;
}

export class PasswordResetService {
    private static readonly TOKEN_EXPIRY_HOURS = 1; // 1 hour expiry
    private static readonly TOKEN_LENGTH = 32;

    /**
     * Generate a password reset token for a user
     */
    static async generateResetToken(email: string): Promise<{ token: string; user: any } | null> {
        const user = await userModel.findByEmail(email.toLowerCase().trim());
        if (!user) {
            return null; // Don't reveal if email exists
        }

        // Generate secure random token
        const token = crypto.randomBytes(this.TOKEN_LENGTH).toString('hex');
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + this.TOKEN_EXPIRY_HOURS);

        // Store token in database
        const query = `
            INSERT INTO password_reset_tokens (user_id, token, expires_at)
            VALUES ($1, $2, $3)
            ON CONFLICT (user_id) 
            DO UPDATE SET 
                token = EXCLUDED.token,
                expires_at = EXCLUDED.expires_at,
                used = false,
                created_at = NOW()
            RETURNING id
        `;

        try {
            await db.query(query, [user.id, token, expiresAt]);
            return { token, user };
        } catch (error) {
            console.error('Error storing password reset token:', error);
            throw new Error('Failed to generate password reset token');
        }
    }

    /**
     * Verify and consume a password reset token
     */
    static async verifyResetToken(token: string): Promise<{ userId: string; isValid: boolean }> {
        const query = `
            SELECT user_id, expires_at, used
            FROM password_reset_tokens
            WHERE token = $1
        `;

        try {
            const result = await db.query(query, [token]);

            if (result.rows.length === 0) {
                return { userId: '', isValid: false };
            }

            const tokenData = result.rows[0];
            const now = new Date();
            const expiresAt = new Date(tokenData.expires_at);

            // Check if token is expired or already used
            if (now > expiresAt || tokenData.used) {
                return { userId: tokenData.user_id, isValid: false };
            }

            return { userId: tokenData.user_id, isValid: true };
        } catch (error) {
            console.error('Error verifying password reset token:', error);
            return { userId: '', isValid: false };
        }
    }

    /**
     * Mark a password reset token as used
     */
    static async markTokenAsUsed(token: string): Promise<void> {
        const query = `
            UPDATE password_reset_tokens
            SET used = true, updated_at = NOW()
            WHERE token = $1
        `;

        try {
            await db.query(query, [token]);
        } catch (error) {
            console.error('Error marking token as used:', error);
            throw new Error('Failed to mark token as used');
        }
    }

    /**
     * Clean up expired tokens (should be run periodically)
     */
    static async cleanupExpiredTokens(): Promise<number> {
        const query = `
            DELETE FROM password_reset_tokens
            WHERE expires_at < NOW() OR used = true
        `;

        try {
            const result = await db.query(query);
            return result.rowCount || 0;
        } catch (error) {
            console.error('Error cleaning up expired tokens:', error);
            return 0;
        }
    }

    /**
     * Reset password using token
     */
    static async resetPassword(token: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
        // Verify token
        const { userId, isValid } = await this.verifyResetToken(token);

        if (!isValid) {
            return { success: false, error: 'Invalid or expired reset token' };
        }

        try {
            // Update password
            await userModel.updatePassword(userId, newPassword);

            // Mark token as used
            await this.markTokenAsUsed(token);

            return { success: true };
        } catch (error) {
            console.error('Error resetting password:', error);
            return { success: false, error: 'Failed to reset password' };
        }
    }

    /**
     * Get reset token info (for debugging/admin purposes)
     */
    static async getTokenInfo(token: string): Promise<PasswordResetToken | null> {
        const query = `
            SELECT id, user_id, token, expires_at, used, created_at
            FROM password_reset_tokens
            WHERE token = $1
        `;

        try {
            const result = await db.query(query, [token]);

            if (result.rows.length === 0) {
                return null;
            }

            const row = result.rows[0];
            return {
                id: row.id,
                userId: row.user_id,
                token: row.token,
                expiresAt: new Date(row.expires_at),
                used: row.used,
                createdAt: new Date(row.created_at)
            };
        } catch (error) {
            console.error('Error getting token info:', error);
            return null;
        }
    }
}