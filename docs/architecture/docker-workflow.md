# Docker-First Development Workflow

## CRITICAL: All Development Happens Inside Docker Containers

**⚠️ MANDATORY RULE: Do NOT install dependencies or run commands locally. ALL operations must run inside Docker containers.**

## Why Docker-First?

This project uses Docker to ensure:
- Consistent development environments across all machines
- Proper Prisma client generation with correct database connections
- Isolated dependency management (no local node_modules conflicts)
- Matching test and production environments

## Docker Environment Structure

```
docker/dev/
├── docker-compose.yml        # Service orchestration
├── Dockerfile.api            # Backend API container
└── Dockerfile.web            # Frontend web container

Services:
- db:    PostgreSQL 15 (port 5432)
- redis: Redis 7.2 (port 6379)
- api:   Express API (port 3000)
- web:   React/Vite (port 5173)
```

## Essential Docker Commands

### Starting the Environment

```bash
cd docker/dev
docker-compose up -d          # Start all services
docker-compose up -d --build  # Rebuild and start (use after dependency changes)
```

### Running Commands Inside Containers

**NEVER run these locally:**
```bash
# ❌ WRONG - Do not run locally
npm install
npx prisma generate
npm test
npm run dev

# ✅ CORRECT - Run inside Docker
docker exec strap-tracker-api npm install
docker exec strap-tracker-api npx prisma generate --schema=src/prisma/schema.prisma
docker exec strap-tracker-api npm test
```

### Common Development Tasks

**Install Dependencies (after package.json changes):**
```bash
cd docker/dev
docker-compose down
docker-compose up -d --build api  # Rebuilds container with new deps
```

**Run Prisma Migrations:**
```bash
docker exec strap-tracker-api npx prisma migrate dev --schema=src/prisma/schema.prisma
```

**Generate Prisma Client:**
```bash
docker exec strap-tracker-api npx prisma generate --schema=src/prisma/schema.prisma
```

**Run Tests:**
```bash
docker exec strap-tracker-api npm test
```

**View Logs:**
```bash
docker-compose logs -f api     # Follow API logs
docker-compose logs --tail=50 api  # Last 50 lines
```

**Access Database:**
```bash
docker exec -it strap-tracker-db psql -U postgres -d strap_tracker
```

**Access Redis CLI:**
```bash
docker exec -it strap-tracker-redis redis-cli
```

## Prisma Client Generation

**⚠️ CRITICAL: Prisma client ONLY exists inside Docker containers.**

The API container automatically generates Prisma client on startup (see `docker-compose.yml:82`):
```bash
npx prisma generate --schema=src/prisma/schema.prisma
```

**Local Prisma client should NOT exist.** Tests must run inside Docker where Prisma client is generated.

## Volume Mounts

Source code is mounted into containers for hot-reload:
- `apps/api/src` → `/app/apps/api/src` (API source code)
- `apps/web/src` → `/app/apps/web/src` (Web source code)
- `packages/` → `/app/packages/` (Shared packages)

**node_modules are NOT mounted** - they live inside Docker volumes to prevent conflicts.

## Debugging Guide

### "Module not found" Errors

If you see `Cannot find module '@prisma/client'` or similar:

1. **First**, verify you're running inside Docker:
   ```bash
   docker exec strap-tracker-api npx prisma generate --schema=src/prisma/schema.prisma
   ```

2. **If that fails**, rebuild the container:
   ```bash
   docker-compose down
   docker-compose up -d --build api
   ```

### Container Won't Start

Check logs:
```bash
docker-compose logs api
```

Common issues:
- Missing environment variables → Check `apps/api/.env`
- Port conflicts → Check if ports 3000, 5432, 6379 are in use
- Dependency installation failed → Rebuild with `--build` flag

### Tests Failing with Prisma Errors

```bash
# Ensure Prisma client is generated
docker exec strap-tracker-api npx prisma generate --schema=src/prisma/schema.prisma

# Run migrations
docker exec strap-tracker-api npx prisma migrate dev --schema=src/prisma/schema.prisma

# Then run tests
docker exec strap-tracker-api npm test
```

## What Should NOT Exist Locally

These should NOT exist in your local filesystem:
- `/apps/api/node_modules/@prisma/client` (should only be in Docker)
- `/node_modules/@prisma/client` (should only be in Docker)
- Local Prisma engine binaries

If they exist, remove them:
```bash
rm -rf apps/api/node_modules/@prisma
rm -rf node_modules/@prisma
```

## Agent Workflow for Code Changes

When implementing stories:

1. **Make code changes** in source files (mounted volumes update immediately)
2. **If package.json changed**, rebuild container:
   ```bash
   docker-compose up -d --build api
   ```
3. **Run tests inside Docker**:
   ```bash
   docker exec strap-tracker-api npm test
   ```
4. **Check logs** if issues occur:
   ```bash
   docker-compose logs --tail=100 api
   ```

## Summary

**Golden Rule: If it touches code execution, databases, or node_modules → Use Docker.**

Only edit source code files locally. Everything else runs in containers.
