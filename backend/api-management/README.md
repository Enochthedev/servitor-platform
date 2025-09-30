# Servitor API Management Service

The Servitor API Management Service provides comprehensive authentication, authorization, and user management capabilities for the Servitor platform.

## 🚀 Features

- **JWT-based Authentication**: Secure token-based authentication with access and refresh tokens
- **User Management**: Complete CRUD operations for user accounts
- **Password Security**: Secure password hashing, validation, and reset functionality
- **Plan-based Authorization**: Role-based access control with FREE, PRO, and ENTERPRISE plans
- **Rate Limiting**: Protection against brute force attacks
- **Email Integration**: Password reset and welcome email functionality
- **Comprehensive API Documentation**: Interactive Swagger/OpenAPI documentation

## 📚 API Documentation

### Interactive Documentation
Visit the interactive API documentation at:
- **Development**: http://localhost:4010/api-docs
- **Production**: https://api.servitor.dev/api-docs

### OpenAPI Specification
Download the OpenAPI specification:
- **JSON Format**: http://localhost:4010/api-docs.json

## 🔧 Quick Start

### Prerequisites
- Node.js 18+ 
- PostgreSQL 14+
- Redis (optional, for advanced rate limiting)

### Installation

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Set up environment variables**:
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Run database migrations**:
   ```bash
   npm run migrate
   ```

4. **Start the development server**:
   ```bash
   npm run dev
   ```

The service will be available at http://localhost:4010

### Environment Variables

```bash
# Server Configuration
PORT=4010
NODE_ENV=development

# JWT Configuration
JWT_ACCESS_SECRET=your-super-secure-access-secret-key
JWT_REFRESH_SECRET=your-super-secure-refresh-secret-key
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=servitor_dev
DB_USER=servitor
DB_PASSWORD=your-db-password

# Email Configuration (optional)
FROM_EMAIL=noreply@servitor.dev
FRONTEND_URL=http://localhost:3000
```

## 🔐 Authentication

### JWT Tokens
The API uses JWT tokens for authentication:
- **Access Token**: Short-lived (15 minutes) for API requests
- **Refresh Token**: Long-lived (7 days) for obtaining new access tokens

### Authorization Header
Include the access token in the Authorization header:
```
Authorization: Bearer <your-access-token>
```

### Token Refresh
When an access token expires, use the refresh token to obtain a new one:
```bash
curl -X POST http://localhost:4010/api/v1/auth/refresh-token \
  -H "Content-Type: application/json" \
  -d '{"refreshToken": "your-refresh-token"}'
```

## 📋 API Endpoints

### Authentication Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/v1/auth/register` | Register new user | No |
| POST | `/api/v1/auth/login` | User login | No |
| POST | `/api/v1/auth/refresh-token` | Refresh access token | No |
| POST | `/api/v1/auth/validate-token` | Validate JWT token | No |
| GET | `/api/v1/auth/profile` | Get user profile | Yes |
| PUT | `/api/v1/auth/profile` | Update user profile | Yes |
| POST | `/api/v1/auth/change-password` | Change password | Yes |
| POST | `/api/v1/auth/request-password-reset` | Request password reset | No |
| POST | `/api/v1/auth/reset-password` | Reset password with token | No |
| POST | `/api/v1/auth/logout` | User logout | Yes |

### User Management Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/v1/users/check-email` | Check email availability | No |
| GET | `/api/v1/users/{userId}` | Get user by ID | Yes (own profile) |
| PUT | `/api/v1/users/{userId}/settings` | Update user settings | Yes (own profile) |
| DELETE | `/api/v1/users/{userId}` | Delete user account | Yes (own profile) |

### Health Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/health` | Service health check | No |
| GET | `/api/v1/status` | API service status | No |

## 🔒 Security Features

### Password Security
- **Bcrypt Hashing**: Passwords are hashed using bcrypt with 12 salt rounds
- **Strength Validation**: Enforces strong password requirements:
  - Minimum 8 characters
  - At least one uppercase letter
  - At least one lowercase letter
  - At least one number
  - At least one special character
  - Not a common password

### Rate Limiting
- **Authentication endpoints**: 5 requests per 15 minutes
- **General endpoints**: 100 requests per 15 minutes
- **Sensitive operations**: 10 requests per 15 minutes

### Input Validation
- Comprehensive validation for all inputs
- Email format validation
- UUID format validation for IDs
- Sanitization of user inputs

### Error Handling
- Secure error messages that don't leak sensitive information
- Consistent error response format
- Proper HTTP status codes

## 📧 Email Features

### Password Reset
- Secure token-based password reset flow
- Professional HTML email templates
- Token expiration (1 hour)
- Email enumeration protection

### Welcome Emails
- Automated welcome emails for new users
- Professional branding and styling
- Getting started information

## 🧪 Testing

### Run Tests
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

### Test Coverage
The service includes comprehensive test coverage:
- **Unit Tests**: All services, utilities, and middleware
- **Integration Tests**: API endpoints and controllers
- **Mock Implementations**: Database and external dependencies

Current test coverage: **134 passing tests**

## 🏗️ Architecture

### Project Structure
```
src/
├── config/           # Configuration files
│   └── swagger.ts    # Swagger/OpenAPI configuration
├── controllers/      # HTTP request handlers
│   ├── AuthController.ts
│   └── UserController.ts
├── middleware/       # Express middleware
│   └── auth.ts       # Authentication middleware
├── routes/           # API route definitions
│   ├── auth.ts       # Authentication routes
│   └── users.ts      # User management routes
├── services/         # Business logic
│   ├── AuthService.ts
│   ├── EmailService.ts
│   └── PasswordResetService.ts
├── utils/            # Utility functions
│   ├── jwt.ts        # JWT token utilities
│   └── password.ts   # Password utilities
├── __tests__/        # Test files
└── index.ts          # Application entry point
```

### Database Schema
- **users**: User account information
- **password_reset_tokens**: Password reset tokens with expiration

## 🚀 Deployment

### Docker Support
```dockerfile
# Build the application
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

# Production image
FROM node:18-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY . .
EXPOSE 4010
CMD ["npm", "start"]
```

### Environment-specific Configuration
- Development: Full logging, detailed errors
- Production: Minimal logging, secure error messages
- Test: Mock implementations, isolated database

## 📊 Monitoring

### Health Checks
- `/health`: Basic service health
- `/api/v1/status`: Detailed service status

### Logging
- Structured logging with Winston
- Request/response logging
- Error tracking
- Performance metrics

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

For support and questions:
- **Documentation**: Visit the interactive API docs at `/api-docs`
- **Issues**: Create an issue on GitHub
- **Email**: support@servitor.dev

---

**Servitor API Management Service** - Secure, scalable, and well-documented authentication and user management for modern applications.