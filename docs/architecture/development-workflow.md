# Development Workflow

## Local Development Setup

### Prerequisites
```bash
# Required software
node --version  # v20.x or higher
pnpm --version  # v8.x or higher (install: npm install -g pnpm)
docker --version # v24.x or higher
docker-compose --version # v2.x or higher
```

### Initial Setup (Docker-First - Recommended)

The project uses a **Docker-first development workflow**. All services run in containers for consistency.

```bash
# Clone repository
git clone https://github.com/company/strap-production-tracker.git
cd strap-production-tracker

# Install dependencies (pnpm is required)
pnpm install

# Start all Docker services (includes DB migrations automatically)
npm run dev

# Wait for services to be healthy, then seed database
docker exec -w /app/apps/api strap-tracker-api npm run db:seed
```

That's it! The Docker setup handles:
- PostgreSQL and Redis startup
- Database migrations (`migrate:deploy`)
- Prisma client generation
- Hot-reload for both API and Web

### Development Commands
```bash
# Start all services (Docker)
npm run dev

# Start with fresh build
npm run dev:build

# Stop all services
npm run dev:down

# Stop and remove volumes (full cleanup)
npm run dev:clean
```

### Viewing Logs
```bash
npm run logs         # All services
npm run api:logs     # API logs only
npm run web:logs     # Web logs only
npm run db:logs      # Database logs only
```

### Running Tests (Docker)
```bash
npm run test:api           # Run API tests in container
npm run test:web           # Run Web tests in container
npm run test:all           # Run all tests
npm run test:regression    # Run regression test suite
```

### Database Commands (Inside Docker)
```bash
# Run migrations
docker exec -w /app/apps/api strap-tracker-api npm run migrate:dev

# Generate Prisma client
docker exec -w /app/apps/api strap-tracker-api npm run prisma:generate

# Open Prisma Studio (browse database)
docker exec -w /app/apps/api strap-tracker-api npm run prisma:studio

# Reset database (WARNING: deletes all data)
docker exec -w /app/apps/api strap-tracker-api npm run migrate:reset

# Seed database
docker exec -w /app/apps/api strap-tracker-api npm run db:seed
```

### Code Quality
```bash
npm run lint -w apps/api    # Lint API code
npm run lint -w apps/web    # Lint Web code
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
JWT_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d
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
