# Strap Production Tracker

A production tracking system for managing strap manufacturing workflows with real-time updates and inventory management.

## Prerequisites

The only requirement is **Docker Desktop**:

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Engine and Docker Compose)
- Minimum version: Docker 20.10+, Docker Compose v2.0+

**No other local installations required!** Node.js, PostgreSQL, Redis, and all dependencies run inside containers.

## Quick Start

### 1. Clone the Repository

```bash
git clone <repository-url>
cd strap-production-tracker
```

### 2. Set Up Environment Variables

```bash
# Copy environment examples
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Default values in the example files work out of the box for local development.

### 3. Start Development Environment

```bash
# Start all services (first time will build images)
npm run dev

# Or build and start
npm run dev:build
```

This single command will:
- Start PostgreSQL database
- Start Redis cache
- Build and start the backend API
- Build and start the frontend web app
- Run database migrations automatically

### 4. Access the Application

Once all services are healthy (takes ~30-60 seconds on first run):

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:3000
- **Health Check:** http://localhost:3000/health
- **API Documentation:** http://localhost:3000/api/v1 (placeholder)

## Available Scripts

```bash
# Development
npm run dev              # Start all services
npm run dev:build        # Rebuild images and start services
npm run dev:down         # Stop all services
npm run dev:clean        # Stop services and remove volumes (fresh start)

# Logs
npm run logs             # View all service logs
npm run api:logs         # View backend API logs only
npm run web:logs         # View frontend logs only
npm run db:logs          # View database logs only
```

## Development Workflow

### Hot-Reload

Both frontend and backend support hot-reload:

- **Frontend:** Edit files in `apps/web/src/` - browser updates automatically via HMR
- **Backend:** Edit files in `apps/api/src/` - server restarts automatically via nodemon

No container restart needed!

### Authentication State Persistence (Development Only)

In development mode, the application automatically persists your authentication state through hot refreshes:

- **Behavior:** Once logged in, you stay logged in across code changes and hot refreshes
- **Storage:** Uses `sessionStorage` (cleared when you close the browser tab)
- **Visual Indicator:** A "DEV MODE" badge appears in the top-right header
- **Production:** This feature is **completely disabled** in production builds for security

**Common Scenarios:**

```bash
# Scenario 1: Normal development workflow
1. Start dev environment: npm run dev
2. Login at http://localhost:5173
3. Make code changes in apps/web/src/
4. Hot refresh happens automatically
5. You remain logged in! ✅

# Scenario 2: Want to test login flow
1. Logout via UI, OR
2. Close browser tab (clears sessionStorage), OR
3. Clear sessionStorage manually: sessionStorage.clear()

# Scenario 3: Verify production behavior
npm run build              # Auth state is NOT persisted
```

**Security Notes:**
- Production builds exclude all persistence code (tree-shaken out)
- sessionStorage is scoped to the tab (more secure than localStorage)
- Tokens are still never stored in production
- This feature ONLY improves development experience

### Database Management

```bash
# Access PostgreSQL CLI
docker exec -it strap-tracker-db psql -U postgres -d strap_tracker

# Run migrations manually (if needed)
docker exec -it strap-tracker-api sh -c "cd /app/apps/api && npx prisma migrate deploy"

# Open Prisma Studio (database GUI)
docker exec -it strap-tracker-api sh -c "cd /app/apps/api && npx prisma studio"
```

### Redis Management

```bash
# Access Redis CLI
docker exec -it strap-tracker-redis redis-cli

# Monitor Redis operations
docker exec -it strap-tracker-redis redis-cli MONITOR
```

## Testing

### Running Tests

**Quick test run (containers already running):**
```bash
npm run test:all         # Run all tests (API + Web)
npm run test:api         # Run API tests only
npm run test:web         # Run Web tests only
```

**Clean test run (recommended before PRs):**
```bash
# Complete rebuild with fresh database
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose down -v && \
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d --build && \
sleep 30 && \
docker exec -w /app/apps/api strap-tracker-api npm run db:seed && \
npm run test:all
```

**Why the clean rebuild is important:**
- Ensures tests run in a clean environment (like CI/CD)
- Prevents test pollution from previous runs
- Verifies migrations work correctly from scratch
- Seeds the database with required test data

**Seed data is required** after any `docker-compose down -v` or volume wipe:
```bash
docker exec -w /app/apps/api strap-tracker-api npm run db:seed
```

For detailed testing information, see `docs/architecture/testing-documentation.md`.

## Project Structure

```
strap-production-tracker/
├── apps/
│   ├── api/              # Backend Express API (TypeScript)
│   │   ├── src/
│   │   │   ├── controllers/   # Request handlers
│   │   │   ├── handlers/      # Lambda entry points
│   │   │   ├── services/      # Business logic
│   │   │   ├── websocket/     # WebSocket broadcasters
│   │   │   ├── prisma/        # Database schema & migrations
│   │   │   ├── index.ts       # Express entry (local dev)
│   │   │   └── lambda.ts      # Lambda entry (serverless)
│   │   ├── tests/        # API tests (unit + integration)
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── web/              # Frontend React app (TypeScript + Vite)
│       ├── src/
│       │   ├── components/    # React components
│       │   ├── hooks/         # Custom hooks
│       │   ├── services/      # API client layer
│       │   └── store/         # Zustand state
│       ├── tests/        # Frontend tests (component + integration)
│       ├── package.json
│       └── vite.config.ts
├── packages/
│   └── shared/           # Shared types and utilities
├── stacks/               # SST v3 Ion infrastructure
│   ├── Database.ts       # S3 bucket for SQLite
│   ├── Writer.ts         # SQS FIFO + Writer Lambda
│   ├── Api.ts            # API Gateway + Reader Lambda
│   ├── WebSocket.ts      # API GW WebSocket + DynamoDB
│   ├── Web.ts            # CloudFront + S3 static site
│   └── Monitoring.ts     # CloudWatch dashboard + alarms
├── docker/
│   └── dev/
│       ├── docker-compose.yml
│       ├── Dockerfile.api
│       └── Dockerfile.web
├── .github/
│   └── workflows/        # CI/CD pipelines
│       ├── test.yml      # PR test workflow
│       └── deploy.yml    # SST deployment workflow
├── docs/                 # Project documentation
│   └── architecture/     # Architecture & testing docs
├── sst.config.ts         # SST v3 Ion configuration
├── package.json          # Root workspace config
└── README.md
```

## Troubleshooting

### Services Won't Start

```bash
# Check Docker is running
docker info

# View detailed logs
npm run logs

# Clean restart
npm run dev:clean
npm run dev:build
```

### Port Already in Use

If you see port conflict errors, stop services using those ports:

- **5432** (PostgreSQL)
- **6379** (Redis)
- **3000** (API)
- **5173** (Frontend)

```bash
# Find process using a port (macOS/Linux)
lsof -i :3000

# Kill process
kill -9 <PID>
```

### Database Connection Issues

```bash
# Check database is healthy
docker ps

# Restart database service
docker restart strap-tracker-db

# View database logs
npm run db:logs
```

### Hot-Reload Not Working

```bash
# Restart specific service
docker restart strap-tracker-api   # Backend
docker restart strap-tracker-web   # Frontend

# Full rebuild
npm run dev:clean
npm run dev:build
```

### Clear Everything and Start Fresh

```bash
# Stop services and remove all volumes
npm run dev:clean

# Remove all images (optional)
docker rmi $(docker images 'strap-tracker*' -q)

# Rebuild and start
npm run dev:build
```

## Tech Stack

- **Frontend:** React 18.2+, TypeScript 5.3+, Vite 5.0+, Material-UI 5.15+
- **Backend:** Express 4.18+, TypeScript 5.3+, Prisma 6.17+
- **Database:** PostgreSQL 15+ (local dev), SQLite on S3 (serverless)
- **Cache:** Redis 7.2+ (local dev)
- **Real-time:** Socket.io 4.6+ (local dev), API Gateway WebSocket (serverless)
- **Infrastructure:** SST v3 Ion (Pulumi-based)

## Serverless Deployment (AWS)

The application can be deployed to AWS using SST v3 Ion. This provides a fully serverless architecture with:

- **API Gateway** - HTTP API for REST endpoints
- **Lambda Functions** - Reader and Writer functions for CQRS pattern
- **SQS FIFO Queue** - Write serialization for SQLite integrity
- **S3** - Database persistence and static site hosting
- **CloudFront** - CDN for frontend delivery
- **API Gateway WebSocket** - Real-time updates
- **DynamoDB** - WebSocket connection management
- **CloudWatch** - Monitoring and alarms

### Prerequisites

1. **AWS Account** with appropriate permissions
2. **AWS CLI** configured with credentials
3. **Node.js 20+** and **pnpm 8+**

### Deploy to AWS

```bash
# Install dependencies
pnpm install

# Build shared package
pnpm --filter @strap-tracker/shared build

# Deploy to dev stage
pnpm sst:deploy --stage dev

# Deploy to production (requires manual approval in CI)
pnpm sst:deploy --stage prod
```

### SST Commands

```bash
# View deployment status
npx sst status

# View stack outputs (API URLs, etc.)
npx sst output

# Open SST console
npx sst console

# Remove deployment
npx sst remove --stage dev
```

### Environment Variables

The following environment variables are set automatically by SST:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | SQLite database path |
| `S3_BUCKET_NAME` | Database bucket name |
| `WRITE_QUEUE_URL` | SQS FIFO queue URL |
| `WEBSOCKET_ENDPOINT` | API Gateway WebSocket endpoint |
| `CONNECTIONS_TABLE` | DynamoDB connections table name |
| `AUTH_PROVIDER` | `cognito` (prod) or `mock` (dev) |

### CI/CD Pipeline

GitHub Actions automatically handles deployment:

- **PRs:** Run tests on all pull requests
- **PR Push:** Deploy to `dev` stage for testing
- **Main Push:** Deploy to `prod` stage (requires manual approval)

Required GitHub Secrets:
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `COGNITO_USER_POOL_ID` (prod)
- `COGNITO_CLIENT_ID` (prod)

### Architecture

```
┌─────────────┐     GET      ┌──────────────┐
│   Client    │ ──────────→  │ Reader Lambda │ ──→ SQLite (read from S3)
└─────────────┘              └──────────────┘
       │
       │ POST/PUT/DELETE
       ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│ API Gateway  │ →  │  SQS FIFO    │ →  │ Writer Lambda │ ──→ SQLite (write to S3)
└──────────────┘    │   Queue      │    │ (concurrency=1)│
                    └──────────────┘    └──────────────┘
                                               │
                                               ▼
                                        ┌──────────────┐
                                        │  WebSocket   │ ──→ Broadcast to clients
                                        │  (API GW)    │
                                        └──────────────┘
```

## What's Next?

This development environment is now ready for feature development. See the project roadmap in `docs/` for upcoming stories.

## Support

For issues or questions:
1. Check this README's troubleshooting section
2. Review Docker logs: `npm run logs`
3. Ensure Docker Desktop is running and up-to-date
4. Try a clean restart: `npm run dev:clean && npm run dev:build`
