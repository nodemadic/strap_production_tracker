# Story 6.6: SQLite CQRS Full Environment Parity

## Overview

This epic-level story implements full environment parity across Local Docker, AWS Dev, and AWS Prod environments by migrating from PostgreSQL to SQLite and implementing a local CQRS pattern that mirrors the AWS serverless architecture. This ensures developers work with the same architectural patterns locally that run in production.

## Context

### Background

Story 6.5 implemented a serverless architecture using SQLite on S3 with a CQRS pattern (Reader/Writer Lambdas, SQS FIFO queue). However, local development still uses PostgreSQL with synchronous writes, creating a significant parity gap:

| Environment | Database | Write Pattern | WebSocket | Auth |
|-------------|----------|---------------|-----------|------|
| Local (Current) | PostgreSQL 15 | Synchronous | Socket.io | Mock |
| AWS Dev | SQLite on S3 | CQRS (SQS FIFO) | API Gateway WS | Mock |
| AWS Prod | SQLite on S3 | CQRS (SQS FIFO) | API Gateway WS | Cognito |

### Target State

After Story 6.6, all environments will share the same architecture:

| Environment | Database | Write Pattern | WebSocket | Auth |
|-------------|----------|---------------|-----------|------|
| Local | SQLite (file) | CQRS (in-memory queue) | Local WS Adapter | Mock |
| AWS Dev | SQLite on S3 | CQRS (SQS FIFO) | API Gateway WS | Mock |
| AWS Prod | SQLite on S3 | CQRS (SQS FIFO) | API Gateway WS | Cognito |

### Why Full Parity?

1. **Catch issues early** - Bugs related to CQRS patterns (202 Accepted, eventual consistency) surface in development
2. **Consistent mental model** - Developers understand one architecture, not two
3. **Simplified testing** - Same test patterns work across all environments
4. **Reduced deployment surprises** - What works locally works in AWS

---

## Micro-Story Breakdown

### Story 6.6.1: Prisma Schema Migration (PostgreSQL → SQLite)
**Status:** Ready for Implementation
**Effort:** 4-6 hours
**Dependencies:** None

Migrate the Prisma schema from PostgreSQL to SQLite, removing PostgreSQL-specific features.

**Tasks:**
1. Update `schema.prisma` provider from `postgresql` to `sqlite`
2. Change `DATABASE_URL` format to SQLite connection string
3. Convert data types:
   - `Decimal` → `Float` (SQLite limitation)
   - `@db.VarChar(n)` → Remove (SQLite doesn't enforce)
   - `Json` columns work as-is (stored as TEXT)
4. Remove PostgreSQL-specific annotations
5. Create fresh migration for SQLite schema
6. Update Prisma client generation scripts

**Acceptance Criteria:**
- [ ] `schema.prisma` uses SQLite provider
- [ ] `npx prisma generate` succeeds
- [ ] `npx prisma migrate dev` creates SQLite database
- [ ] All 18 models retained with correct relationships
- [ ] Enums work correctly (stored as strings)

**Files to Modify:**
- `apps/api/src/prisma/schema.prisma`
- `apps/api/package.json` (scripts)
- `apps/api/.env.example`

---

### Story 6.6.2: Remove PostgreSQL Database Functions
**Status:** Ready for Implementation
**Effort:** 3-4 hours
**Dependencies:** Story 6.6.1

Move PostgreSQL PL/pgSQL functions to application layer.

**Functions to Migrate:**

| PostgreSQL Function | Replacement Strategy |
|---------------------|---------------------|
| `update_updated_at()` | Prisma middleware |
| `get_next_pcb_serial()` | Service method with locking |
| `validate_pcb_serial()` | Zod schema validation |
| `log_inventory_adjustment()` | Service method |
| `get_workflow_current_version()` | Prisma query in service |
| `check_component_stock()` | Service method |

**Tasks:**
1. Create Prisma middleware for automatic `updatedAt` timestamps
2. Implement `PcbService.generateNextSerial()` with atomic increment
3. Add serial format validation to PCB schemas
4. Move inventory logging to `InventoryService`
5. Update workflow version queries to use Prisma
6. Implement stock checking in `ComponentService`

**Acceptance Criteria:**
- [ ] All 6 functions replaced with TypeScript implementations
- [ ] `updatedAt` automatically set on all updates
- [ ] PCB serial generation is atomic and sequential
- [ ] No raw SQL calls to PostgreSQL functions remain
- [ ] Unit tests for all migrated functions

**Files to Create/Modify:**
- `apps/api/src/middleware/prisma.middleware.ts` (new)
- `apps/api/src/services/pcb.service.ts`
- `apps/api/src/services/inventory.service.ts`
- `apps/api/src/services/component.service.ts`
- `apps/api/src/schemas/pcb.schema.ts`

---

### Story 6.6.3: Remove PostgreSQL Triggers
**Status:** Ready for Implementation
**Effort:** 2-3 hours
**Dependencies:** Story 6.6.2

Replace database triggers with Prisma middleware.

**Triggers to Replace:**
- `users_updated_at_trigger`
- `components_updated_at_trigger`
- `pcbs_updated_at_trigger`
- `workflows_updated_at_trigger`
- `straps_updated_at_trigger`
- `orders_updated_at_trigger`

**Tasks:**
1. Implement global Prisma `$use` middleware for `updatedAt`
2. Apply middleware to all update operations
3. Remove trigger SQL files from migrations
4. Verify timestamp behavior in tests

**Acceptance Criteria:**
- [ ] Single Prisma middleware handles all `updatedAt` fields
- [ ] Middleware applied globally to PrismaClient
- [ ] All existing tests pass with new implementation
- [ ] No trigger SQL remains in codebase

**Files to Modify:**
- `apps/api/src/utils/prisma.ts`
- `apps/api/src/prisma/sql/functions-triggers.sql` (delete)

---

### Story 6.6.4: Replace Materialized Views with Cached Queries
**Status:** Ready for Implementation
**Effort:** 4-5 hours
**Dependencies:** Story 6.6.1

Replace PostgreSQL materialized views with application-level cached queries.

**Views to Replace:**

| Materialized View | Replacement |
|-------------------|-------------|
| `low_stock_components` | `ComponentService.getLowStock()` with cache |
| `available_pcbs` | `PcbService.getAvailable()` with cache |
| `active_production` | `StrapService.getActiveProduction()` with cache |

**Tasks:**
1. Implement cached query methods in services
2. Create simple in-memory cache with TTL (5 minutes default)
3. Add cache invalidation on relevant writes
4. Ensure queries perform well on SQLite
5. Add cache metrics logging

**Acceptance Criteria:**
- [ ] All 3 views replaced with service methods
- [ ] Cache automatically invalidates on data changes
- [ ] Query performance acceptable (<100ms for typical datasets)
- [ ] No raw SQL references to materialized views
- [ ] Cache can be disabled for testing

**Files to Create/Modify:**
- `apps/api/src/utils/cache.ts` (new)
- `apps/api/src/services/component.service.ts`
- `apps/api/src/services/pcb.service.ts`
- `apps/api/src/services/strap.service.ts`
- `apps/api/src/prisma/sql/views.sql` (delete)

---

### Story 6.6.5: Update Raw SQL Queries for SQLite
**Status:** Ready for Implementation
**Effort:** 3-4 hours
**Dependencies:** Story 6.6.4

Convert PostgreSQL-specific raw SQL to SQLite-compatible queries.

**Queries to Update:**

| File | Issue | Solution |
|------|-------|----------|
| `pcb.repository.ts` | Calls `get_next_pcb_serial()` | Use service method |
| `inventory.repository.ts` | Queries `low_stock_components` view | Use service method |
| `component.repository.ts` | Field-to-field comparison | Standard Prisma query |
| `strap-search.service.ts` | JSONB `@>` containment | `json_extract()` |
| Test setup files | `SET session_replication_role` | Remove |

**Tasks:**
1. Replace all `$queryRaw` calls with Prisma queries or service methods
2. Update JSONB search to use SQLite `json_extract()`
3. Remove PostgreSQL-specific test setup commands
4. Test all queries against SQLite database
5. Verify search functionality works correctly

**Acceptance Criteria:**
- [ ] No PostgreSQL-specific SQL syntax remains
- [ ] All raw queries use SQLite-compatible syntax
- [ ] JSONB search works with `json_extract()`
- [ ] Integration tests pass against SQLite
- [ ] Search performance acceptable

**Files to Modify:**
- `apps/api/src/repositories/pcb.repository.ts`
- `apps/api/src/repositories/inventory.repository.ts`
- `apps/api/src/repositories/component.repository.ts`
- `apps/api/src/services/strap-search.service.ts`
- `apps/api/tests/setup/globalSetup.ts`
- `apps/api/tests/setup/globalTeardown.ts`
- `apps/api/tests/utils/database-cleanup.ts`

---

### Story 6.6.6: Local Write Queue Implementation
**Status:** Ready for Implementation
**Effort:** 5-6 hours
**Dependencies:** Story 6.6.5

Implement in-memory FIFO queue for local development that mirrors SQS FIFO behavior.

**Components to Create:**

```typescript
interface WriteQueue {
  enqueue(message: WriteMessage): Promise<void>;
  onMessage(handler: (message: WriteMessage) => Promise<void>): void;
}

interface WriteMessage {
  id: string;
  operation: 'create' | 'update' | 'delete';
  entity: string;
  payload: unknown;
  timestamp: Date;
}
```

**Tasks:**
1. Create `LocalWriteQueue` class with in-memory array
2. Implement FIFO ordering with single consumer
3. Add event emitter for message processing
4. Create queue factory (Local vs SQS based on environment)
5. Implement retry logic matching SQS DLQ behavior (3 attempts)
6. Add queue metrics (depth, processing time, errors)

**Acceptance Criteria:**
- [ ] Queue processes messages in FIFO order
- [ ] Only one message processed at a time (serial writes)
- [ ] Failed messages retry up to 3 times
- [ ] Queue interface matches SQS adapter interface
- [ ] Metrics available for monitoring
- [ ] Queue drains gracefully on shutdown

**Files to Create:**
- `apps/api/src/queue/write-queue.interface.ts`
- `apps/api/src/queue/local-write-queue.ts`
- `apps/api/src/queue/sqs-write-queue.ts`
- `apps/api/src/queue/queue-factory.ts`
- `apps/api/src/queue/index.ts`

---

### Story 6.6.7: Local Reader Handler
**Status:** Ready for Implementation
**Effort:** 3-4 hours
**Dependencies:** Story 6.6.6

Create local reader handler that mirrors Lambda Reader behavior.

**Tasks:**
1. Create `LocalReaderHandler` class
2. Implement SQLite caching (already on disk, no download needed)
3. Route GET requests to reader
4. Return JSON responses matching Lambda output format
5. Add cold start simulation (optional, for testing)

**Acceptance Criteria:**
- [ ] All GET requests handled by reader
- [ ] Response format matches Lambda reader
- [ ] SQLite read performance logged
- [ ] Errors handled consistently with Lambda

**Files to Create/Modify:**
- `apps/api/src/handlers/local-reader.ts` (new)
- `apps/api/src/handlers/handler-factory.ts` (new)

---

### Story 6.6.8: Local Writer Handler
**Status:** Ready for Implementation
**Effort:** 4-5 hours
**Dependencies:** Story 6.6.7

Create local writer handler that mirrors Lambda Writer behavior.

**Tasks:**
1. Create `LocalWriterHandler` class
2. Consume messages from LocalWriteQueue
3. Execute write operations against SQLite
4. Trigger WebSocket broadcasts after successful writes
5. Implement error handling matching Lambda behavior
6. Ensure single-threaded processing (concurrency = 1)

**Acceptance Criteria:**
- [ ] Writer processes one message at a time
- [ ] Writes committed to SQLite file
- [ ] WebSocket broadcast triggered after each write
- [ ] Errors logged with same format as Lambda
- [ ] Failed writes handled (retry/DLQ pattern)

**Files to Create:**
- `apps/api/src/handlers/local-writer.ts`

---

### Story 6.6.9: CQRS Route Middleware
**Status:** Ready for Implementation
**Effort:** 3-4 hours
**Dependencies:** Story 6.6.8

Implement Express middleware to route requests through CQRS pattern.

**Routing Logic:**
```
GET /api/*           → LocalReaderHandler → 200 OK
POST /api/v1/auth/*  → Sync handler (bypass queue) → 200 OK
POST|PUT|DELETE /*   → LocalWriteQueue → 202 Accepted
```

**Tasks:**
1. Create CQRS routing middleware
2. Identify sync routes (auth must be synchronous)
3. Return 202 Accepted for queued writes
4. Include `Location` header for created resources
5. Add request tracing (correlate request → queue → write → broadcast)

**Acceptance Criteria:**
- [ ] GET requests return immediately with data
- [ ] Auth routes process synchronously
- [ ] Write requests return 202 Accepted
- [ ] Request ID traceable through entire flow
- [ ] Middleware configurable (can disable for specific routes)

**Files to Create/Modify:**
- `apps/api/src/middleware/cqrs.middleware.ts` (new)
- `apps/api/src/app.ts`
- `apps/api/src/routes/v1/index.ts`

---

### Story 6.6.10: Local WebSocket Adapter
**Status:** Ready for Implementation
**Effort:** 4-5 hours
**Dependencies:** Story 6.6.9

Create WebSocket adapter that simulates API Gateway WebSocket behavior locally.

**Components:**
- `LocalConnectionStore` - In-memory Map mirroring DynamoDB structure
- `LocalWSAdapter` - WebSocket server with API Gateway-like handlers
- Connection lifecycle ($connect, $disconnect, $default)

**Tasks:**
1. Create `LocalConnectionStore` with same interface as DynamoDB adapter
2. Implement `LocalWSAdapter` wrapping native WebSocket or ws library
3. Port $connect, $disconnect, $default handler logic
4. Integrate with `LocalWriterHandler` for broadcasts
5. Support room-based messaging (joinRoom, leaveRoom)

**Acceptance Criteria:**
- [ ] WebSocket connects with JWT validation
- [ ] Connections stored in memory with same structure as DynamoDB
- [ ] Room membership tracked correctly
- [ ] Broadcasts reach all clients in room
- [ ] Disconnection cleans up connection store

**Files to Create:**
- `apps/api/src/websocket/local-connection-store.ts`
- `apps/api/src/websocket/local-ws-adapter.ts`
- `apps/api/src/websocket/connection-store.interface.ts`
- `apps/api/src/websocket/connection-store-factory.ts`

---

### Story 6.6.11: Frontend WebSocket Provider
**Status:** Ready for Implementation
**Effort:** 3-4 hours
**Dependencies:** Story 6.6.10

Update frontend to support both local WebSocket and API Gateway WebSocket.

**Tasks:**
1. Create WebSocket provider abstraction
2. Implement LocalWSProvider (native WebSocket)
3. Implement APIGatewayWSProvider (already exists partially)
4. Update `useKanbanWebSocket` hook to use provider
5. Configure provider selection via environment variable

**Acceptance Criteria:**
- [ ] Frontend connects to local WS in development
- [ ] Frontend connects to API Gateway WS in AWS
- [ ] Same event handling logic for both providers
- [ ] Reconnection logic works for both
- [ ] Provider selected via `VITE_WS_PROVIDER` env var

**Files to Create/Modify:**
- `apps/web/src/websocket/ws-provider.interface.ts` (new)
- `apps/web/src/websocket/local-ws-provider.ts` (new)
- `apps/web/src/websocket/api-gateway-ws-provider.ts` (new)
- `apps/web/src/websocket/ws-provider-factory.ts` (new)
- `apps/web/src/hooks/useKanbanWebSocket.ts`

---

### Story 6.6.12: Docker Compose Update
**Status:** Ready for Implementation
**Effort:** 2-3 hours
**Dependencies:** Story 6.6.11

Update Docker Compose configuration for SQLite + CQRS local development.

**Changes:**
1. Remove PostgreSQL container
2. Remove Redis container (no longer needed)
3. Add SQLite data volume
4. Update API container environment variables
5. Expose WebSocket port separately

**Tasks:**
1. Update `docker-compose.yml` to remove db and redis services
2. Add volume mount for SQLite database file
3. Update environment variables for SQLite
4. Configure WebSocket port (3001)
5. Update startup scripts and health checks
6. Update README with new setup instructions

**Acceptance Criteria:**
- [ ] `docker-compose up` starts web and api only
- [ ] SQLite database persisted in ./data volume
- [ ] API connects to SQLite successfully
- [ ] WebSocket available on separate port
- [ ] No PostgreSQL or Redis dependencies

**Files to Modify:**
- `docker/dev/docker-compose.yml`
- `docker/dev/Dockerfile.api`
- `apps/api/.env.example`
- `README.md`

---

### Story 6.6.13: Test Infrastructure Migration
**Status:** Ready for Implementation
**Effort:** 5-6 hours
**Dependencies:** Story 6.6.12

Update test infrastructure for SQLite and CQRS patterns.

**Areas to Update:**
1. Database setup/teardown (SQLite instead of PostgreSQL)
2. Queue mocking (LocalWriteQueue for integration tests)
3. WebSocket tests (LocalWSAdapter)
4. Remove PostgreSQL-specific test utilities
5. Update CI/CD test configuration

**Tasks:**
1. Update `globalSetup.ts` for SQLite initialization
2. Update `globalTeardown.ts` for SQLite cleanup
3. Rewrite `database-cleanup.ts` for SQLite
4. Add queue test utilities
5. Update WebSocket integration tests
6. Ensure all 100+ tests pass

**Acceptance Criteria:**
- [ ] All unit tests pass with SQLite
- [ ] All integration tests pass with CQRS pattern
- [ ] WebSocket tests use LocalWSAdapter
- [ ] Test database isolated per test run
- [ ] CI pipeline passes with new configuration
- [ ] Coverage maintained at 70%+

**Files to Modify:**
- `apps/api/tests/setup/globalSetup.ts`
- `apps/api/tests/setup/globalTeardown.ts`
- `apps/api/tests/utils/database-cleanup.ts`
- `apps/api/tests/integration/websocket/*.test.ts`
- `apps/api/jest.config.js`
- `.github/workflows/test.yml`

---

### Story 6.6.14: Environment Configuration Unification
**Status:** Ready for Implementation
**Effort:** 2-3 hours
**Dependencies:** Story 6.6.13

Unify environment configuration across all environments.

**Environment Variables:**

```bash
# Database (all environments)
DATABASE_URL=file:./data/strap-db.sqlite  # Local
DATABASE_URL=file:/tmp/strap-db.sqlite    # AWS Lambda

# Storage (infrastructure adapter)
STORAGE_PROVIDER=local|s3
S3_BUCKET_NAME=<bucket>                    # AWS only

# Queue (infrastructure adapter)
QUEUE_PROVIDER=local|sqs
WRITE_QUEUE_URL=<sqs-url>                  # AWS only

# WebSocket (infrastructure adapter)
WEBSOCKET_PROVIDER=local|api-gateway
WEBSOCKET_URL=<api-gw-url>                 # AWS only
CONNECTIONS_STORE=local|dynamodb
CONNECTIONS_TABLE=<table>                  # AWS only

# Auth (only difference between dev and prod)
AUTH_PROVIDER=mock|cognito
COGNITO_USER_POOL_ID=<pool-id>            # Prod only
COGNITO_CLIENT_ID=<client-id>             # Prod only
```

**Tasks:**
1. Create unified config module with provider selection
2. Update SST stacks with consistent env var naming
3. Update Docker environment files
4. Document all environment variables
5. Add validation for required variables per environment

**Acceptance Criteria:**
- [ ] Single config module handles all environments
- [ ] Provider selection based on environment variables
- [ ] Missing required variables throw clear errors
- [ ] Documentation updated with all variables

**Files to Create/Modify:**
- `apps/api/src/utils/config.ts`
- `apps/api/.env.example`
- `stacks/Api.ts`
- `stacks/Writer.ts`
- `stacks/WebSocket.ts`

---

### Story 6.6.15: Documentation Update
**Status:** Ready for Implementation
**Effort:** 4-5 hours
**Dependencies:** Story 6.6.14

Update all architecture documentation to reflect new unified architecture.

**Documents to Update:**
1. `docs/architecture/high-level-architecture.md` - New diagrams
2. `docs/architecture/deployment-architecture.md` - Complete rewrite
3. `docs/architecture/tech-stack.md` - Remove PostgreSQL, add SQLite
4. `docs/architecture/database-schema.md` - SQLite specifics
5. `docs/architecture/backend-architecture.md` - CQRS pattern
6. `docs/prd.md` - Update Epic 6 description
7. `README.md` - New setup instructions

**Tasks:**
1. Create unified architecture diagrams
2. Document CQRS pattern and data flow
3. Update tech stack documentation
4. Document environment parity strategy
5. Update PRD with corrected Epic 6 scope
6. Create troubleshooting guide

**Acceptance Criteria:**
- [ ] All diagrams reflect current architecture
- [ ] No references to PostgreSQL, RDS, ECS, Redis
- [ ] CQRS pattern clearly documented
- [ ] Environment differences clearly stated
- [ ] PRD accurately describes implementation

**Files to Modify:**
- `docs/architecture/high-level-architecture.md`
- `docs/architecture/deployment-architecture.md`
- `docs/architecture/tech-stack.md`
- `docs/architecture/database-schema.md`
- `docs/architecture/backend-architecture.md`
- `docs/prd.md`
- `README.md`

---

### Story 6.6.16: Deployment Verification
**Status:** Ready for Implementation
**Effort:** 3-4 hours
**Dependencies:** Story 6.6.15

Verify complete system works in all environments.

**Verification Checklist:**

**Local Docker:**
- [ ] `docker-compose up` starts successfully
- [ ] API health check responds
- [ ] Create/read/update/delete operations work
- [ ] Write operations return 202 Accepted
- [ ] WebSocket connects and receives broadcasts
- [ ] SQLite database persisted across restarts

**AWS Dev (requires credentials):**
- [ ] `sst deploy --stage dev` succeeds
- [ ] API endpoints respond
- [ ] CQRS flow works (202 → SQS → Writer → Broadcast)
- [ ] WebSocket connects with mock auth
- [ ] SQLite persisted on S3

**AWS Prod (requires credentials):**
- [ ] `sst deploy --stage prod` succeeds
- [ ] Cognito authentication works
- [ ] All functionality matches dev
- [ ] Monitoring dashboard shows metrics
- [ ] Alerts configured correctly

**Tasks:**
1. Create verification scripts
2. Test local environment end-to-end
3. Deploy to AWS dev and verify
4. Deploy to AWS prod and verify
5. Document any issues and resolutions

**Acceptance Criteria:**
- [ ] All environments verified working
- [ ] No regressions from Story 6.5
- [ ] Performance acceptable in all environments
- [ ] Monitoring shows healthy metrics

---

## Technical Reference

### New Dependencies

**apps/api/package.json:**
```json
{
  "dependencies": {
    "ws": "^8.16.0"
  },
  "devDependencies": {
    "@types/ws": "^8.5.10"
  }
}
```

### Removed Dependencies

```json
{
  "removed": {
    "pg": "*",
    "redis": "*",
    "ioredis": "*",
    "socket.io": "*",
    "socket.io-client": "*"
  }
}
```

### File Structure After Migration

```
apps/api/src/
├── handlers/
│   ├── api.ts                    # Lambda API handler (existing)
│   ├── writer.ts                 # Lambda Writer handler (existing)
│   ├── local-reader.ts           # NEW: Local reader handler
│   ├── local-writer.ts           # NEW: Local writer handler
│   └── handler-factory.ts        # NEW: Environment-based handler selection
├── queue/
│   ├── write-queue.interface.ts  # NEW: Queue interface
│   ├── local-write-queue.ts      # NEW: In-memory FIFO queue
│   ├── sqs-write-queue.ts        # NEW: SQS FIFO adapter
│   ├── queue-factory.ts          # NEW: Queue factory
│   └── index.ts                  # NEW: Queue exports
├── websocket/
│   ├── broadcaster.interface.ts  # Existing
│   ├── socket-io-broadcaster.ts  # REMOVE (replaced)
│   ├── api-gateway-broadcaster.ts # Existing
│   ├── noop-broadcaster.ts       # Existing
│   ├── broadcaster-factory.ts    # Update
│   ├── connection-manager.ts     # Existing (DynamoDB)
│   ├── connection-store.interface.ts  # NEW: Store interface
│   ├── local-connection-store.ts # NEW: In-memory store
│   ├── dynamodb-connection-store.ts # NEW: Refactor from connection-manager
│   ├── connection-store-factory.ts # NEW: Store factory
│   ├── local-ws-adapter.ts       # NEW: Local WebSocket server
│   └── handlers/                 # Existing Lambda handlers
├── middleware/
│   ├── cqrs.middleware.ts        # NEW: CQRS routing
│   ├── prisma.middleware.ts      # NEW: Prisma hooks
│   └── ...existing...
├── utils/
│   ├── cache.ts                  # NEW: Simple TTL cache
│   ├── config.ts                 # Update: Unified config
│   └── prisma.ts                 # Update: SQLite + middleware
└── prisma/
    ├── schema.prisma             # Update: SQLite provider
    └── migrations/               # Fresh SQLite migrations
```

---

## Definition of Done

- [ ] All 16 micro-stories (6.6.1 - 6.6.16) completed
- [ ] PostgreSQL completely removed from codebase
- [ ] SQLite used in all environments
- [ ] CQRS pattern works locally with in-memory queue
- [ ] All 100+ tests pass
- [ ] Docker Compose starts with only web + api containers
- [ ] AWS dev deployment works with mock auth
- [ ] AWS prod deployment works with Cognito auth
- [ ] Architecture documentation 100% accurate
- [ ] No regression in Epic 5 functionality

## Rollback Plan

If issues arise:
1. Git revert to pre-6.6 commit
2. PostgreSQL Docker container can be restored
3. Original synchronous write pattern still in git history
4. SST stacks unchanged (AWS infrastructure unaffected)

## Story Points: 21

Total estimated effort across all micro-stories: 55-70 hours

| Story | Effort | Cumulative |
|-------|--------|------------|
| 6.6.1 | 4-6h | 4-6h |
| 6.6.2 | 3-4h | 7-10h |
| 6.6.3 | 2-3h | 9-13h |
| 6.6.4 | 4-5h | 13-18h |
| 6.6.5 | 3-4h | 16-22h |
| 6.6.6 | 5-6h | 21-28h |
| 6.6.7 | 3-4h | 24-32h |
| 6.6.8 | 4-5h | 28-37h |
| 6.6.9 | 3-4h | 31-41h |
| 6.6.10 | 4-5h | 35-46h |
| 6.6.11 | 3-4h | 38-50h |
| 6.6.12 | 2-3h | 40-53h |
| 6.6.13 | 5-6h | 45-59h |
| 6.6.14 | 2-3h | 47-62h |
| 6.6.15 | 4-5h | 51-67h |
| 6.6.16 | 3-4h | 54-71h |

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| SQLite performance issues | Low | Medium | Benchmark early, optimize queries |
| JSONB search slower in SQLite | Medium | Medium | Implement application-level indexing |
| Test migration breaks CI | Medium | High | Run tests locally before merging |
| WebSocket adapter bugs | Medium | Medium | Thorough integration testing |
| Developer confusion during transition | Low | Low | Clear documentation, team communication |

## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-12-07 | 1.0 | Initial story created with 16 micro-stories | Winston (Architect Agent) |
