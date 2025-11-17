# Source Tree Structure

```
strap_production_tracker/
├── apps/
│   ├── api/                    # Backend API (Express + TypeScript)
│   │   ├── src/
│   │   │   ├── controllers/    # Request handlers
│   │   │   ├── middleware/     # Express middleware (auth, error handling)
│   │   │   ├── routes/         # API route definitions
│   │   │   ├── schemas/        # Zod validation schemas
│   │   │   ├── utils/          # Utilities (config, logger, redis, prisma)
│   │   │   ├── prisma/         # Prisma schema and migrations
│   │   │   └── index.ts        # Express app entry point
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
├── docker/
│   └── dev/
│       ├── docker-compose.yml  # Development environment orchestration
│       ├── Dockerfile.api      # API container build instructions
│       └── Dockerfile.web      # Web container build instructions
├── docs/
│   ├── architecture/           # Architecture documentation
│   ├── stories/                # User story files
│   └── qa/                     # QA gates and assessments
├── .bmad-core/                 # BMAD agent configuration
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
