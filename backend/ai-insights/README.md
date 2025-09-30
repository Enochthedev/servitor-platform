# AI Insights Service

The AI Insights Service provides AI-powered analysis and recommendations for API performance and security data. It integrates with OpenAI's GPT models to generate human-readable insights, optimization recommendations, and security analysis.

## Features

- **Performance Analysis**: AI-powered analysis of API performance metrics with bottleneck identification and optimization recommendations
- **Security Analysis**: Intelligent security finding analysis with threat prioritization and remediation guidance
- **Prompt Templates**: Structured prompt templates for consistent AI analysis
- **Response Validation**: Comprehensive validation and parsing of AI responses
- **Error Handling**: Robust error handling with retry mechanisms and fallback strategies
- **Rate Limiting**: Built-in rate limiting to prevent API abuse
- **Authentication**: JWT-based authentication with plan-based access control

## Architecture

### Core Components

- **OpenAIService**: Handles communication with OpenAI API, including retry logic and error handling
- **AIResponseParser**: Validates and parses AI responses using Joi schemas
- **PromptTemplates**: Manages structured prompt templates for different analysis types
- **AIAnalysisController**: REST API endpoints for triggering AI analysis
- **Middleware**: Authentication, rate limiting, and error handling middleware

### API Endpoints

- `GET /api/v1/analysis/test-connection` - Test AI service connectivity
- `POST /api/v1/analysis/performance` - Analyze performance data (requires authentication)
- `POST /api/v1/analysis/security` - Analyze security findings (requires pro plan)
- `GET /api/v1/analysis/history/:projectId` - Get analysis history

## Configuration

### Environment Variables

```bash
# Server Configuration
PORT=3004
NODE_ENV=development

# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4
OPENAI_MAX_TOKENS=2000
OPENAI_TEMPERATURE=0.3

# Database Configuration
DATABASE_URL=postgresql://username:password@localhost:5432/servitor_db

# Redis Configuration
REDIS_URL=redis://localhost:6379

# Authentication
JWT_SECRET=your_jwt_secret_here

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

## Usage

### Performance Analysis

```typescript
const analysisRequest = {
  projectId: 'uuid',
  timeRange: {
    start: '2024-01-01T00:00:00Z',
    end: '2024-01-02T00:00:00Z'
  },
  metricsData: {
    summary: {
      totalRequests: 1000,
      avgLatency: 150,
      p95Latency: 300,
      p99Latency: 500,
      avgThroughput: 100,
      peakThroughput: 200,
      errorRate: 2.5,
      uptime: 99.9
    },
    endpointMetrics: [...],
    anomalies: [...]
  }
};

const response = await fetch('/api/v1/analysis/performance', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer your-jwt-token',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(analysisRequest)
});
```

### Security Analysis

```typescript
const securityRequest = {
  projectId: 'uuid',
  scanResults: {
    overallScore: 75,
    findings: [
      {
        id: 'finding-1',
        severity: 'high',
        category: 'SQL Injection',
        title: 'SQL Injection Vulnerability',
        description: 'Potential SQL injection in user input',
        endpoint: '/api/users',
        method: 'POST',
        evidence: 'Unescaped user input in query'
      }
    ]
  }
};

const response = await fetch('/api/v1/analysis/security', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer your-jwt-token',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(securityRequest)
});
```

## Development

### Setup

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env

# Run in development mode
npm run dev

# Run tests
npm test

# Build for production
npm run build

# Start production server
npm start
```

### Testing

The service includes comprehensive tests:

- Unit tests for core services (OpenAI integration, response parsing)
- Integration tests for end-to-end analysis flows
- Validation tests for prompt templates and schemas

```bash
# Run all tests
npm test

# Run tests with coverage
npm test -- --coverage

# Run specific test file
npm test -- AIResponseParser.test.ts
```

## Error Handling

The service implements comprehensive error handling:

- **Validation Errors**: Invalid request data returns 400 with detailed error messages
- **Authentication Errors**: Missing/invalid tokens return 401
- **Rate Limiting**: Exceeded limits return 429 with retry information
- **AI Service Errors**: OpenAI API failures are handled with retries and fallbacks
- **Server Errors**: Internal errors return 500 with sanitized error messages

## Security

- JWT-based authentication for all protected endpoints
- Plan-based access control (security analysis requires pro plan)
- Rate limiting to prevent abuse
- Input validation and sanitization
- Secure error handling that doesn't expose internal details

## Monitoring

The service provides health check endpoints and structured logging:

- `GET /health` - Service health status
- Structured JSON logging with correlation IDs
- Performance metrics tracking
- Error rate monitoring

## Deployment

The service is containerized and can be deployed using Docker:

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist ./dist
EXPOSE 3004
CMD ["node", "dist/index.js"]
```

## Contributing

1. Follow TypeScript best practices
2. Add tests for new features
3. Update documentation
4. Use conventional commit messages
5. Ensure all tests pass before submitting PRs