# Local Development Workflow

This guide covers setting up and running the Strap Production Tracker locally without Docker.

## Prerequisites

- **Node.js**: 20.x or higher
- **pnpm**: 8.x or higher

### Verify Prerequisites

```bash
node --version   # Should be v20.x.x or higher
pnpm --version   # Should be 8.x.x or higher
```

### Install pnpm (if needed)

```bash
npm install -g pnpm
```

## Quick Start (< 10 minutes)

### 1. Clone and Install

```bash
git clone <repository-url>
cd strap_production_tracker
pnpm install
```

### 2. Configure Environment

```bash
# API environment
cp apps/api/.env.example apps/api/.env

# Web environment
cp apps/web/.env.example apps/web/.env.local
```

Edit `apps/api/.env` to add your Cognito credentials:
- `COGNITO_USER_POOL_ID`
- `COGNITO_CLIENT_ID`
- `COGNITO_REGION`

### 3. Initialize Database

```bash
pnpm db:migrate
```

This creates the SQLite database at `apps/api/src/prisma/dev.db`.

### 4. (Optional) Seed Database

```bash
pnpm db:seed
```

### 5. Start Development

```bash
pnpm dev
```

This starts both API (port 3001) and Web (port 5173) concurrently.

- **API**: http://localhost:3001
- **Web**: http://localhost:5173

## Available Commands

### Development

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start both API and Web |
| `pnpm dev:api` | Start API only |
| `pnpm dev:web` | Start Web only |

### Database

| Command | Description |
|---------|-------------|
| `pnpm db:migrate` | Run Prisma migrations |
| `pnpm db:seed` | Seed the database |

### Testing

| Command | Description |
|---------|-------------|
| `pnpm test:api` | Run API tests |
| `pnpm test:web` | Run Web tests |

### API-Specific Commands

Run from `apps/api/`:

| Command | Description |
|---------|-------------|
| `pnpm migrate:dev` | Create new migration |
| `pnpm migrate:reset` | Reset database |
| `pnpm prisma:studio` | Open Prisma Studio |

## Architecture Overview

### Database

- **Local**: SQLite (`file:./dev.db`)
- **Production**: Aurora Serverless (PostgreSQL-compatible)

The SQLite database file is created at `apps/api/src/prisma/dev.db`.

### Authentication

- **Provider**: AWS Cognito
- **Local Dev**: Use a development Cognito User Pool
- **Testing**: Mock authentication for unit tests

### WebSocket

- **Local Dev**: `NoOpBroadcaster` (no real-time updates)
- **Production**: API Gateway WebSocket

## Hot Reload

### API

The API uses **nodemon** for hot reload. Changes to `.ts` files in `apps/api/src/` trigger automatic restarts.

Configuration: `apps/api/nodemon.json`

### Web

The Web app uses **Vite HMR** for hot reload. Component changes are reflected instantly without page refresh.

Configuration: `apps/web/vite.config.ts`

## Troubleshooting

### "Cannot find module '@strap-tracker/shared'"

Build the shared package:

```bash
pnpm --filter @strap-tracker/shared build
```

### Database Migration Errors

Reset the database:

```bash
rm apps/api/src/prisma/dev.db
pnpm db:migrate
```

### Port Already in Use

Kill existing processes:

```bash
# Find process on port 3001
lsof -i :3001
kill -9 <PID>

# Find process on port 5173
lsof -i :5173
kill -9 <PID>
```

### Cognito Authentication Errors

Verify your Cognito credentials in `apps/api/.env`:
- Ensure `COGNITO_USER_POOL_ID` and `COGNITO_CLIENT_ID` are correct
- Verify the user pool region matches `COGNITO_REGION`

## Environment Variables

### API (`apps/api/.env`)

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | API server port | `3001` |
| `DATABASE_URL` | SQLite database URL | `file:./dev.db` |
| `AUTH_PROVIDER` | Authentication provider | `cognito` |
| `COGNITO_USER_POOL_ID` | AWS Cognito User Pool ID | Required |
| `COGNITO_CLIENT_ID` | AWS Cognito Client ID | Required |
| `COGNITO_REGION` | AWS Region | `us-east-1` |
| `WEBSOCKET_PROVIDER` | WebSocket provider | `noop` |
| `CORS_ORIGIN` | Allowed CORS origin | `http://localhost:5173` |
| `LOG_LEVEL` | Logging level | `debug` |

### Web (`apps/web/.env.local`)

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_URL` | API endpoint | `http://localhost:3001/api/v1` |

## Project Structure

```
strap_production_tracker/
├── apps/
│   ├── api/                    # Express API
│   │   ├── src/
│   │   │   ├── prisma/         # Schema & migrations
│   │   │   │   └── dev.db      # SQLite database (generated)
│   │   │   └── ...
│   │   └── .env                # API environment
│   └── web/                    # React + Vite
│       └── .env.local          # Web environment
├── packages/
│   └── shared/                 # Shared types & validators
└── package.json                # Root scripts
```
