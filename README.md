# Servitor Platform

API performance and security showcase platform that enables backend developers to monitor, optimize, secure, and publicly share their API performance.

## Features

- 🚀 Real-time API performance monitoring
- 🤖 AI-powered optimization insights
- 🔒 Automated security scanning and compliance
- 📊 Public showcase and portfolio integration
- 🧪 Automated performance testing
- 📈 Analytics and reporting
- 🔔 Real-time alerting and notifications

## Architecture

This is a monorepo containing:

- **Frontend**: Next.js application with TypeScript
- **Backend Services**:
  - API Management Service (Express.js)
  - Testing Engine Service (Fastify)
  - Metrics Collection Service (Fastify)
  - Security Analysis Service (Python/FastAPI)
  - AI Insights Service (Python/FastAPI)

## Quick Start

### Prerequisites

- Node.js 18+
- Docker and Docker Compose
- PostgreSQL 15+
- Redis 7+

### Development Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd servitor-platform
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   cp frontend/.env.local.example frontend/.env.local
   # Edit the .env files with your configuration
   ```

4. **Start development environment with Docker**
   ```bash
   npm run docker:dev
   ```

5. **Or start services individually**
   ```bash
   # Start databases
   docker-compose -f docker-compose.dev.yml up postgres redis timescaledb -d
   
   # Start all services
   npm run dev
   ```

### Production Deployment

1. **Set up production environment variables**
   ```bash
   cp .env.example .env
   # Configure production values
   ```

2. **Deploy with Docker Compose**
   ```bash
   npm run docker:prod
   ```

## Development

### Project Structure

```
servitor-platform/
├── frontend/                 # Next.js frontend application
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── pages/          # Next.js pages
│   │   ├── hooks/          # Custom React hooks
│   │   ├── services/       # API services
│   │   ├── types/          # TypeScript types
│   │   └── utils/          # Utility functions
│   └── public/             # Static assets
├── backend/
│   ├── api-management/     # Main API service
│   ├── testing-engine/     # Performance testing service
│   ├── metrics-collection/ # Metrics ingestion service
│   ├── security-analysis/  # Security scanning service
│   └── ai-insights/        # AI analysis service
├── database/               # Database schemas and migrations
├── nginx/                  # Nginx configuration
└── docs/                   # Documentation
```

### Available Scripts

- `npm run dev` - Start all services in development mode
- `npm run build` - Build all services for production
- `npm run test` - Run tests across all services
- `npm run lint` - Lint all code
- `npm run format` - Format code with Prettier
- `npm run docker:dev` - Start development environment with Docker
- `npm run docker:prod` - Start production environment with Docker

### Code Style

This project uses:
- **TypeScript** for type safety
- **ESLint** for code linting
- **Prettier** for code formatting
- **Conventional Commits** for commit messages

### Testing

- **Frontend**: Jest + React Testing Library
- **Backend**: Jest + Supertest
- **E2E**: Cypress (planned)

## API Documentation

API documentation is available at:
- Development: http://localhost:4000/docs
- Production: https://your-domain.com/docs

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support, email support@servitor.dev or join our Discord community.