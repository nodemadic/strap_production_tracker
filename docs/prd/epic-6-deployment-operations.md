# Epic 6: Serverless Deployment & Operations

**Goal:** Deploy the Strap Production Tracker as a serverless CQRS architecture with full environment parity across Local Docker, AWS Dev, and AWS Prod. The architecture uses SQLite on S3, SQS FIFO for write serialization, API Gateway WebSocket with DynamoDB for real-time updates, and SST Ion for infrastructure management.

## Architecture Overview

This deployment uses a **SQLite CQRS on S3** pattern - implementing Command Query Responsibility Segregation to handle SQLite's single-writer constraint while achieving serverless scale-to-zero economics.

### Why SQLite CQRS on S3?

| Requirement | SQLite CQRS on S3 | Neon (external) | RDS Stop/Start |
|-------------|-------------------|-----------------|----------------|
| Cost at idle | ~$0.02/mo | $0 (free tier) | ~$2-3/mo |
| AWS-only billing | ✅ | ❌ | ✅ |
| Cold start | 1-3 seconds | 2-3 seconds | 30-90 seconds |
| Warm latency | <5ms (reads) | 20-50ms | 20-50ms |
| Data durability | S3 (11 9's) | Excellent | Excellent |
| Write consistency | FIFO queue | Native | Native |

For 5 users with sporadic usage, SQLite CQRS on S3 provides the best balance of cost, performance, and simplicity.

## Story 6.5: Serverless Infrastructure Migration

As a developer,
I want the serverless infrastructure ported from the integration branch,
so that we have a production-ready AWS deployment.

**Acceptance Criteria:**
1. SST Ion v3 project configured with Pulumi-based infrastructure
2. S3 bucket for SQLite database with versioning and encryption
3. SQS FIFO queue for write serialization with DLQ
4. Writer Lambda with reserved concurrency = 1 for single-writer constraint
5. Reader Lambda for GET requests with SQLite caching
6. API Gateway HTTP v2 for REST endpoints
7. API Gateway WebSocket for real-time connections
8. DynamoDB table for WebSocket connection management
9. CloudFront + S3 for frontend static hosting
10. CloudWatch dashboard, alarms, and SNS notifications
11. AWS Budgets for cost monitoring ($5 warning, $20 limit)

## Story 6.6: SQLite CQRS Full Environment Parity

As a developer,
I want local development to mirror AWS architecture exactly,
so that I can catch CQRS-related issues before deployment.

**Acceptance Criteria:**
1. Prisma schema migrated from PostgreSQL to SQLite
2. PostgreSQL functions/triggers moved to application layer
3. Materialized views replaced with cached service queries
4. Local in-memory FIFO queue mirrors SQS behavior
5. Local Reader/Writer handlers mirror Lambda behavior
6. CQRS middleware returns 202 Accepted for writes
7. Local WebSocket adapter mirrors API Gateway WebSocket
8. Local connection store mirrors DynamoDB structure
9. Docker Compose updated (removed PostgreSQL, Redis)
10. All tests updated for SQLite and CQRS patterns
11. Frontend WebSocket provider abstraction implemented

See `docs/stories/6.6.sqlite-cqrs-full-parity/story.md` for detailed micro-stories.

## Story 6.7: Unit Test Suite Enhancement

As a developer,
I want an AI-optimized unit test suite that builds on the Story 6.6 foundation,
so that I can rapidly validate changes with minimal output noise and maximum parallel execution.

**Note:** Story 6.6 delivered comprehensive CQRS and WebSocket test coverage. Story 6.7 focuses on gap coverage and AI optimization.

**Already Complete from Story 6.6:**
- ✅ CQRS adapter tests (LocalWriteQueue, LocalReader, LocalWriter)
- ✅ WebSocket adapter tests (LocalWSAdapter, LocalConnectionStore)
- ✅ SQLite-compatible test infrastructure
- ✅ 74 API tests, 20 Web tests (including useKanbanWebSocket hook)

**Acceptance Criteria:**
1. Separate Docker Compose file for test worktree (`docker/dev/docker-compose.test-worktree.yml`)
2. Test worktree uses isolated ports (API: 3100, Web: 5273, WS: 3101)
3. Test worktree uses separate SQLite database (`./data/test-strap-db.sqlite`)
4. Test output optimized for AI: minimal verbosity, structured failure reports, no animations
5. Tests run in parallel (Jest workers, Vitest threads)
6. Helper unit tests: strap-validation, strap-formatting, strap-inventory, strap-history, strap-websocket
7. Missing strap service tests: strap-creation, strap-step, strap-scrap, strap-completion, strap-pcb
8. Workflow validation tests: dry-run-execution, consumption-preview, formula-evaluation
9. Workflow sub-controller tests: workflow-crud, workflow-validation, workflow-library, workflow-version
10. Optimistic update rollback pattern tests for kanbanStore
11. WebSocket provider tests (local-ws-provider, ws-provider-factory)
12. All unit tests pass with `npm run test:unit`
13. Code coverage maintained at ≥70%
14. Test execution time <30 seconds for full unit suite

See `docs/stories/6.7.unit-test-suite-rebuild/story.md` for detailed tasks.

## Story 6.3: CI/CD Pipeline

As a developer,
I want automated deployments on git push,
so that we can deploy confidently without manual steps.

**Acceptance Criteria:**
1. GitHub Actions workflow triggers on push to main/develop
2. Pipeline runs lint, type check, and tests before deploy
3. Dev stage deploys on push to develop branch
4. Prod stage deploys on push to main branch with approval
5. SST deploy command handles all infrastructure
6. Deployment outputs posted to PR comments
7. Rollback capability via git revert and SST redeploy

## Story 6.4: Cognito Authentication Integration

As a developer,
I want AWS Cognito authentication for production,
so that we have secure, managed authentication.

**Acceptance Criteria:**
1. CognitoAuthProvider implemented with JWKS validation
2. MockAuthProvider used for local and AWS dev environments
3. AUTH_PROVIDER environment variable toggles between providers
4. WebSocket connections validate JWT on $connect
5. User provisioning syncs Cognito users to local database
6. Role mapping from Cognito custom:role attribute

## Infrastructure Summary

### Serverless CQRS Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         CloudFront                               │
│                    (CDN + HTTPS termination)                     │
└─────────────────────┬───────────────────────────────────────────┘
                      │
        ┌─────────────┴─────────────┐
        ▼                           ▼
┌───────────────┐           ┌───────────────┐
│   S3 Bucket   │           │  API Gateway  │
│   (Frontend)  │           │   HTTP v2     │
│               │           └───────┬───────┘
│  React SPA    │                   │
└───────────────┘         ┌────────┴────────┐
                          ▼                  ▼
                   ┌─────────────┐    ┌─────────────┐
                   │   Reader    │    │ Write Queue │
                   │   Lambda    │    │ (SQS FIFO)  │
                   │             │    └──────┬──────┘
                   │  GET /*     │           │
                   │  POST /auth │           ▼
                   └──────┬──────┘    ┌─────────────┐
                          │           │   Writer    │
                          │           │   Lambda    │
                          │           │             │
                          │           │ Concur = 1  │
                          │           └──────┬──────┘
                          │                  │
                          ▼                  ▼
                   ┌──────────────────────────────┐
                   │        S3 Bucket             │
                   │      (Database)              │
                   │                              │
                   │  strap-db.sqlite             │
                   │  (versioned, encrypted)      │
                   └──────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                   API Gateway WebSocket                          │
├─────────────────────────────────────────────────────────────────┤
│  $connect    → Lambda (JWT validate, store in DynamoDB)         │
│  $disconnect → Lambda (remove from DynamoDB)                    │
│  $default    → Lambda (message routing)                         │
└─────────────────────────────────────────────────────────────────┘
                          │
                          ▼
                   ┌─────────────┐
                   │  DynamoDB   │
                   │ Connections │
                   │             │
                   │ PK: connId  │
                   │ GSI: byRoom │
                   │ TTL: 24h    │
                   └─────────────┘
```

### SST Stack Organization

| Stack | Resources | File |
|-------|-----------|------|
| Database | S3 bucket (SQLite), versioning, encryption | `stacks/Database.ts` |
| Writer | SQS FIFO queue, DLQ, Writer Lambda | `stacks/Writer.ts` |
| Api | API Gateway HTTP v2, Reader Lambda | `stacks/Api.ts` |
| WebSocket | API Gateway WS, connection Lambdas, DynamoDB | `stacks/WebSocket.ts` |
| Web | S3 bucket, CloudFront distribution | `stacks/Web.ts` |
| Monitoring | CloudWatch dashboard, alarms, SNS | `stacks/Monitoring.ts` |

### Cost Estimates

| Component | Service | Est. Cost (Idle) | Est. Cost (Light Use) |
|-----------|---------|------------------|----------------------|
| API | Lambda + API Gateway | $0 | ~$0.50/mo |
| Database | SQLite on S3 | $0.02/mo | $0.05/mo |
| Write Queue | SQS FIFO | $0 | ~$0.10/mo |
| WebSocket | API GW WS + DynamoDB | $0 | ~$0.30/mo |
| Frontend | S3 + CloudFront | $0.50/mo | $1.00/mo |
| Monitoring | CloudWatch | $0 | ~$0.50/mo |
| **Total (Idle)** | | **~$0.52/mo** | |
| **Total (Light Use)** | | | **~$2.45/mo** |

### Cost Comparison

| Deployment Model | Idle Cost | Light Use Cost | Cold Start |
|------------------|-----------|----------------|------------|
| **SQLite CQRS on S3 (chosen)** | ~$0.50/mo | ~$2.50/mo | 1-3s |
| EC2 t3.micro (always on) | $8.50/mo | $11/mo | None |
| Neon + Lambda | ~$0.50/mo | ~$3/mo | 2-3s |
| RDS + Lambda (stop/start) | ~$2/mo | ~$5/mo | 30-90s |

## Request Flows

### Read Flow (Synchronous)
```
1. Client → GET /api/straps
2. API Gateway → Reader Lambda
3. Lambda checks /tmp for cached SQLite
4. If cold start: Download from S3 to /tmp (~100-300ms)
5. Query SQLite (<5ms)
6. Return 200 OK with data

Total Cold: 1-3 seconds
Total Warm: 50-100ms
```

### Write Flow (CQRS - Asynchronous)
```
1. Client → POST /api/straps
2. API Gateway → Reader Lambda
3. Lambda enqueues to SQS FIFO
4. Return 202 Accepted immediately

--- Async ---

5. SQS triggers Writer Lambda (concurrency=1)
6. Writer downloads SQLite from S3 (if cold)
7. Execute write operation
8. Upload SQLite to S3
9. Query DynamoDB for room connections
10. Broadcast update via API Gateway WS

Client receives update via WebSocket
```

### WebSocket Connection Flow
```
1. Client → wss://api/ws?token=JWT
2. API Gateway → $connect Lambda
3. Validate JWT (JWKS for Cognito, secret for Mock)
4. Store connection in DynamoDB
5. Return 200 (connection established)

--- On Disconnect ---

6. API Gateway → $disconnect Lambda
7. Remove connection from DynamoDB
```

## Environment Matrix

| Variable | Local Docker | AWS Dev | AWS Prod |
|----------|-------------|---------|----------|
| `DATABASE_URL` | `file:./data/strap-db.sqlite` | `file:/tmp/strap-db.sqlite` | `file:/tmp/strap-db.sqlite` |
| `STORAGE_PROVIDER` | `local` | `s3` | `s3` |
| `QUEUE_PROVIDER` | `local` | `sqs` | `sqs` |
| `WEBSOCKET_PROVIDER` | `local` | `api-gateway` | `api-gateway` |
| `CONNECTIONS_STORE` | `local` | `dynamodb` | `dynamodb` |
| `AUTH_PROVIDER` | `mock` | `mock` | `cognito` |
| `NODE_ENV` | `development` | `production` | `production` |

## Monitoring & Alerting

### CloudWatch Dashboard

Metrics displayed:
- Lambda invocations and errors (Reader, Writer, WS handlers)
- Lambda duration (p50, p95, p99)
- SQS queue depth and message age
- DLQ message count
- API Gateway requests and latency
- DynamoDB read/write capacity

### Alarms

| Alarm | Threshold | Action |
|-------|-----------|--------|
| Lambda Errors | > 5 in 5 min | SNS → Email |
| DLQ Messages | > 0 | SNS → Email |
| API Latency | > 5s p95 | SNS → Email |
| Writer Duration | > 30s | SNS → Email |
| Budget Warning | 80% of $5 | Email |
| Budget Limit | 100% of $20 | Email |

## Data Protection Strategy

- **Durability:** S3 provides 99.999999999% durability
- **Backup:** S3 versioning enabled (30-day retention)
- **Recovery:** Point-in-time recovery via S3 version restore
- **Encryption:** SSE-S3 at rest, TLS in transit
- **Worst Case Data Loss:** Single write operation (if Lambda crashes after S3 download but before upload)

## Rollback Procedures

### Application Rollback
```bash
git revert HEAD
git push
# GitHub Actions redeploys automatically
```

### Database Rollback
```bash
# List S3 object versions
aws s3api list-object-versions \
  --bucket <bucket-name> \
  --prefix strap-db.sqlite

# Restore specific version
aws s3api copy-object \
  --bucket <bucket-name> \
  --copy-source <bucket-name>/strap-db.sqlite?versionId=<version-id> \
  --key strap-db.sqlite
```

### Infrastructure Rollback
```bash
git checkout <previous-commit>
npx sst deploy --stage <stage>
```

## Dependencies

- All development stories (Epics 1-5) completed
- AWS account with appropriate permissions
- GitHub repository with Actions enabled
- Domain name (optional, for custom domain)

## Success Metrics

- Application available 99.9% of time
- Cold start < 5 seconds
- Warm read response < 100ms
- Write acknowledgment (202) < 200ms
- Monthly cost < $5 (light usage)
- Zero data loss incidents
- Successful deployments via CI/CD

## Related Documentation

- [Deployment Architecture](../architecture/deployment-architecture.md)
- [High-Level Architecture](../architecture/high-level-architecture.md)
- [Tech Stack](../architecture/tech-stack.md)
- [Removed Features](../architecture/removed-features.md)
