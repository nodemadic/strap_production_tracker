# Story 6.5: Serverless Infrastructure Migration

## Overview

This epic-level story encompasses the incremental migration of serverless infrastructure from `integration/serverless-plus-epic5` branch into the `fix/test-suite-failures` branch. Rather than a single large migration, this is broken into discrete micro-stories that can be implemented and validated independently.

## Context

### Background

Two branches diverged significantly during parallel development:

| Branch | Focus | State |
|--------|-------|-------|
| `fix/test-suite-failures` | Business logic, Epic 5 features | **Complete & Tested** |
| `integration/serverless-plus-epic5` | Serverless architecture | **Infrastructure Complete** |

Story 6.3 attempted to port Epic 5 business logic INTO the serverless branch but accumulated significant tech debt. This story takes the **reverse approach**: port the serverless infrastructure INTO the working business logic branch.

### Why This Approach

1. **Business logic is proven** - All Epic 5 features work correctly in `fix/test-suite-failures`
2. **Infrastructure is modular** - SST stacks and Lambda handlers are mostly self-contained
3. **Lower risk** - Adapting infrastructure files is less risky than porting hundreds of business logic files
4. **Clean slate** - No inherited tech debt from failed merge attempt

### Source Branch Infrastructure Summary

The `integration/serverless-plus-epic5` branch contains:

| Component | Technology | Version |
|-----------|------------|---------|
| IaC Framework | SST Ion | v3.17.24 |
| Cloud Provider | Pulumi AWS | v7.12.0 |
| Lambda Runtime | Node.js | 20.x |
| Database | SQLite on S3 | Prisma 6.19.0 |
| WebSocket | API Gateway Native | with DynamoDB connections |
| Authentication | AWS Cognito | with JWKS validation |

### Architecture Pattern (CQRS)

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

---

## Micro-Story Breakdown

The migration is organized into sequential micro-stories, each building on the previous:

### Story 6.5.1: WebSocket Abstraction Layer
**Status:** Ready for Implementation
**Effort:** 3-5 hours
**Dependencies:** None

Port the `WebSocketBroadcaster` interface and implementations from Story 6.0.1:
- `broadcaster.interface.ts` - Interface definition
- `socket-io-broadcaster.ts` - Socket.io implementation (keep for local dev)
- `noop-broadcaster.ts` - No-op for testing
- `broadcaster-factory.ts` - Factory with provider selection

**Acceptance Criteria:**
- [ ] WebSocketBroadcaster interface implemented
- [ ] SocketIOBroadcaster wraps existing Socket.io
- [ ] NoOpBroadcaster available for testing
- [ ] All existing WebSocket tests pass
- [ ] No functional changes to real-time behavior

---

### Story 6.5.2: SST v3 Ion Project Setup
**Status:** Ready for Implementation
**Effort:** 2-3 hours
**Dependencies:** Story 6.5.1

Initialize SST v3 Ion in the project:
- Install SST v3.17.24 and Pulumi dependencies
- Create `sst.config.ts` with basic configuration
- Add `.sst/` to `.gitignore`
- Create `stacks/` directory structure
- Update root `package.json` with SST scripts

**Acceptance Criteria:**
- [ ] `pnpm add -D sst@3.17.24 @pulumi/aws @pulumi/pulumi` succeeds
- [ ] `sst.config.ts` created with app configuration
- [ ] `npx sst version` shows correct version
- [ ] `.sst/` directory ignored by git

---

### Story 6.5.3: Database Stack (S3 for SQLite)
**Status:** Ready for Implementation
**Effort:** 2-3 hours
**Dependencies:** Story 6.5.2

Port the S3 database bucket stack:
- `stacks/Database.ts` - S3 bucket with versioning
- Server-side encryption (AES256)
- Lifecycle rules for version cleanup (30-day expiration)

**Acceptance Criteria:**
- [ ] `stacks/Database.ts` compiles without errors
- [ ] S3 bucket exports name for other stacks
- [ ] Versioning enabled
- [ ] Encryption configured

---

### Story 6.5.4: WebSocket Stack (API Gateway + DynamoDB)
**Status:** Complete
**Effort:** 4-6 hours
**Dependencies:** Story 6.5.3

Port the WebSocket infrastructure:
- `stacks/WebSocket.ts` - DynamoDB connections table + API Gateway WebSocket
- `apps/api/src/websocket/connection-manager.ts` - DynamoDB operations
- `apps/api/src/websocket/handlers/connect.handler.ts` - JWT validation
- `apps/api/src/websocket/handlers/disconnect.handler.ts` - Cleanup
- `apps/api/src/websocket/handlers/default.handler.ts` - Message routing
- `apps/api/src/websocket/api-gateway-broadcaster.ts` - Broadcasting

**Acceptance Criteria:**
- [x] DynamoDB connections table with byRoom/byUser GSIs
- [x] $connect validates Cognito JWT
- [x] $disconnect cleans up connections
- [x] ApiGatewayBroadcaster implements WebSocketBroadcaster interface
- [x] Connection manager handles room membership

**Security Notes:**
- JWT validation via Cognito JWKS
- Token passed via query string (`?token=xxx`) - API Gateway WebSocket limitation
- IAM permissions: dynamodb:PutItem, DeleteItem, Query

---

### Story 6.5.5: Writer Stack (SQS FIFO + Writer Lambda)
**Status:** Ready for Implementation
**Effort:** 4-6 hours
**Dependencies:** Story 6.5.4

Port the write serialization infrastructure:
- `stacks/Writer.ts` - SQS FIFO queue + DLQ + Writer Lambda
- `apps/api/src/handlers/writer.ts` - SQS message processor

**Key Configuration:**
- FIFO queue with single `MessageGroupId = "writes"`
- DLQ with 3 retry attempts
- Writer Lambda with `reservedConcurrentExecutions: 1`
- 60-second timeout for S3 sync

**Acceptance Criteria:**
- [ ] SQS FIFO queue created with DLQ
- [ ] Writer Lambda has reserved concurrency = 1
- [ ] Prisma engine copied to Lambda bundle
- [ ] S3 download/upload cycle implemented
- [ ] WebSocket broadcast after successful write

**Security Notes:**
- IAM permissions: s3:GetObject, s3:PutObject, dynamodb:Query, execute-api:ManageConnections

---

### Story 6.5.6: API Stack (Reader Lambda + API Gateway)
**Status:** Complete
**Effort:** 4-6 hours
**Dependencies:** Story 6.5.5

Port the API infrastructure:
- `stacks/Api.ts` - API Gateway REST + Reader Lambda
- `apps/api/src/handlers/api.ts` - Express wrapper via serverless-http
- Adapt existing Express app for Lambda execution

**Key Features:**
- GET requests served directly from cached SQLite
- POST/PUT/PATCH/DELETE enqueued to SQS FIFO, returns 202 Accepted
- Auth routes (login) processed synchronously
- Prisma query engine bundled for Lambda

**Acceptance Criteria:**
- [x] API Gateway routes to Reader Lambda
- [x] Express app wrapped with serverless-http
- [x] Write operations return 202 Accepted
- [x] Auth routes work synchronously
- [x] Cold start timing logged

**Security Notes:**
- AUTH_PROVIDER: 'cognito' (prod) / 'mock' (dev)
- CORS configured for all origins (restricted via CloudFront in prod)
- IAM permissions: s3:GetObject, s3:PutObject, sqs:SendMessage

---

### Story 6.5.7: Web Stack (CloudFront + S3)
**Status:** Complete
**Effort:** 2-3 hours
**Dependencies:** Story 6.5.6

Port the frontend deployment:
- `stacks/Web.ts` - S3 static site + CloudFront CDN
- Environment variable injection for API/WebSocket URLs
- HTTPS enforcement

**Acceptance Criteria:**
- [x] Frontend builds with Vite
- [x] CloudFront distribution with HTTPS
- [x] Environment variables injected at build time
- [x] Cache invalidation on deployment

---

### Story 6.5.8: Monitoring Stack
**Status:** Complete
**Effort:** 3-4 hours
**Dependencies:** Story 6.5.7

Port the monitoring infrastructure:
- `stacks/Monitoring.ts` - CloudWatch dashboard + alarms
- SNS topic for notifications
- Cost budgets ($5 warning, $20 limit)

**Acceptance Criteria:**
- [x] CloudWatch dashboard with Lambda/SQS metrics
- [x] Alarms for error rates and DLQ messages
- [x] SNS email notifications
- [x] Cost budgets (prod only)

---

### Story 6.5.9: CI/CD Pipeline
**Status:** Complete
**Effort:** 3-4 hours
**Dependencies:** Story 6.5.8

Port the GitHub Actions deployment pipeline:
- `.github/workflows/deploy.yml` - Automated deployments
- Test job (all PRs)
- Deploy-dev job (PR push)
- Deploy-prod job (main push with approval)

**Acceptance Criteria:**
- [x] Tests run on all PRs
- [x] Dev stage deploys on PR push
- [x] Prod stage requires manual approval
- [x] AWS credentials via GitHub Secrets
- [x] Deployment notifications

---

### Story 6.5.10: Deployment Verification & Documentation
**Status:** In Progress
**Effort:** 2-3 hours
**Dependencies:** Story 6.5.9

Final verification and documentation:
- Deploy to dev stage
- Verify all endpoints work
- Update architecture documentation
- Create runbooks

**Acceptance Criteria:**
- [ ] `sst deploy --stage dev` succeeds (blocked - requires AWS credentials)
- [ ] API health check responds (blocked - requires AWS credentials)
- [ ] WebSocket connects and receives updates (blocked - requires AWS credentials)
- [ ] S3 SQLite persistence verified (blocked - requires AWS credentials)
- [x] Architecture docs updated
- [x] README updated with deployment instructions
- [x] Docker dev environment verified working

---

## Technical Reference

### Dependencies to Install

**Root package.json (devDependencies):**
```json
{
  "sst": "^3.17.24",
  "@pulumi/aws": "^7.12.0",
  "@pulumi/pulumi": "^3.210.0"
}
```

**apps/api/package.json (dependencies):**
```json
{
  "@aws-sdk/client-apigatewaymanagementapi": "^3.943.0",
  "@aws-sdk/client-dynamodb": "^3.943.0",
  "@aws-sdk/client-s3": "^3.943.0",
  "@aws-sdk/client-sqs": "^3.943.0",
  "@aws-sdk/lib-dynamodb": "^3.943.0",
  "serverless-http": "^3.2.0",
  "jwks-rsa": "^3.1.0"
}
```

**apps/api/package.json (devDependencies):**
```json
{
  "@types/aws-lambda": "^8.10.159"
}
```

### Environment Variables

```bash
# Database
DATABASE_URL=file:/tmp/strap-db.sqlite
S3_BUCKET_NAME=<from Database stack>
S3_DATABASE_KEY=strap-db.sqlite

# SQS
WRITE_QUEUE_URL=<from Writer stack>

# WebSocket
WEBSOCKET_PROVIDER=api-gateway
WEBSOCKET_URL=<from WebSocket stack>
CONNECTIONS_TABLE=<from WebSocket stack>

# Authentication
AUTH_PROVIDER=cognito  # or 'mock' for dev
COGNITO_USER_POOL_ID=us-east-1_8HPD2lyJL
COGNITO_CLIENT_ID=<from Cognito>
COGNITO_REGION=us-east-1

# Prisma
PRISMA_QUERY_ENGINE_LIBRARY=/var/task/node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node
```

### IAM Permissions Summary

| Lambda | Permissions |
|--------|-------------|
| Reader | s3:GetObject, s3:PutObject (for auth sync), sqs:SendMessage |
| Writer | s3:GetObject, s3:PutObject, dynamodb:Query, execute-api:ManageConnections, sqs:ReceiveMessage, sqs:DeleteMessage |
| $connect | dynamodb:PutItem |
| $disconnect | dynamodb:DeleteItem, dynamodb:Query |
| $default | dynamodb:UpdateItem, dynamodb:GetItem |

### Files to Port (Complete List)

| Source (integration branch) | Target |
|-----------------------------|--------|
| `sst.config.ts` | `sst.config.ts` |
| `stacks/Database.ts` | `stacks/Database.ts` |
| `stacks/Writer.ts` | `stacks/Writer.ts` |
| `stacks/Api.ts` | `stacks/Api.ts` |
| `stacks/WebSocket.ts` | `stacks/WebSocket.ts` |
| `stacks/Web.ts` | `stacks/Web.ts` |
| `stacks/Monitoring.ts` | `stacks/Monitoring.ts` |
| `apps/api/src/handlers/api.ts` | `apps/api/src/handlers/api.ts` |
| `apps/api/src/handlers/writer.ts` | `apps/api/src/handlers/writer.ts` |
| `apps/api/src/websocket/broadcaster.interface.ts` | `apps/api/src/websocket/broadcaster.interface.ts` |
| `apps/api/src/websocket/socket-io-broadcaster.ts` | `apps/api/src/websocket/socket-io-broadcaster.ts` |
| `apps/api/src/websocket/noop-broadcaster.ts` | `apps/api/src/websocket/noop-broadcaster.ts` |
| `apps/api/src/websocket/api-gateway-broadcaster.ts` | `apps/api/src/websocket/api-gateway-broadcaster.ts` |
| `apps/api/src/websocket/broadcaster-factory.ts` | `apps/api/src/websocket/broadcaster-factory.ts` |
| `apps/api/src/websocket/connection-manager.ts` | `apps/api/src/websocket/connection-manager.ts` |
| `apps/api/src/websocket/handlers/connect.handler.ts` | `apps/api/src/websocket/handlers/connect.handler.ts` |
| `apps/api/src/websocket/handlers/disconnect.handler.ts` | `apps/api/src/websocket/handlers/disconnect.handler.ts` |
| `apps/api/src/websocket/handlers/default.handler.ts` | `apps/api/src/websocket/handlers/default.handler.ts` |
| `apps/api/src/websocket/index.ts` | `apps/api/src/websocket/index.ts` |

---

## Definition of Done

- [ ] All micro-stories (6.5.1 - 6.5.10) completed
- [ ] Existing test suite passes
- [ ] `sst deploy --stage dev` succeeds
- [ ] Manual smoke test of deployed application
- [ ] Architecture documentation updated
- [ ] No regression in existing Epic 5 functionality
- [ ] Docker development environment still works for local dev

## Rollback Plan

If issues arise:
1. Infrastructure is in separate files - can be removed without affecting business logic
2. Original Socket.io WebSocket implementation remains as fallback
3. Git revert to pre-migration commit

## Story Points: 13

Total estimated effort across all micro-stories: 30-45 hours
- 6.5.1: 3-5 hours
- 6.5.2: 2-3 hours
- 6.5.3: 2-3 hours
- 6.5.4: 4-6 hours
- 6.5.5: 4-6 hours
- 6.5.6: 4-6 hours
- 6.5.7: 2-3 hours
- 6.5.8: 3-4 hours
- 6.5.9: 3-4 hours
- 6.5.10: 2-3 hours

## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2024-12-06 | 1.0 | Initial story created | PM Agent |
| 2024-12-06 | 2.0 | Restructured as micro-story series based on integration branch analysis | Sarah (PO Agent) |
| 2025-12-06 | 2.1 | Completed Story 6.5.4 - WebSocket Stack with DynamoDB connections table, Lambda handlers, and API Gateway broadcaster | Dev Agent (James) |
| 2025-12-06 | 2.2 | Completed Story 6.5.6 - API Stack with API Gateway REST API, Reader Lambda, serverless-http Express wrapper, and SQS write enqueueing | Dev Agent (James) |
| 2025-12-06 | 2.3 | Completed Story 6.5.7 - Web Stack with CloudFront + S3 Static Site, environment variable injection | Dev Agent (James) |
| 2025-12-06 | 2.4 | Completed Story 6.5.8 - Monitoring Stack with CloudWatch dashboard, Lambda/SQS alarms, SNS notifications, and cost budgets | Dev Agent (James) |
| 2025-12-06 | 2.5 | Completed Story 6.5.9 - CI/CD Pipeline with GitHub Actions deploy.yml ported from integration branch (pnpm, Prisma generate, type checking, test env vars, PR deployment comments) | Dev Agent (James) |
| 2025-12-06 | 2.6 | Story 6.5.10 In Progress - Completed documentation tasks (10.5, 10.6, 10.7), fixed broadcaster-factory for Docker compatibility, tasks 10.1-10.4 blocked pending AWS credentials | Dev Agent (James) |
