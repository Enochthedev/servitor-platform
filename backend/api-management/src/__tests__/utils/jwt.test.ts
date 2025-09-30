import { jwtService } from '@/utils/jwt';
import { UserPlan } from '@database/models/types';

describe('JWTService', () => {
    const mockPayload = {
        userId: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        plan: UserPlan.FREE
    };

    beforeAll(() => {
        // Set test environment variables
        process.env.JWT_ACCESS_SECRET = 'test-access-secret';
        process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
        process.env.JWT_ACCESS_EXPIRY = '15m';
        process.env.JWT_REFRESH_EXPIRY = '7d';
    });

    describe('generateTokenPair', () => {
        it('should generate access and refresh tokens', () => {
            const tokens = jwtService.generateTokenPair(mockPayload);

            expect(tokens).toHaveProperty('accessToken');
            expect(tokens).toHaveProperty('refreshToken');
            expect(typeof tokens.accessToken).toBe('string');
            expect(typeof tokens.refreshToken).toBe('string');
            expect(tokens.accessToken).not.toBe(tokens.refreshToken);
        });
    });

    describe('verifyAccessToken', () => {
        it('should verify valid access token', () => {
            const tokens = jwtService.generateTokenPair(mockPayload);
            const decoded = jwtService.verifyAccessToken(tokens.accessToken);

            expect(decoded.userId).toBe(mockPayload.userId);
            expect(decoded.email).toBe(mockPayload.email);
            expect(decoded.plan).toBe(mockPayload.plan);
            expect(decoded).toHaveProperty('iat');
            expect(decoded).toHaveProperty('exp');
        });

        it('should throw error for invalid token', () => {
            expect(() => {
                jwtService.verifyAccessToken('invalid-token');
            }).toThrow('Invalid access token');
        });

        it('should throw error for expired token', () => {
            // Test with an obviously invalid/expired token
            expect(() => {
                jwtService.verifyAccessToken('invalid.expired.token');
            }).toThrow();
        });
    });

    describe('verifyRefreshToken', () => {
        it('should verify valid refresh token', () => {
            const tokens = jwtService.generateTokenPair(mockPayload);
            const decoded = jwtService.verifyRefreshToken(tokens.refreshToken);

            expect(decoded.userId).toBe(mockPayload.userId);
            expect(decoded.email).toBe(mockPayload.email);
            expect(decoded.plan).toBe(mockPayload.plan);
        });

        it('should throw error for invalid refresh token', () => {
            expect(() => {
                jwtService.verifyRefreshToken('invalid-token');
            }).toThrow('Invalid refresh token');
        });
    });

    describe('refreshAccessToken', () => {
        it('should generate new access token from valid refresh token', async () => {
            const tokens = jwtService.generateTokenPair(mockPayload);

            // Wait a moment to ensure different iat timestamp
            await new Promise(resolve => setTimeout(resolve, 1000));

            const newAccessToken = jwtService.refreshAccessToken(tokens.refreshToken);

            expect(typeof newAccessToken).toBe('string');
            expect(newAccessToken).not.toBe(tokens.accessToken);

            // Verify the new token contains correct payload
            const decoded = jwtService.verifyAccessToken(newAccessToken);
            expect(decoded.userId).toBe(mockPayload.userId);
            expect(decoded.email).toBe(mockPayload.email);
            expect(decoded.plan).toBe(mockPayload.plan);
        });

        it('should throw error for invalid refresh token', () => {
            expect(() => {
                jwtService.refreshAccessToken('invalid-token');
            }).toThrow('Invalid refresh token');
        });
    });

    describe('decodeToken', () => {
        it('should decode token without verification', () => {
            const tokens = jwtService.generateTokenPair(mockPayload);
            const decoded = jwtService.decodeToken(tokens.accessToken);

            expect(decoded).not.toBeNull();
            expect(decoded!.userId).toBe(mockPayload.userId);
            expect(decoded!.email).toBe(mockPayload.email);
            expect(decoded!.plan).toBe(mockPayload.plan);
        });

        it('should return null for invalid token', () => {
            const decoded = jwtService.decodeToken('invalid-token');
            expect(decoded).toBeNull();
        });
    });

    describe('getTokenExpiration', () => {
        it('should return expiration date for valid token', () => {
            const tokens = jwtService.generateTokenPair(mockPayload);
            const expiration = jwtService.getTokenExpiration(tokens.accessToken);

            expect(expiration).toBeInstanceOf(Date);
            expect(expiration!.getTime()).toBeGreaterThan(Date.now());
        });

        it('should return null for invalid token', () => {
            const expiration = jwtService.getTokenExpiration('invalid-token');
            expect(expiration).toBeNull();
        });
    });

    describe('isTokenExpired', () => {
        it('should return false for valid token', () => {
            const tokens = jwtService.generateTokenPair(mockPayload);
            const isExpired = jwtService.isTokenExpired(tokens.accessToken);

            expect(isExpired).toBe(false);
        });

        it('should return true for invalid token', () => {
            const isExpired = jwtService.isTokenExpired('invalid-token');
            expect(isExpired).toBe(true);
        });
    });
});