# Story 6.6 Tasks Checklist

## 6.6.1: Prisma Schema Migration (PostgreSQL → SQLite)

- [ ] Update `schema.prisma` provider from `postgresql` to `sqlite`
- [ ] Change `DATABASE_URL` format to SQLite connection string
- [ ] Convert `Decimal` fields to `Float`
- [ ] Remove `@db.VarChar(n)` annotations
- [ ] Verify Json columns work correctly
- [ ] Remove PostgreSQL-specific annotations
- [ ] Delete existing PostgreSQL migrations
- [ ] Create fresh SQLite migration
- [ ] Update Prisma generation scripts in package.json
- [ ] Verify `npx prisma generate` succeeds
- [ ] Verify `npx prisma migrate dev` creates database
- [ ] Test all 18 models created correctly
- [ ] Verify foreign key relationships work

## 6.6.2: Remove PostgreSQL Database Functions

- [ ] Create `apps/api/src/middleware/prisma.middleware.ts`
- [ ] Implement `updatedAt` middleware for all models
- [ ] Move `get_next_pcb_serial()` to `PcbService.generateNextSerial()`
- [ ] Implement atomic serial increment (file lock or in-memory)
- [ ] Move `validate_pcb_serial()` to Zod schema
- [ ] Move `log_inventory_adjustment()` to `InventoryService`
- [ ] Convert `get_workflow_current_version()` to Prisma query
- [ ] Move `check_component_stock()` to `ComponentService`
- [ ] Add unit tests for all migrated functions
- [ ] Remove references to PostgreSQL functions in code

## 6.6.3: Remove PostgreSQL Triggers

- [ ] Verify Prisma middleware handles all `updatedAt` updates
- [ ] Test middleware on User model
- [ ] Test middleware on Component model
- [ ] Test middleware on PCB model
- [ ] Test middleware on Workflow model
- [ ] Test middleware on Strap model
- [ ] Test middleware on Order model
- [ ] Delete `apps/api/src/prisma/sql/functions-triggers.sql`
- [ ] Remove trigger references from migrations
- [ ] Verify existing tests still pass

## 6.6.4: Replace Materialized Views with Cached Queries

- [ ] Create `apps/api/src/utils/cache.ts` with TTL cache
- [ ] Implement `ComponentService.getLowStock()` with caching
- [ ] Implement `PcbService.getAvailable()` with caching
- [ ] Implement `StrapService.getActiveProduction()` with caching
- [ ] Add cache invalidation hooks
- [ ] Configure cache TTL (default 5 minutes)
- [ ] Add cache bypass for testing
- [ ] Benchmark query performance
- [ ] Delete `apps/api/src/prisma/sql/views.sql`
- [ ] Add unit tests for cached queries

## 6.6.5: Update Raw SQL Queries for SQLite

- [ ] Update `pcb.repository.ts` - remove function call
- [ ] Update `inventory.repository.ts` - remove view reference
- [ ] Update `component.repository.ts` - use Prisma query
- [ ] Update `strap-search.service.ts` - use `json_extract()`
- [ ] Test JSONB containment queries with SQLite
- [ ] Remove `SET session_replication_role` from tests
- [ ] Update `globalSetup.ts` for SQLite
- [ ] Update `globalTeardown.ts` for SQLite
- [ ] Update `database-cleanup.ts` for SQLite
- [ ] Run integration tests against SQLite
- [ ] Verify search functionality works

## 6.6.6: Local Write Queue Implementation

- [ ] Create `apps/api/src/queue/write-queue.interface.ts`
- [ ] Create `apps/api/src/queue/local-write-queue.ts`
- [ ] Implement FIFO ordering with array
- [ ] Implement single-consumer pattern
- [ ] Add EventEmitter for message notification
- [ ] Implement 3-retry logic for failed messages
- [ ] Create `apps/api/src/queue/sqs-write-queue.ts` adapter
- [ ] Create `apps/api/src/queue/queue-factory.ts`
- [ ] Add queue metrics (depth, latency, errors)
- [ ] Implement graceful shutdown
- [ ] Add unit tests for LocalWriteQueue
- [ ] Add unit tests for queue factory

## 6.6.7: Local Reader Handler

- [ ] Create `apps/api/src/handlers/local-reader.ts`
- [ ] Implement SQLite read operations
- [ ] Match response format to Lambda handler
- [ ] Add performance logging
- [ ] Create `apps/api/src/handlers/handler-factory.ts`
- [ ] Implement environment-based handler selection
- [ ] Add error handling matching Lambda behavior
- [ ] Add unit tests for LocalReaderHandler

## 6.6.8: Local Writer Handler

- [ ] Create `apps/api/src/handlers/local-writer.ts`
- [ ] Connect to LocalWriteQueue consumer
- [ ] Implement write operations against SQLite
- [ ] Add WebSocket broadcast after writes
- [ ] Ensure single-threaded processing
- [ ] Add error handling and logging
- [ ] Implement retry logic for failed writes
- [ ] Add unit tests for LocalWriterHandler
- [ ] Integration test: queue → writer → database

## 6.6.9: CQRS Route Middleware

- [ ] Create `apps/api/src/middleware/cqrs.middleware.ts`
- [ ] Route GET requests to reader handler
- [ ] Route auth routes to sync handler
- [ ] Route write requests to queue with 202 response
- [ ] Add `Location` header for created resources
- [ ] Add request ID for tracing
- [ ] Configure bypass for specific routes
- [ ] Update `apps/api/src/app.ts` to use middleware
- [ ] Update route definitions
- [ ] Add integration tests for CQRS flow

## 6.6.10: Local WebSocket Adapter

- [ ] Create `apps/api/src/websocket/connection-store.interface.ts`
- [ ] Create `apps/api/src/websocket/local-connection-store.ts`
- [ ] Implement in-memory Map for connections
- [ ] Mirror DynamoDB structure (connectionId, userId, rooms)
- [ ] Create `apps/api/src/websocket/local-ws-adapter.ts`
- [ ] Implement $connect handler (JWT validation)
- [ ] Implement $disconnect handler (cleanup)
- [ ] Implement $default handler (room management)
- [ ] Create `apps/api/src/websocket/connection-store-factory.ts`
- [ ] Integrate with LocalWriterHandler for broadcasts
- [ ] Add unit tests for connection store
- [ ] Add integration tests for WebSocket flow

## 6.6.11: Frontend WebSocket Provider

- [ ] Create `apps/web/src/websocket/ws-provider.interface.ts`
- [ ] Create `apps/web/src/websocket/local-ws-provider.ts`
- [ ] Create `apps/web/src/websocket/api-gateway-ws-provider.ts`
- [ ] Create `apps/web/src/websocket/ws-provider-factory.ts`
- [ ] Update `useKanbanWebSocket.ts` to use provider
- [ ] Add `VITE_WS_PROVIDER` environment variable
- [ ] Implement reconnection logic for both providers
- [ ] Test local WebSocket connection
- [ ] Test room joining/leaving
- [ ] Test broadcast receiving

## 6.6.12: Docker Compose Update

- [ ] Remove PostgreSQL service from docker-compose.yml
- [ ] Remove Redis service from docker-compose.yml
- [ ] Add SQLite data volume mount
- [ ] Update API environment variables
- [ ] Configure WebSocket port (3001)
- [ ] Update Dockerfile.api for SQLite dependencies
- [ ] Update health check for API container
- [ ] Test `docker-compose up`
- [ ] Verify SQLite database persistence
- [ ] Update README with new setup instructions

## 6.6.13: Test Infrastructure Migration

- [ ] Update `globalSetup.ts` for SQLite initialization
- [ ] Update `globalTeardown.ts` for SQLite cleanup
- [ ] Rewrite `database-cleanup.ts` for SQLite
- [ ] Create queue test utilities
- [ ] Update WebSocket tests for LocalWSAdapter
- [ ] Run all unit tests
- [ ] Run all integration tests
- [ ] Fix any failing tests
- [ ] Verify test isolation (each test gets clean state)
- [ ] Update CI configuration
- [ ] Verify 70%+ coverage maintained

## 6.6.14: Environment Configuration Unification

- [ ] Update `apps/api/src/utils/config.ts`
- [ ] Add STORAGE_PROVIDER config
- [ ] Add QUEUE_PROVIDER config
- [ ] Add WEBSOCKET_PROVIDER config
- [ ] Add CONNECTIONS_STORE config
- [ ] Add validation for required variables
- [ ] Update SST stacks with new env var names
- [ ] Update Docker environment files
- [ ] Document all environment variables
- [ ] Test config in all environments

## 6.6.15: Documentation Update

- [ ] Update `docs/architecture/high-level-architecture.md`
- [ ] Update `docs/architecture/deployment-architecture.md`
- [ ] Update `docs/architecture/tech-stack.md`
- [ ] Update `docs/architecture/database-schema.md`
- [ ] Update `docs/architecture/backend-architecture.md`
- [ ] Create new architecture diagrams
- [ ] Document CQRS pattern and data flow
- [ ] Update `docs/prd.md` Epic 6 description
- [ ] Update `README.md` setup instructions
- [ ] Create troubleshooting guide
- [ ] Review all docs for PostgreSQL/RDS/Redis references

## 6.6.16: Deployment Verification

### Local Docker
- [ ] `docker-compose up` starts successfully
- [ ] API health check responds at /api/v1/health
- [ ] Create operation returns 202 Accepted
- [ ] Read operation returns data
- [ ] Update operation returns 202 Accepted
- [ ] Delete operation returns 202 Accepted
- [ ] WebSocket connects successfully
- [ ] WebSocket receives broadcast after write
- [ ] SQLite database persists across container restart

### AWS Dev (requires credentials)
- [ ] `sst deploy --stage dev` succeeds
- [ ] API health check responds
- [ ] CRUD operations work correctly
- [ ] 202 → SQS → Writer → Broadcast flow works
- [ ] WebSocket connects with mock auth
- [ ] SQLite persisted on S3
- [ ] Verify S3 versioning working

### AWS Prod (requires credentials)
- [ ] `sst deploy --stage prod` succeeds
- [ ] Cognito authentication works
- [ ] All functionality matches dev
- [ ] CloudWatch dashboard shows metrics
- [ ] Alarms configured correctly
- [ ] Budget alerts configured

### Final Verification
- [ ] No regressions from Epic 5 features
- [ ] Performance acceptable in all environments
- [ ] All documentation accurate
- [ ] Team walkthrough completed
