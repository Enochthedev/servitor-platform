import { PasswordService } from '@/utils/password';

describe('PasswordService', () => {
    describe('hash', () => {
        it('should hash a password', async () => {
            const password = 'TestPassword123!';
            const hash = await PasswordService.hash(password);

            expect(hash).toBeDefined();
            expect(typeof hash).toBe('string');
            expect(hash).not.toBe(password);
            expect(hash.length).toBeGreaterThan(50); // bcrypt hashes are typically 60 characters
        });

        it('should generate different hashes for same password', async () => {
            const password = 'TestPassword123!';
            const hash1 = await PasswordService.hash(password);
            const hash2 = await PasswordService.hash(password);

            expect(hash1).not.toBe(hash2);
        });
    });

    describe('verify', () => {
        it('should verify correct password', async () => {
            const password = 'TestPassword123!';
            const hash = await PasswordService.hash(password);

            const isValid = await PasswordService.verify(password, hash);
            expect(isValid).toBe(true);
        });

        it('should reject incorrect password', async () => {
            const password = 'TestPassword123!';
            const wrongPassword = 'WrongPassword123!';
            const hash = await PasswordService.hash(password);

            const isValid = await PasswordService.verify(wrongPassword, hash);
            expect(isValid).toBe(false);
        });
    });

    describe('validatePassword', () => {
        it('should validate strong password', () => {
            const password = 'StrongPassword123!';
            const result = PasswordService.validatePassword(password);

            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        it('should reject password that is too short', () => {
            const password = 'Short1!';
            const result = PasswordService.validatePassword(password);

            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password must be at least 8 characters long');
        });

        it('should reject password that is too long', () => {
            const password = 'A'.repeat(129) + '1!';
            const result = PasswordService.validatePassword(password);

            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password must be less than 128 characters long');
        });

        it('should reject password without lowercase letter', () => {
            const password = 'PASSWORD123!';
            const result = PasswordService.validatePassword(password);

            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password must contain at least one lowercase letter');
        });

        it('should reject password without uppercase letter', () => {
            const password = 'password123!';
            const result = PasswordService.validatePassword(password);

            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password must contain at least one uppercase letter');
        });

        it('should reject password without number', () => {
            const password = 'Password!';
            const result = PasswordService.validatePassword(password);

            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password must contain at least one number');
        });

        it('should reject password without special character', () => {
            const password = 'Password123';
            const result = PasswordService.validatePassword(password);

            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Password must contain at least one special character');
        });

        it('should reject common passwords', () => {
            const commonPasswords = ['password', '123456', 'qwerty'];

            commonPasswords.forEach(password => {
                const result = PasswordService.validatePassword(password);
                expect(result.isValid).toBe(false);
                expect(result.errors).toContain('Password is too common and easily guessable');
            });
        });

        it('should return multiple errors for weak password', () => {
            const password = 'weak';
            const result = PasswordService.validatePassword(password);

            expect(result.isValid).toBe(false);
            expect(result.errors.length).toBeGreaterThan(1);
        });
    });

    describe('generateSecurePassword', () => {
        it('should generate password with default length', () => {
            const password = PasswordService.generateSecurePassword();

            expect(password).toBeDefined();
            expect(password.length).toBe(16);
        });

        it('should generate password with custom length', () => {
            const length = 20;
            const password = PasswordService.generateSecurePassword(length);

            expect(password.length).toBe(length);
        });

        it('should generate password that passes validation', () => {
            const password = PasswordService.generateSecurePassword();
            const validation = PasswordService.validatePassword(password);

            expect(validation.isValid).toBe(true);
        });

        it('should generate different passwords each time', () => {
            const password1 = PasswordService.generateSecurePassword();
            const password2 = PasswordService.generateSecurePassword();

            expect(password1).not.toBe(password2);
        });

        it('should contain characters from all required categories', () => {
            const password = PasswordService.generateSecurePassword();

            expect(/[a-z]/.test(password)).toBe(true); // lowercase
            expect(/[A-Z]/.test(password)).toBe(true); // uppercase
            expect(/\d/.test(password)).toBe(true); // number
            expect(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)).toBe(true); // special
        });
    });
});