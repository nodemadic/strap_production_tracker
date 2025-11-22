# Tasks / Subtasks

- [x] Create Docker Compose configuration (AC: 1, 2)
  - [x] Create `docker/dev/docker-compose.yml` file
  - [x] Define PostgreSQL service (v15+) with persistent volume
  - [x] Define Redis service (v7.2+) for session/cache
  - [x] Define Node.js backend service with TypeScript support
  - [x] Define React frontend service with Vite build tool
  - [x] Configure service networking and port mappings
  - [x] Add health checks for all services (AC: 7)

- [x] Configure backend service with hot-reload (AC: 3)
  - [x] Mount `apps/api/src` as volume for live code updates
  - [x] Configure nodemon or ts-node-dev for automatic TypeScript recompilation
  - [x] Expose port 3000 for API access
  - [x] Set NODE_ENV=development

- [x] Configure frontend service with hot-reload (AC: 3)
  - [x] Mount `apps/web/src` as volume for live code updates
  - [x] Configure Vite HMR (Hot Module Replacement)
  - [x] Expose port 5173 for development server
  - [x] Set VITE_ENV=development

- [x] Configure database migrations to run on startup (AC: 4)
  - [x] Add Prisma migration command to backend service entrypoint
  - [x] Ensure migrations run after PostgreSQL is ready
  - [x] Create initial migration structure using Prisma

- [x] Set up environment configuration (AC: 5)
  - [x] Create `.env.example` at project root
  - [x] Create `apps/api/.env.example` with backend variables
  - [x] Create `apps/web/.env.example` with frontend variables
  - [x] Document all required environment variables
  - [x] Configure Docker Compose to use .env files

- [x] Create setup documentation (AC: 6)
  - [x] Update README.md with prerequisites (Docker Desktop only)
  - [x] Document initial setup steps (clone, copy .env, docker-compose up)
  - [x] Add troubleshooting section for common issues
  - [x] Include commands to view logs and restart services

- [x] Verify complete setup (AC: 1-7)
  - [x] Test `docker-compose up -d` starts all services successfully
  - [x] Verify hot-reload by modifying frontend and backend code
  - [x] Confirm database migrations execute on startup
  - [x] Access health check endpoints to verify all services running
  - [x] Test cleanup with `docker-compose down -v`
