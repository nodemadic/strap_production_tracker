# Dev Notes

## Previous Story Insights
No previous story exists - this is the foundation story.

## Project Structure
[Source: architecture/unified-project-structure.md]

The project follows a monorepo structure:
```
strap-production-tracker/
├── apps/
│   ├── web/          # React frontend with Vite
│   ├── api/          # Express backend with TypeScript
├── packages/
│   ├── shared/       # Shared types and utilities
├── docker/
│   └── dev/
│       └── docker-compose.yml   # Development Docker Compose config
├── scripts/
│   ├── setup-dev.sh             # Development setup scripts
│   └── seed-db.sh               # Database seeding
└── README.md
```

## Tech Stack Requirements
[Source: architecture/tech-stack.md]

**Services to orchestrate:**
1. **PostgreSQL 15+** - Primary database with JSONB support
2. **Redis 7.2+** - Session store and caching layer
3. **Node.js Backend (TypeScript 5.3+)** - Express 4.18+ server
4. **React Frontend (TypeScript 5.3+)** - React 18.2+ with Vite 5.0+ build tool

**Key Build Tools:**
- Frontend: Vite 5.0+ with esbuild 0.19+ (fast HMR)
- Backend: Express 4.18+ with TypeScript compilation
- ORM: Prisma 5.7+ for database toolkit and migrations

## Development Workflow Configuration
[Source: architecture/development-workflow.md]

**Required Environment Variables - Backend (apps/api/.env):**
```bash
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://postgres:password@db:5432/strap_tracker
DATABASE_POOL_SIZE=10
REDIS_URL=redis://redis:6379
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES_IN=1d
JWT_REFRESH_EXPIRES_IN=7d
AUTH_PROVIDER=local
LOG_LEVEL=debug
ENABLE_METRICS=true
API_RATE_LIMIT=100
CORS_ORIGIN=http://localhost:5173
```

**Required Environment Variables - Frontend (apps/web/.env.local):**
```bash
VITE_API_URL=http://localhost:3000/api/v1
VITE_WS_URL=ws://localhost:3000
VITE_ENV=development
VITE_ENABLE_DEBUG=true
```

**Development Commands to Support:**
- `docker-compose up` - Start all services
- `docker-compose down -v` - Stop and clean up (including volumes)
- Hot-reload must work for:
  - Frontend: TypeScript/React files in `apps/web/src`
  - Backend: TypeScript files in `apps/api/src`

## Database Migration Strategy
[Source: architecture/backend-architecture.md, architecture/tech-stack.md]

- Use **Prisma 5.7+** as ORM and migration tool
- Migrations located at: `apps/api/src/prisma/migrations/`
- Migration command: `npx prisma migrate deploy` (for Docker startup)
- Prisma schema location: `apps/api/src/prisma/schema.prisma`
- Migrations should run automatically when backend container starts
- Use a wait-for-it script or health check to ensure PostgreSQL is ready before migrations

## Database Schema Foundation
[Source: architecture/database-schema.md]

Initial schema should support:
- UUID extension enabled
- Core enums: user_role, component_category, pcb_status, strap_status, order_status
- Core tables: users, components, pcbs, workflows, straps, orders, inventory_adjustments
- Updated_at triggers for audit fields

**Note:** Full schema implementation is in Story 1.2, but migrations infrastructure must be ready.

## Docker Compose Service Dependencies
- Frontend depends on: Backend (for API calls)
- Backend depends on: PostgreSQL (database), Redis (sessions)
- All services should have health checks defined
- Use `depends_on` with `condition: service_healthy` for startup ordering

## Port Mappings
- PostgreSQL: 5432 (host) -> 5432 (container)
- Redis: 6379 (host) -> 6379 (container)
- Backend API: 3000 (host) -> 3000 (container)
- Frontend Dev Server: 5173 (host) -> 5173 (container)

## Volume Mounts for Hot-Reload
- Backend source: `./apps/api/src:/app/src`
- Backend node_modules: Named volume to prevent conflicts
- Frontend source: `./apps/web/src:/app/src`
- Frontend node_modules: Named volume to prevent conflicts
- PostgreSQL data: Named volume for persistence
- Redis data: Named volume for persistence

## Health Check Endpoints
[Source: architecture/backend-architecture.md]

Backend should expose health check endpoint(s):
- `/health` or `/api/v1/health` - Returns 200 OK with service status
- Should verify database and Redis connectivity

## Coding Standards
[Source: architecture/coding-standards.md]

- **Environment Variables:** Access only through config objects, never process.env directly
- Use TypeScript 5.3+ for type safety
- Follow project structure conventions

## Testing
[Source: architecture/testing-strategy.md]

**No unit tests required for this story** - This story focuses on infrastructure setup.

**Manual Testing Checklist:**
1. Start services with `docker-compose up -d`
2. Verify all containers are running: `docker-compose ps`
3. Check logs for errors: `docker-compose logs`
4. Modify a frontend .tsx file and verify HMR works (browser auto-updates)
5. Modify a backend .ts file and verify nodemon restarts server
6. Access health endpoint: `curl http://localhost:3000/health`
7. Verify database migrations completed: Check Docker logs for migration messages
8. Test cleanup: `docker-compose down -v` and re-run setup
