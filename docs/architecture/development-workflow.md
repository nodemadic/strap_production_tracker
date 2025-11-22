# Development Workflow

## Local Development Setup

### Prerequisites
```bash
# Required software
node --version  # v20.x or higher
npm --version   # v10.x or higher
docker --version # v24.x or higher
docker-compose --version # v2.x or higher
```

### Initial Setup
```bash
# Clone repository
git clone https://github.com/company/strap-production-tracker.git
cd strap-production-tracker

# Install dependencies
npm install

# Copy environment files
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
cp apps/api/.env.example apps/api/.env

# Start Docker services (PostgreSQL, Redis)
docker-compose -f docker/dev/docker-compose.yml up -d

# Wait for services to be ready
sleep 10

# Run database migrations
npm run db:migrate -w apps/api

# Seed development data
npm run db:seed -w apps/api

# Build shared packages
npm run build -w packages/shared
npm run build -w packages/ui
```

### Development Commands
```bash
# Start all services
npm run dev

# Start frontend only
npm run dev:web

# Start backend only
npm run dev:api

# Run tests
npm run test
npm run test:unit
npm run test:integration
npm run test:e2e

# Database commands
npm run db:migrate
npm run db:generate
npm run db:studio
npm run db:reset

# Code quality
npm run lint
npm run typecheck
npm run format
```

## Environment Configuration

### Required Environment Variables

```bash
# Frontend (.env.local)
VITE_API_URL=http://localhost:3000/api/v1
VITE_WS_URL=ws://localhost:3000
VITE_ENV=development
VITE_ENABLE_DEBUG=true

# Backend (.env)
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL=postgresql://postgres:password@localhost:5432/strap_tracker
DATABASE_POOL_SIZE=10

# Redis
REDIS_URL=redis://localhost:6379

# Authentication
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES_IN=1d
JWT_REFRESH_EXPIRES_IN=7d
AUTH_PROVIDER=local

# AWS (for production)
AWS_REGION=us-west-2
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_S3_BUCKET=

# Monitoring
LOG_LEVEL=debug
ENABLE_METRICS=true

# Shared
API_RATE_LIMIT=100
CORS_ORIGIN=http://localhost:5173
```
