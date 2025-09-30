module.exports = {
    extends: ['../../.eslintrc.js'],
    env: {
        node: true,
        es2022: true,
        jest: true,
    },
    rules: {
        'no-console': 'off', // Allow console in backend services
        '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
};