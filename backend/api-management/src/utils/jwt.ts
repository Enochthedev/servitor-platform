import jwt from 'jsonwebtoken';
import { UUID } from '@database/models/types';

export interface JWTPayload {
    userId: UUID;
    email: string;
    plan: string;
    iat?: number;
    exp?: number;
}

export interface TokenPair {
    accessToken: string;
    refreshToken: string;
}

class JWTService {
    private readonly accessTokenSecret: string;
    private readonly refreshTokenSecret: string;
    private readonly accessTokenExpiry: string;
    private readonly refreshTokenExpiry: string;

    constructor() {
        this.accessTokenSecret = process.env.JWT_ACCESS_SECRET || 'your-access-token-secret';
        this.refreshTokenSecret = process.env.JWT_REFRESH_SECRET || 'your-refresh-token-secret';
        this.accessTokenExpiry = process.env.JWT_ACCESS_EXPIRY || '15m';
        this.refreshTokenExpiry = process.env.JWT_REFRESH_EXPIRY || '7d';

        if (process.env.NODE_ENV === 'production') {
            if (this.accessTokenSecret === 'your-access-token-secret' ||
                this.refreshTokenSecret === 'your-refresh-token-secret') {
                throw new Error('JWT secrets must be set in production environment');
            }
        }
    }

    /**
     * Generate access and refresh token pair
     */
    generateTokenPair(payload: Omit<JWTPayload, 'iat' | 'exp'>): TokenPair {
        const accessToken = jwt.sign(payload as object, this.accessTokenSecret, {
            expiresIn: this.accessTokenExpiry,
        });

        const refreshToken = jwt.sign(payload as object, this.refreshTokenSecret, {
            expiresIn: this.refreshTokenExpiry,
        });

        return { accessToken, refreshToken };
    }

    /**
     * Verify access token
     */
    verifyAccessToken(token: string): JWTPayload {
        try {
            return jwt.verify(token, this.accessTokenSecret) as JWTPayload;
        } catch (error) {
            if (error instanceof jwt.TokenExpiredError) {
                throw new Error('Access token expired');
            } else if (error instanceof jwt.JsonWebTokenError) {
                throw new Error('Invalid access token');
            }
            throw error;
        }
    }

    /**
     * Verify refresh token
     */
    verifyRefreshToken(token: string): JWTPayload {
        try {
            return jwt.verify(token, this.refreshTokenSecret) as JWTPayload;
        } catch (error) {
            if (error instanceof jwt.TokenExpiredError) {
                throw new Error('Refresh token expired');
            } else if (error instanceof jwt.JsonWebTokenError) {
                throw new Error('Invalid refresh token');
            }
            throw error;
        }
    }

    /**
     * Refresh access token using refresh token
     */
    refreshAccessToken(refreshToken: string): string {
        const payload = this.verifyRefreshToken(refreshToken);

        // Remove JWT specific fields before generating new token
        const { iat, exp, ...tokenPayload } = payload;

        return jwt.sign(tokenPayload as object, this.accessTokenSecret, {
            expiresIn: this.accessTokenExpiry,
        });
    }

    /**
     * Decode token without verification (for debugging)
     */
    decodeToken(token: string): JWTPayload | null {
        try {
            return jwt.decode(token) as JWTPayload;
        } catch {
            return null;
        }
    }

    /**
     * Get token expiration time
     */
    getTokenExpiration(token: string): Date | null {
        const decoded = this.decodeToken(token);
        if (!decoded || !decoded.exp) {
            return null;
        }
        return new Date(decoded.exp * 1000);
    }

    /**
     * Check if token is expired
     */
    isTokenExpired(token: string): boolean {
        const expiration = this.getTokenExpiration(token);
        if (!expiration) {
            return true;
        }
        return expiration < new Date();
    }
}

export const jwtService = new JWTService();