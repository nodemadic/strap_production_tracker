# Epic 6: Deployment & Operations

**Goal:** Deploy the Strap Production Tracker application to a true serverless AWS infrastructure that scales to zero when idle, minimizing costs for low-traffic usage (5 users, sporadic access) while maintaining data durability and sub-10-second cold start times.

## Architecture Overview

This deployment uses a **SQLite on S3** pattern - an unconventional but well-suited approach for low-traffic applications requiring:
- Near-zero cost when idle
- AWS-only billing (no third-party services)
- Fast warm performance
- Data durability

### Why SQLite on S3?

| Requirement | SQLite on S3 | Neon (external) | RDS Stop/Start |
|-------------|--------------|-----------------|----------------|
| Cost at idle | ~$0/mo | $0 (free tier) | ~$2-3/mo |
| AWS-only billing | ✅ | ❌ | ✅ |
| Cold start | 1-3 seconds | 2-3 seconds | 30-90 seconds |
| Warm latency | <5ms | 20-50ms | 20-50ms |
| Data durability | S3 (11 9's) | Excellent | Excellent |

For 5 users with sporadic usage, SQLite on S3 provides the best balance of cost, performance, and simplicity.

### Critical: Write Serialization via SQS FIFO

SQLite does not support concurrent writes. To guarantee data integrity, **all write operations must be serialized through an SQS FIFO queue**.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    WRITE SERIALIZATION PATTERN                          │
│                                                                         │
│   ┌──────────┐     ┌──────────────┐     ┌──────────────┐     ┌───────┐ │
│   │  API     │────▶│  SQS FIFO    │────▶│  Writer      │────▶│SQLite │ │
│   │  Lambda  │     │  Queue       │     │  Lambda      │     │  S3   │ │
│   │  (Read)  │     │  (1 group)   │     │  (max 1)     │     │       │ │
│   └──────────┘     └──────────────┘     └──────────────┘     └───────┘ │
│        │                                       │                        │
│        │           Reads direct                │                        │
│        └───────────────────────────────────────┘                        │
│                                                                         │
│   Key Configuration:                                                    │
│   • FIFO Queue with single MessageGroupId = "writes"                   │
│   • Writer Lambda reserved concurrency = 1                             │
│   • All mutations (POST/PUT/DELETE) enqueue to FIFO                    │
│   • Reads bypass queue (direct to SQLite)                              │
└─────────────────────────────────────────────────────────────────────────┘
```

**Why This Is Required:**
- SQLite allows only one writer at a time
- Concurrent Lambda invocations could corrupt the database
- FIFO queue guarantees ordered, single-threaded writes
- Single MessageGroupId ensures all writes go through one Lambda instance

**Implementation Notes:**
- API Lambda returns `202 Accepted` for writes (async processing)
- Writer Lambda processes queue, writes to SQLite, syncs to S3
- WebSocket broadcasts occur after successful write
- Client polls or receives WebSocket confirmation of completion

---

## Epic 6.0: Serverless Architecture Foundation

**Goal:** Prepare the codebase for serverless deployment by removing Lambda-incompatible dependencies (bcrypt, Socket.io, Redis) and establishing AWS-native alternatives (Cognito, API Gateway WebSocket).

### Why This Foundation is Required

The current codebase has three blockers preventing Lambda deployment:

| Blocker | Problem | Solution |
|---------|---------|----------|
| **bcrypt** | Native C++ bindings compiled for host OS won't run on Lambda (Amazon Linux) | Replace with AWS Cognito |
| **Socket.io** | Requires persistent server connections incompatible with Lambda's request/response model | Replace with API Gateway WebSocket |
| **Redis** | Adds infrastructure cost and complexity for token storage | Cognito manages tokens natively |

### Sub-Story Dependency Graph

```
6.0.1 WebSocket Abstraction ──┬──────────────────────────► 6.0.4 API Gateway WebSocket ──► 6.0.5 Remove Socket.io
                              │                                                                      │
6.0.2 Cognito Auth ───────────┼──► 6.0.3 Remove Legacy Auth ─────────────────────────────────────────┤
                              │                                                                      │
                              └──────────────────────────────────────────────────────────────────────┼──► 6.0.6 Local Dev Workflow
                                                                                                     │
                                                                                                     ▼
                                                                                              6.0.7 Remove Docker
                                                                                                     │
                                                                                                     ▼
                                                                                              6.0.8 Documentation
```

---

### Story 6.0.1: WebSocket Abstraction Layer

**Priority:** P0 (Critical Path)
**Story Points:** 3
**Risk Level:** Low

As a developer,
I want a WebSocket broadcaster abstraction layer,
so that business logic is decoupled from Socket.io and can be migrated to API Gateway WebSocket without modifying service code.

**Acceptance Criteria:**
1. `WebSocketBroadcaster` interface defines all broadcast methods
2. `SocketIOBroadcaster` wraps existing Socket.io code
3. `NoOpBroadcaster` available for testing/offline mode
4. All 15 event types work through abstraction
5. Zero functional changes to real-time behavior
6. All existing WebSocket tests pass
7. No direct Socket.io imports in service files

**Technical Scope:**

Create:
- `apps/api/src/websocket/broadcaster.interface.ts`
- `apps/api/src/websocket/socket-io-broadcaster.ts`
- `apps/api/src/websocket/noop-broadcaster.ts`

Refactor:
- `strap-websocket.helper.ts`: Accept `WebSocketBroadcaster` instead of `Server`
- All strap services: Use broadcaster interface via dependency injection
- `index.ts`: Initialize broadcaster and inject into services

---

### Story 6.0.2: AWS Cognito Authentication

**Priority:** P0 (Critical Path)
**Story Points:** 5
**Risk Level:** Medium

As a system administrator,
I want authentication handled by AWS Cognito,
so that the application integrates with company SSO and eliminates Lambda-incompatible bcrypt dependency.

**Acceptance Criteria:**
1. `CognitoAuthProvider` fully implements `AuthProvider` interface
2. `USER_PASSWORD_AUTH` flow authenticates users
3. `REFRESH_TOKEN_AUTH` flow refreshes tokens
4. JWT verification uses Cognito JWKS with caching
5. First-time users synced to local SQLite database
6. User roles mapped from Cognito custom attributes
7. All auth integration tests pass
8. Environment variables documented
9. Works with both dev and production Cognito pools

**Technical Scope:**

Create:
- `apps/api/src/middleware/auth/CognitoAuthProvider.ts`

Modify:
- `apps/api/src/middleware/auth/authProviderFactory.ts`

Dependencies to Add:
```json
{
  "@aws-sdk/client-cognito-identity-provider": "^3.x",
  "jwks-rsa": "^3.x"
}
```

**Cognito Configuration:**

| Environment | Pool ID | Purpose |
|-------------|---------|---------|
| Production | `us-east-1_8HPD2lyJL` | Company SSO users |
| Development | (NEW - to be created) | Test users only |

---

### Story 6.0.3: Remove Legacy Auth & Redis

**Priority:** P0 (Critical Path)
**Story Points:** 2
**Risk Level:** Low
**Depends On:** Story 6.0.2

As a developer,
I want legacy authentication code and Redis removed,
so that the codebase has no Lambda-incompatible native dependencies.

**Acceptance Criteria:**
1. `bcrypt` removed from package.json
2. `redis` removed from package.json
3. No imports of bcrypt in codebase
4. No imports of redis in codebase
5. Health check succeeds without Redis
6. `authProviderFactory` only supports 'cognito'
7. All tests pass with Cognito-only auth
8. `npm install` completes without native compilation

**Files to Delete:**
```
apps/api/src/middleware/auth/LocalAuthProvider.ts
apps/api/src/middleware/auth/MockCompanyAuthProvider.ts
apps/api/src/utils/redis.ts
```

**Dependencies to Remove:**
```json
{
  "bcrypt": "^5.1.1",
  "redis": "^4.6.12",
  "@types/bcrypt": "^5.0.2"
}
```

---

### Story 6.0.4: API Gateway WebSocket Implementation

**Priority:** P0 (Critical Path)
**Story Points:** 8
**Risk Level:** High
**Depends On:** Story 6.0.1, Story 6.0.2

As a user,
I want real-time updates via API Gateway WebSocket,
so that the Kanban board updates in real-time in a serverless environment.

**Acceptance Criteria:**
1. SST WebSocket stack deploys successfully
2. DynamoDB connections table created with indexes
3. `$connect` handler validates Cognito token
4. `$disconnect` handler cleans up connections
5. `joinRoom`/`leaveRoom` handlers manage room membership
6. `ApiGatewayBroadcaster` implements `WebSocketBroadcaster`
7. Broadcasting works to all connections in a room
8. Stale connections handled gracefully (410 Gone)
9. Frontend connects to API Gateway WebSocket
10. All 15 event types work through API Gateway
11. WebSocket authentication via Cognito token

**Technical Scope:**

Create:
- `stacks/WebSocket.ts` - SST WebSocket API stack
- `apps/api/src/websocket/api-gateway-broadcaster.ts`
- `apps/api/src/websocket/connection-handler.ts`

Modify:
- `apps/web/src/hooks/useKanbanWebSocket.ts` - Native WebSocket client
- `sst.config.ts` - Include WebSocket stack

Dependencies to Add:
```json
{
  "@aws-sdk/client-apigatewaymanagementapi": "^3.x",
  "@aws-sdk/lib-dynamodb": "^3.x"
}
```

**DynamoDB Connection Schema:**
```
Table: Connections
├── PK: connectionId (string)
├── userId (string)
├── connectedAt (number)
├── ttl (number) - auto-expire after 24 hours
│
├── GSI: byRoom
│   ├── PK: roomId
│   └── SK: connectionId
│
└── GSI: byUser
    ├── PK: userId
    └── SK: connectionId
```

---

### Story 6.0.5: Remove Socket.io

**Priority:** P1 (High)
**Story Points:** 2
**Risk Level:** Low
**Depends On:** Story 6.0.4

As a developer,
I want Socket.io removed from the codebase,
so that only API Gateway WebSocket is used for real-time communication.

**Acceptance Criteria:**
1. `socket.io` removed from apps/api/package.json
2. `socket.io-client` removed from apps/web/package.json
3. No imports of socket.io in codebase
4. `index.ts` doesn't initialize WebSocket server
5. All real-time features work via API Gateway
6. Frontend uses native WebSocket API
7. All integration tests pass

**Files to Delete:**
```
apps/api/src/websocket/server.ts
apps/api/src/websocket/middleware.ts
apps/api/src/websocket/handlers.ts
apps/api/src/websocket/socket-io-broadcaster.ts
```

---

### Story 6.0.6: Local Development Workflow

**Priority:** P1 (High)
**Story Points:** 3
**Risk Level:** Low
**Depends On:** Story 6.0.3, Story 6.0.5

As a developer,
I want to run the application locally without Docker,
so that development is faster and simpler.

**Acceptance Criteria:**
1. `npm run dev` starts API and Web without Docker
2. SQLite database initializes correctly
3. Prisma migrations work with SQLite
4. Hot reload works for API changes
5. Hot reload works for Web changes
6. SST dev mode deploys and connects
7. Environment example file documents all variables
8. Local development guide complete
9. Onboarding takes < 10 minutes

**Technical Scope:**

Create:
- `apps/api/.env.example`
- `docs/architecture/local-development-workflow.md`

Update package.json scripts:
```json
{
  "dev": "concurrently \"npm run dev:api\" \"npm run dev:web\"",
  "dev:api": "npm run -w @strap-tracker/api dev",
  "dev:web": "npm run -w @strap-tracker/web dev",
  "db:init": "npm run -w @strap-tracker/api db:init",
  "db:migrate": "npm run -w @strap-tracker/api migrate:dev",
  "db:seed": "npm run -w @strap-tracker/api db:seed"
}
```

---

### Story 6.0.7: Remove Docker Development Environment

**Priority:** P2 (Medium)
**Story Points:** 1
**Risk Level:** Low
**Depends On:** Story 6.0.6

As a developer,
I want Docker development files archived and removed,
so that the repository reflects the local Node.js development workflow.

**Acceptance Criteria:**
1. Docker dev files archived to separate branch
2. Docker dev files removed from main branch
3. No documentation references Docker for development
4. README updated with local dev instructions
5. CI/CD doesn't depend on Docker dev files

**Files to Delete:**
```
docker/dev/docker-compose.yml
docker/dev/Dockerfile.api
docker/dev/Dockerfile.web
docker/dev/.env.example
docs/architecture/docker-workflow.md
```

**Archive Strategy:**
1. Create `archive/docker-development` branch before deletion
2. Commit deletion to main branch
3. Update all references in documentation

---

### Story 6.0.8: Architecture Documentation Update

**Priority:** P2 (Medium)
**Story Points:** 2
**Risk Level:** Low
**Depends On:** All previous 6.0.x stories

As a developer,
I want architecture documentation updated,
so that it reflects the serverless-first approach.

**Acceptance Criteria:**
1. All architecture docs reflect serverless reality
2. No references to ECS, Fargate for production
3. No references to Docker for development
4. Cognito documented as auth provider
5. API Gateway WebSocket documented
6. SQLite on S3 architecture documented
7. Cost model documented
8. Diagrams updated

**Files to Create:**
- `docs/architecture/serverless-architecture.md`

**Files to Update:**
- `docs/architecture/deployment-architecture.md`
- `docs/architecture/tech-stack.md`
- `docs/architecture/backend-architecture.md`

---

## Story 6.1: Serverless Deployment with SQLite on S3

**Depends On:** Epic 6.0 (all sub-stories complete)

As a system administrator,
I want to deploy the application using serverless architecture with SQLite persisted to S3,
so that I can eliminate server maintenance, achieve near-zero idle costs, and benefit from automatic scaling.

**Acceptance Criteria:**
1. Prisma schema migrated from PostgreSQL to SQLite (see migration guide above)
2. SQLite database persisted to S3 with automatic sync
3. SQS FIFO queue deployed for write serialization
4. Reader Lambda serves Express API via serverless-http (GET requests)
5. Writer Lambda processes FIFO queue (POST/PUT/DELETE requests)
6. Writer Lambda reserved concurrency set to 1
7. Dead Letter Queue (DLQ) configured for failed writes
8. Cold start time < 5 seconds (target: 1-3 seconds)
9. Warm request latency < 100ms
10. Frontend deployed to S3 + CloudFront (using default `*.cloudfront.net` domain)
11. HTTPS enforced via CloudFront
12. GitHub Actions CI/CD pipeline for automated deployments
13. CloudWatch monitoring and alerting configured
14. S3 versioning enabled with 30-day retention
15. Cost alerts configured ($5 warning, $20 limit)

**Technical Implementation:**

```
stacks/
├── Api.ts           # Reader Lambda + API Gateway
├── Writer.ts        # Writer Lambda + SQS FIFO
├── Database.ts      # S3 bucket with versioning
├── WebSocket.ts     # API Gateway WebSocket + DynamoDB
└── Web.ts           # S3 + CloudFront for frontend
```

---

## Story 6.2: Monitoring and Alerting

As an operations administrator,
I want comprehensive monitoring and alerting,
so that I can proactively identify and resolve issues.

**Acceptance Criteria:**
1. CloudWatch dashboard with Lambda metrics (invocations, errors, duration)
2. API Gateway latency and error rate monitoring
3. S3 database sync success tracking
4. Alert routing via SNS (email notifications)
5. Cost anomaly detection enabled
6. Log retention configured (30 days)

---

## Story 6.3: CI/CD Pipeline

As a developer,
I want automated deployment pipelines,
so that releases are consistent and low-risk.

**Acceptance Criteria:**
1. GitHub Actions workflow for automated testing
2. Automated build and SST deployment
3. Staging environment (`--stage dev`)
4. Production deployment with manual approval (`--stage prod`)
5. Database migration handling in pipeline
6. Rollback capability via git SHA deployment
7. Deployment notifications

---

## Infrastructure Summary

### Target Serverless Architecture

```
┌───────────────────────────────────────────────────────────────────────────────────┐
│                         TARGET SERVERLESS ARCHITECTURE                             │
│                                                                                    │
│  ┌──────────────────────────────────────────────────────────────────────────────┐ │
│  │                            CloudFront (*.cloudfront.net)                      │ │
│  │                          CDN + HTTPS termination                              │ │
│  └──────────────────────────────────┬───────────────────────────────────────────┘ │
│                                     │                                              │
│            ┌────────────────────────┼────────────────────────┐                    │
│            │                        │                        │                    │
│            ▼                        ▼                        ▼                    │
│  ┌─────────────────┐    ┌─────────────────────┐    ┌─────────────────┐           │
│  │   S3 Bucket     │    │    API Gateway      │    │  API Gateway    │           │
│  │   (Frontend)    │    │    (REST API)       │    │  (WebSocket)    │           │
│  │                 │    │                     │    └────────┬────────┘           │
│  │  React SPA      │    │  GET ──► Reader λ   │             │                    │
│  │  Static Assets  │    │  POST/PUT/DELETE    │             ▼                    │
│  └─────────────────┘    │         │           │    ┌─────────────────┐           │
│                         │         ▼           │    │  WS Handler λ   │           │
│                         │  ┌─────────────┐    │    │                 │           │
│                         │  │  SQS FIFO   │    │    │  $connect       │           │
│                         │  │  Queue      │    │    │  $disconnect    │           │
│                         │  │  (writes)   │    │    │  joinRoom       │           │
│                         │  └──────┬──────┘    │    └────────┬────────┘           │
│                         └─────────┼───────────┘             │                    │
│                                   │                         │ connections        │
│                                   ▼                         ▼                    │
│                         ┌─────────────────┐       ┌─────────────────┐            │
│                         │  Writer Lambda  │       │    DynamoDB     │            │
│                         │  (concurrency=1)│       │  (Connections)  │            │
│                         │                 │       │                 │            │
│                         │  ┌───────────┐  │       │ connectionId    │            │
│                         │  │  SQLite   │  │       │ roomId          │            │
│  ┌─────────────────┐    │  │  (/tmp)   │  │       │ userId (GSI)    │            │
│  │  Reader Lambda  │◄───┼──┤           │  │       └─────────────────┘            │
│  │  (GET requests) │    │  └─────┬─────┘  │                                      │
│  │                 │    └────────┼────────┘                                      │
│  │  ┌───────────┐  │             │ sync                                          │
│  │  │  SQLite   │  │             ▼                                               │
│  │  │  (/tmp)   │◄─┼────┌─────────────────┐                                      │
│  │  └───────────┘  │    │   S3 Bucket     │                                      │
│  └─────────────────┘    │   (Database)    │                                      │
│         ▲               │                 │                                      │
│         │ download      │ strap-db.sqlite │                                      │
│         └───────────────│ (versioned)     │                                      │
│                         └─────────────────┘                                      │
│                                                                                   │
│  ┌──────────────────────────────────────────────────────────────────────────────┐ │
│  │                          AWS Cognito                                          │ │
│  │                                                                               │ │
│  │  ┌─────────────────────┐         ┌─────────────────────┐                     │ │
│  │  │  Production Pool    │         │  Development Pool   │                     │ │
│  │  │  us-east-1_8HPD2lyJL│         │  (Isolated)         │                     │ │
│  │  │  Company SSO        │         │  Test Users Only    │                     │ │
│  │  └─────────────────────┘         └─────────────────────┘                     │ │
│  └──────────────────────────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────────────────────────┘

Write Flow: Client → API GW → SQS FIFO → Writer λ (concurrency=1) → SQLite → S3
Read Flow:  Client → API GW → Reader λ → SQLite (from /tmp, downloaded from S3)
```

### Cost Comparison

| Deployment Model | Idle Cost | Light Use Cost | Cold Start |
|------------------|-----------|----------------|------------|
| **SQLite on S3 (chosen)** | **~$0/mo** | ~$3/mo | 1-3s |
| EC2 t3.micro (always on) | $8.50/mo | $11/mo | None |
| Neon + Lambda | ~$0.50/mo | ~$3/mo | 2-3s |
| RDS + Lambda (stop/start) | ~$2/mo | ~$5/mo | 30-90s |

### Infrastructure Cost Breakdown

| Component | Service | Est. Cost (Idle) | Est. Cost (Light Use) |
|-----------|---------|------------------|----------------------|
| API | Lambda + API Gateway | $0 | ~$0.50/mo |
| WebSocket | API Gateway WebSocket | $0 | ~$1.00/mo |
| Database | SQLite on S3 | ~$0.001/mo | $0.05/mo |
| Write Queue | SQS FIFO | $0 | ~$0.01/mo |
| Connections | DynamoDB (on-demand) | $0 | ~$0.10/mo |
| Frontend | S3 + CloudFront | $0 | ~$0.50/mo |
| Auth | Cognito | $0 | $0 (< 10k MAU) |
| Monitoring | CloudWatch | $0 | ~$0.50/mo |
| **Total (Idle)** | | **~$0/mo** | |
| **Total (Light Use)** | | | **~$3/mo** |

**Note:** Using CloudFront's default domain (`*.cloudfront.net`) eliminates Route 53 costs. Custom domains add ~$0.50/mo for the hosted zone.

---

## Technical Decisions

### Why SQLite on S3 vs PostgreSQL?

**Pros:**
- True scale-to-zero (no minimum database cost)
- Faster warm queries (no network latency)
- Simpler architecture (no connection pooling needed)
- S3 durability (99.999999999%)

**Cons:**
- Requires schema migration from PostgreSQL
- Less conventional (fewer Stack Overflow answers)
- Write concurrency limitations (not an issue at 5 users)

**Migration Complexity:** Low-Medium - Prisma supports both PostgreSQL and SQLite, but requires specific adjustments:

### Prisma PostgreSQL → SQLite Migration Guide

| Feature | PostgreSQL | SQLite | Migration Action |
|---------|------------|--------|------------------|
| **UUID** | `@default(uuid())` | `@default(uuid())` | ✅ Works (Prisma handles) |
| **Decimal** | `Decimal` | `Decimal` | ⚠️ Stored as TEXT, ensure precision handling |
| **DateTime** | `timestamp` | `TEXT` (ISO8601) | ✅ Automatic conversion |
| **Enum** | Native enum | String validation | ⚠️ Remove `@db.Enum`, add application validation |
| **JSON** | `jsonb` | `TEXT` | ✅ Automatic (stored as string) |
| **Array** | `String[]` | Not supported | 🔴 Use JSON or relation table |
| **@db.Text** | `text` | Not needed | Remove `@db.Text` annotations |

**Required Schema Changes:**

```prisma
// Before (PostgreSQL)
model Component {
  id        String   @id @default(uuid()) @db.Uuid
  price     Decimal  @db.Decimal(10, 2)
  tags      String[]
  status    Status   @default(ACTIVE)
}

enum Status {
  ACTIVE
  INACTIVE
}

// After (SQLite)
model Component {
  id        String   @id @default(uuid())
  price     Decimal
  tags      String   // JSON array stored as string
  status    String   @default("ACTIVE") // Validate in application
}
```

**Migration Steps:**
1. Export PostgreSQL data to JSON
2. Update `schema.prisma` with SQLite-compatible types
3. Run `prisma migrate dev` to create SQLite schema
4. Import data with type transformations
5. Add application-level enum validation

### Why Cognito vs Local Auth?

**Pros:**
- No bcrypt (Lambda-incompatible native dependency)
- No Redis for token storage
- Company SSO integration
- MFA capability (future)
- Breached password detection
- Managed token lifecycle

**Cons:**
- AWS vendor lock-in
- Requires Cognito pool setup
- Slightly more complex local development

### Why API Gateway WebSocket vs Socket.io?

**Pros:**
- Serverless-native (no persistent connections)
- Scales automatically
- Pay per message
- Integrates with Cognito auth

**Cons:**
- More complex setup (DynamoDB for connections)
- Different client API (native WebSocket vs Socket.io)
- No automatic reconnection (must implement in client)

### Why Not Neon?

Neon is technically superior but violates the AWS-only billing requirement. If that constraint relaxes, Neon is the recommended alternative (no migration needed, true serverless PostgreSQL).

---

## Data Protection Strategy

- **Durability:** S3 provides 99.999999999% durability
- **Backup:** S3 versioning enabled (point-in-time recovery)
- **Sync Strategy:** Write-through to S3 on each mutation, async batch sync every 5 seconds
- **Worst Case Data Loss:** 5 seconds (only if Lambda crashes mid-sync)
- **Recovery Point Objective (RPO):** 5 seconds

### Disaster Recovery & Rollback Procedures

#### Scenario 1: SQLite Database Corruption

**Detection:**
- Lambda returns 500 errors with "SQLITE_CORRUPT" or "database disk image is malformed"
- CloudWatch alarm triggers on elevated 5xx error rate

**Recovery Steps:**
```bash
# 1. List available S3 versions
aws s3api list-object-versions \
  --bucket strap-tracker-db \
  --prefix strap-db.sqlite \
  --max-items 10

# 2. Identify last known good version (before corruption)
# Look at LastModified timestamps, find version before incident

# 3. Restore specific version
aws s3api copy-object \
  --bucket strap-tracker-db \
  --copy-source strap-tracker-db/strap-db.sqlite?versionId=<VERSION_ID> \
  --key strap-db.sqlite

# 4. Force Lambda cold start to pick up restored database
aws lambda update-function-configuration \
  --function-name strap-tracker-api \
  --environment "Variables={FORCE_RELOAD=$(date +%s)}"
```

**Data Loss:** Up to 5 seconds of writes before corruption detected.

#### Scenario 2: Bad Deployment (Code Bug)

**Detection:**
- Elevated error rates after deployment
- User reports of incorrect behavior

**Recovery Steps:**
```bash
# 1. Rollback via SST (recommended)
npx sst deploy --stage prod --from <previous-git-sha>

# 2. Alternative: AWS Console
# Lambda → Functions → strap-tracker-api → Versions → Deploy previous version
```

**Data Loss:** None (database unchanged).

#### Scenario 3: Accidental Data Deletion (User Error)

**Detection:**
- User reports missing records
- Check CloudWatch Logs for DELETE operations

**Recovery Steps:**
```bash
# 1. Identify when deletion occurred from logs

# 2. Download database version from before deletion
aws s3api get-object \
  --bucket strap-tracker-db \
  --key strap-db.sqlite \
  --version-id <VERSION_BEFORE_DELETE> \
  ./strap-db-recovery.sqlite

# 3. Extract deleted records using SQLite
sqlite3 strap-db-recovery.sqlite "SELECT * FROM straps WHERE id='<deleted_id>'"

# 4. Re-insert via API or direct SQL (requires manual intervention)
```

#### Scenario 4: Complete S3 Bucket Loss

**Prevention:** Enable S3 Cross-Region Replication to backup bucket.

**Recovery Steps:**
1. Restore from cross-region replica
2. Update Lambda environment to point to restored bucket
3. Redeploy with SST

### Monitoring & Alerting for Recovery

| Alarm | Threshold | Action |
|-------|-----------|--------|
| API 5xx Rate | > 5% for 5 min | Page on-call, investigate logs |
| Lambda Duration | > 10s p99 | Check S3 download, cold start issues |
| S3 Sync Failures | Any | Check Writer Lambda logs |
| SQS DLQ Messages | > 0 | Failed writes need manual review |

### S3 Versioning Configuration

```yaml
# SST Stack configuration
bucket:
  versioning: true
  lifecycleRules:
    - id: cleanup-old-versions
      noncurrentVersionExpiration:
        noncurrentDays: 30  # Keep 30 days of versions
      noncurrentVersionTransitions:
        - storageClass: GLACIER
          transitionAfter: 7 days  # Move old versions to Glacier after 7 days
```

---

## Request Flow

### Cold Start (First Request After Idle)
1. API Gateway receives request → triggers Lambda
2. Lambda cold starts (~500ms)
3. Lambda downloads SQLite DB from S3 to `/tmp` (~100-300ms for 50MB)
4. SQLite opens database (~10ms)
5. Query executes (<5ms)
6. Response returned
7. **Total: 1-3 seconds**

### Warm Request
1. API Gateway receives request → triggers warm Lambda
2. SQLite already loaded in `/tmp`
3. Query executes (<5ms)
4. Response returned
5. **Total: 50-100ms**

### Write Flow (Async via FIFO Queue)
1. Write request (POST/PUT/DELETE) received by API Gateway
2. API Lambda validates request and enqueues to SQS FIFO
3. Client receives `202 Accepted` with operation ID (~50ms)
4. Writer Lambda (single instance) dequeues message
5. SQLite write completes (~1ms)
6. Sync SQLite to S3 (~50-100ms)
7. WebSocket broadcast notifies connected clients
8. Client polls for completion or receives WebSocket confirmation
9. **Total end-to-end: 100-300ms** (user perceives near-instant due to 202 response)

**Note:** For operations requiring immediate confirmation (e.g., login), use synchronous path with optimistic locking.

### WebSocket Flow
1. Client connects to API Gateway WebSocket with Cognito token
2. `$connect` Lambda validates token, stores connectionId in DynamoDB
3. Client sends `joinRoom` message to subscribe to workflow updates
4. When strap event occurs, API Lambda queries DynamoDB for room connections
5. API Lambda POSTs to each connectionId via API Gateway Management API
6. Client receives event via `ws.onmessage`

---

## Dependencies

- All development stories (Epics 1-5) completed
- AWS account with appropriate permissions
- AWS CLI configured locally
- Cognito User Pool configured (production and development)
- Domain name (optional, for custom domain)

---

## Success Metrics

- Application available 99.9% of time
- Cold start < 5 seconds
- Warm response < 100ms
- Monthly cost < $5 (light usage)
- Zero data loss incidents
- Successful deployments via CI/CD
- Real-time updates delivered < 500ms latency
- Authentication via company SSO functional

---

## Open Questions

| # | Question | Options | Status |
|---|----------|---------|--------|
| 1 | Create dedicated Cognito dev pool? | Yes (recommended) / Use prod | Pending |
| 2 | Who creates dev Cognito pool? | Developer / DevOps | Pending |
| 3 | Local dev real-time support? | NoOp / SST dev mode | SST dev recommended |

---

## Files Impact Summary

### Files to Delete (after Epic 6.0)
```
apps/api/src/middleware/auth/LocalAuthProvider.ts
apps/api/src/middleware/auth/MockCompanyAuthProvider.ts
apps/api/src/utils/redis.ts
apps/api/src/websocket/server.ts
apps/api/src/websocket/middleware.ts
apps/api/src/websocket/handlers.ts
docker/dev/docker-compose.yml
docker/dev/Dockerfile.api
docker/dev/Dockerfile.web
docs/architecture/docker-workflow.md
```

### Files to Create
```
# Authentication
apps/api/src/middleware/auth/CognitoAuthProvider.ts

# WebSocket Abstraction
apps/api/src/websocket/broadcaster.interface.ts
apps/api/src/websocket/socket-io-broadcaster.ts
apps/api/src/websocket/noop-broadcaster.ts
apps/api/src/websocket/api-gateway-broadcaster.ts
apps/api/src/websocket/connection-handler.ts

# SST Stacks (Story 6.1)
stacks/Api.ts              # Reader Lambda + API Gateway
stacks/Writer.ts           # Writer Lambda + SQS FIFO + DLQ
stacks/Database.ts         # S3 bucket with versioning
stacks/WebSocket.ts        # API Gateway WebSocket + DynamoDB
stacks/Web.ts              # S3 + CloudFront for frontend

# Writer Lambda Handler
apps/api/src/handlers/writer.ts

# Documentation
docs/architecture/serverless-architecture.md
docs/architecture/local-development-workflow.md
docs/runbooks/disaster-recovery.md
```

### Files to Modify
```
apps/api/src/middleware/auth/authProviderFactory.ts
apps/api/src/services/helpers/strap-websocket.helper.ts
apps/api/src/index.ts
apps/api/package.json
apps/web/src/hooks/useKanbanWebSocket.ts
apps/web/package.json
sst.config.ts
docs/architecture/deployment-architecture.md
docs/architecture/tech-stack.md
docs/architecture/backend-architecture.md
```
