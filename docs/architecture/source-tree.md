# Source Tree Structure

```
strap_production_tracker/
├── apps/
│   ├── api/                    # Backend API (Express + TypeScript)
│   │   ├── src/
│   │   │   ├── controllers/    # Request handlers
│   │   │   ├── handlers/       # Lambda handlers (serverless entry points)
│   │   │   ├── middleware/     # Express middleware (auth, error handling)
│   │   │   ├── routes/         # API route definitions
│   │   │   ├── schemas/        # Zod validation schemas
│   │   │   ├── services/       # Business logic services
│   │   │   ├── utils/          # Utilities (config, logger, redis, prisma)
│   │   │   ├── websocket/      # WebSocket broadcasters and handlers
│   │   │   ├── prisma/         # Prisma schema and migrations
│   │   │   ├── index.ts        # Express app entry point (local dev)
│   │   │   └── lambda.ts       # Lambda entry point (serverless)
│   │   ├── tests/
│   │   │   ├── unit/           # Unit tests
│   │   │   ├── integration/    # Integration tests
│   │   │   ├── fixtures/       # Test data
│   │   │   └── setup.ts        # Test configuration
│   │   └── package.json
│   └── web/                    # Frontend (React + Vite)
│       ├── src/
│       │   ├── components/     # React components
│       │   ├── hooks/          # Custom React hooks
│       │   ├── services/       # API service layer
│       │   ├── store/          # Zustand state management
│       │   └── main.tsx        # Vite entry point
│       └── package.json
├── packages/
│   └── shared/                 # Shared types and utilities
│       ├── src/
│       │   └── types/          # TypeScript types shared between frontend/backend
│       └── package.json
├── stacks/                     # SST v3 Ion infrastructure stacks
│   ├── Database.ts             # S3 bucket for SQLite persistence
│   ├── Writer.ts               # SQS FIFO queue + Writer Lambda
│   ├── Api.ts                  # API Gateway REST + Reader Lambda
│   ├── WebSocket.ts            # API Gateway WebSocket + DynamoDB
│   ├── Web.ts                  # CloudFront + S3 static site
│   └── Monitoring.ts           # CloudWatch dashboard + alarms
├── docker/
│   └── dev/
│       ├── docker-compose.yml  # Development environment orchestration
│       ├── Dockerfile.api      # API container build instructions
│       └── Dockerfile.web      # Web container build instructions
├── docs/
│   ├── architecture/           # Architecture documentation
│   ├── stories/                # User story files
│   └── qa/                     # QA gates and assessments
├── .github/
│   └── workflows/
│       ├── test.yml            # PR test workflow
│       └── deploy.yml          # SST deployment workflow
├── .bmad-core/                 # BMAD agent configuration
├── sst.config.ts               # SST v3 Ion configuration
└── package.json                # Workspace root
```

## File Organization Rules

### Backend (apps/api/)

**Controllers** (`src/controllers/`):
- Handle HTTP request/response
- Validate input using Zod schemas
- Call business logic
- Return consistent JSON responses
- Example: `auth.controller.ts`

**Middleware** (`src/middleware/`):
- Authentication: `auth.middleware.ts`
- Error handling: `error.middleware.ts`
- Request logging, CORS, etc.

**Routes** (`src/routes/`):
- Define API endpoints
- Apply middleware
- Map to controllers
- Example: `auth.routes.ts`

**Schemas** (`src/schemas/`):
- Zod validation schemas
- Input validation for API endpoints
- Example: `auth.schema.ts`

**Utils** (`src/utils/`):
- `config.ts` - Environment variable access
- `logger.ts` - Winston logger instance
- `redis.ts` - Redis client singleton
- `prisma.ts` - Prisma client singleton
- `errors.ts` - Custom error classes

**Prisma** (`src/prisma/`):
- `schema.prisma` - Database schema
- `migrations/` - Database migrations
- `seed.ts` - Seed data script

**Handlers** (`src/handlers/`):
- Lambda entry points for serverless deployment
- `api.ts` - Reader Lambda (Express via serverless-http)
- `writer.ts` - Writer Lambda (SQS FIFO processor)

**WebSocket** (`src/websocket/`):
- `broadcaster.interface.ts` - WebSocketBroadcaster interface
- `socket-io-broadcaster.ts` - Socket.io implementation (local dev)
- `noop-broadcaster.ts` - No-op implementation (testing)
- `api-gateway-broadcaster.ts` - API Gateway implementation (serverless)
- `broadcaster-factory.ts` - Factory for creating broadcasters
- `connection-manager.ts` - DynamoDB connection management (serverless)
- `handlers/` - API Gateway WebSocket route handlers

### SST Stacks (stacks/)

**Database** (`Database.ts`):
- S3 bucket with versioning for SQLite persistence
- Server-side encryption (AES256)
- 30-day noncurrent version lifecycle

**Writer** (`Writer.ts`):
- SQS FIFO queue for write serialization
- Dead Letter Queue (DLQ) with 3 retries
- Writer Lambda with reserved concurrency = 1

**Api** (`Api.ts`):
- API Gateway HTTP API
- Reader Lambda wrapping Express app
- Enqueues writes to SQS FIFO

**WebSocket** (`WebSocket.ts`):
- DynamoDB connections table with GSIs
- API Gateway WebSocket API
- $connect, $disconnect, $default route handlers

**Web** (`Web.ts`):
- S3 bucket for static files
- CloudFront distribution with HTTPS
- Environment variable injection at build time

**Monitoring** (`Monitoring.ts`):
- CloudWatch dashboard with Lambda/SQS metrics
- Alarms for error rates, DLQ messages, latency
- SNS topic for notifications
- Cost budgets (prod only)

### Frontend (apps/web/)

**Components** (`src/components/`):
- React components (PascalCase)
- Co-locate styles with components
- Example: `UserProfile.tsx`

**Hooks** (`src/hooks/`):
- Custom React hooks (camelCase with 'use')
- Example: `useAuth.ts`

**Services** (`src/services/`):
- API client functions
- Abstracts HTTP calls
- Example: `authService.ts`

**Store** (`src/store/`):
- Zustand state management
- Global application state

### Shared (packages/shared/)

**Types** (`src/types/`):
- TypeScript interfaces/types shared between frontend and backend
- MUST be used for all data crossing the API boundary
- Example: `auth.ts`, `user.ts`, `workflow.ts`

## Import Path Rules

**Backend:**
- Shared types: `import { User } from '@shared/types'`
- Local imports: Use relative paths `import { logger } from '../utils/logger'`

**Frontend:**
- Use `@/` alias: `import { useAuth } from '@/hooks/useAuth'`
- Shared types: `import { User } from '@shared/types'`

## Test Organization

**Unit Tests** (`tests/unit/`):
- Test individual functions/classes in isolation
- Mock external dependencies
- Example: `tests/unit/middleware/LocalAuthProvider.test.ts`

**Integration Tests** (`tests/integration/`):
- Test full request/response cycles
- Use real database/redis (Docker containers)
- Example: `tests/integration/auth/login.test.ts`

**Fixtures** (`tests/fixtures/`):
- Shared test data
- Factory functions for creating test objects
- Example: `test-users.ts`

## Serverless Architecture (CQRS)

The serverless deployment uses a CQRS (Command Query Responsibility Segregation) pattern:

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

**Key Characteristics:**
- **Read Path**: GET requests served directly from Reader Lambda with cached SQLite
- **Write Path**: POST/PUT/DELETE enqueued to SQS FIFO, returns 202 Accepted
- **Single Writer**: Writer Lambda with concurrency=1 ensures SQLite integrity
- **Real-time Updates**: Writer broadcasts changes via API Gateway WebSocket

**Environment Switching:**
- `WEBSOCKET_PROVIDER=socketio` - Local development (Socket.io)
- `WEBSOCKET_PROVIDER=apigateway` - Serverless deployment (API Gateway WebSocket)
- `WEBSOCKET_PROVIDER=noop` - Testing (no-op broadcaster)
