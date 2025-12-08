# Removed Features & Technologies

> **Purpose:** This document tracks technologies, patterns, and features that were removed during the migration to the SQLite CQRS serverless architecture. Use this document when auditing the codebase for obsolete code, unused dependencies, or legacy patterns.

**Last Updated:** 2025-12-07
**Related Migration:** Story 6.5 (Serverless Infrastructure) & Story 6.6 (SQLite CQRS Full Parity)

---

## Summary of Architectural Changes

| Before | After | Reason |
|--------|-------|--------|
| PostgreSQL on RDS | SQLite on S3 | Serverless-compatible, zero idle cost |
| ECS Fargate | Lambda Functions | Scale-to-zero, cost optimization |
| Redis | DynamoDB | Managed, serverless connection store |
| Socket.io | API Gateway WebSocket + native ws | Serverless-compatible |
| AWS CDK | SST Ion (Pulumi-based) | Better DX, serverless-first |
| Bull/BullMQ | SQS FIFO Queue | Managed, serverless |
| Direct writes | CQRS with write queue | SQLite single-writer constraint |

---

## Removed Technologies

### 1. PostgreSQL

**Status:** ❌ Removed
**Replaced By:** SQLite

**Code to Remove:**
```
# Dependencies to remove from package.json
- pg
- @types/pg
- pg-pool

# Environment variables no longer needed
- POSTGRES_HOST
- POSTGRES_PORT
- POSTGRES_USER
- POSTGRES_PASSWORD
- POSTGRES_DB
- DATABASE_URL (if PostgreSQL format: postgresql://...)

# Files/patterns to audit
- Any `CREATE EXTENSION` statements
- Any `CREATE TYPE ... AS ENUM` statements
- Any `LANGUAGE plpgsql` functions
- Any PostgreSQL-specific query syntax
- Connection pooling code (pg-pool)
- Raw SQL with PostgreSQL-specific features
```

**Prisma Changes:**
```prisma
// OLD (PostgreSQL)
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// NEW (SQLite)
datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")  // file:./data/strap-db.sqlite
}
```

**PostgreSQL Features Moved to Application Layer:**
| PostgreSQL Feature | Application Layer Replacement |
|--------------------|------------------------------|
| `uuid_generate_v4()` | `crypto.randomUUID()` or `uuid` package |
| ENUM types | String fields with Zod validation |
| Triggers (`updated_at`) | Prisma middleware or service layer |
| Views | Cached service queries |
| `FOR UPDATE` row locking | Application-level optimistic locking |
| Stored procedures | Service layer functions |

---

### 2. Redis

**Status:** ❌ Removed
**Replaced By:** DynamoDB (for connections), In-memory (for local dev)

**Code to Remove:**
```
# Dependencies to remove from package.json
- redis
- ioredis
- @types/redis
- connect-redis (session store)

# Environment variables no longer needed
- REDIS_HOST
- REDIS_PORT
- REDIS_PASSWORD
- REDIS_URL

# Files/patterns to audit
- Redis client initialization
- Session storage with Redis
- Cache implementations using Redis
- Pub/sub patterns with Redis
- Rate limiting with Redis
- Refresh token storage in Redis
```

**Redis Use Cases & Replacements:**
| Redis Use Case | New Implementation |
|----------------|-------------------|
| WebSocket connections | DynamoDB (AWS) / In-memory Map (local) |
| Session storage | JWT stateless (no server-side sessions) |
| Refresh tokens | Database table or JWT-based |
| Cache | Lambda memory / CloudFront |
| Pub/sub for real-time | WebSocket broadcasts |
| Rate limiting | API Gateway throttling |

---

### 3. Bull/BullMQ (Job Queue)

**Status:** ❌ Removed
**Replaced By:** SQS FIFO Queue

**Code to Remove:**
```
# Dependencies to remove from package.json
- bull
- bullmq
- @types/bull

# Files/patterns to audit
- Bull queue initialization
- Job processors
- Queue event handlers
- Bull dashboard/arena
- Delayed job scheduling
- Job retry logic (now handled by SQS DLQ)
```

**Bull to SQS Migration:**
| Bull Pattern | SQS FIFO Equivalent |
|--------------|---------------------|
| `queue.add(data)` | `sqs.sendMessage()` with MessageGroupId |
| `queue.process(handler)` | Lambda triggered by SQS |
| Job retries | SQS redrive policy + DLQ |
| Delayed jobs | SQS DelaySeconds or EventBridge |
| Job progress | Not applicable (Lambda is synchronous) |

---

### 4. Socket.io

**Status:** ❌ Removed
**Replaced By:** Native WebSocket (`ws` package) + API Gateway WebSocket

**Code to Remove:**
```
# Dependencies to remove from package.json
- socket.io
- socket.io-client
- @types/socket.io
- socket.io-redis (adapter)

# Files/patterns to audit
- Socket.io server initialization
- Socket.io namespaces
- Socket.io rooms
- Socket.io middleware
- Socket.io acknowledgements
- Client-side socket.io-client usage
```

**Socket.io to WebSocket Migration:**
| Socket.io Feature | New Implementation |
|-------------------|-------------------|
| Namespaces | URL paths or message types |
| Rooms | DynamoDB GSI queries by room |
| Auto-reconnection | Client-side reconnection logic |
| Acknowledgements | Request-response pattern over WS |
| Binary support | Native WebSocket binary frames |
| Middleware | Lambda authorizer ($connect) |

---

### 5. AWS CDK

**Status:** ❌ Removed
**Replaced By:** SST Ion (Pulumi-based)

**Code to Remove:**
```
# Dependencies to remove from package.json
- aws-cdk-lib
- @aws-cdk/*
- constructs

# Files to remove
- cdk.json
- cdk.context.json
- /cdk/ or /infrastructure/ directories with CDK code
- Any *.stack.ts files using CDK constructs

# Environment variables no longer needed
- CDK_DEFAULT_ACCOUNT
- CDK_DEFAULT_REGION
```

**CDK to SST Migration:**
| CDK Pattern | SST Ion Equivalent |
|-------------|-------------------|
| `new Stack()` | `sst.config.ts` |
| `new lambda.Function()` | `new sst.aws.Function()` |
| `new apigateway.RestApi()` | `new sst.aws.ApiGatewayV2()` |
| `cdk deploy` | `npx sst deploy` |
| `cdk synth` | `npx sst diff` |

---

### 6. ECS Fargate

**Status:** ❌ Removed
**Replaced By:** Lambda Functions

**Code to Remove:**
```
# Files to remove
- Dockerfile.prod (production containers)
- docker-compose.prod.yml
- ECS task definitions
- ECR repository configurations
- ALB/target group configurations

# Patterns to audit
- Long-running server processes
- Container health checks (replace with Lambda health)
- Container environment variables (replace with SST secrets)
- Auto-scaling configurations
```

---

### 7. Direct Database Writes

**Status:** ❌ Removed (for mutations)
**Replaced By:** CQRS pattern with SQS FIFO queue

**Code to Remove:**
```
# Patterns to audit
- Direct Prisma writes in API handlers (POST/PUT/DELETE)
- Synchronous write responses with full data
- Transaction patterns assuming immediate consistency

# Old pattern (REMOVE)
router.post('/straps', async (req, res) => {
  const strap = await prisma.strap.create({ data: req.body });
  res.status(201).json(strap);  // ❌ Synchronous response
});

# New pattern (CQRS)
router.post('/straps', async (req, res) => {
  await writeQueue.enqueue({ type: 'CREATE_STRAP', data: req.body });
  res.status(202).json({ message: 'Accepted' });  // ✅ Async response
});
```

---

## Removed Docker Services

### Local Development Docker Compose Changes

**Removed Services:**
```yaml
# REMOVED from docker-compose.yml
services:
  db:
    image: postgres:15
    ports:
      - "5432:5432"
    # ... PostgreSQL configuration

  redis:
    image: redis:7.2-alpine
    ports:
      - "6379:6379"
    # ... Redis configuration
```

**Current Services:**
```yaml
# CURRENT docker-compose.yml
services:
  api:
    # Express API with SQLite
    volumes:
      - ./data:/app/data  # SQLite persistence
    environment:
      - DATABASE_URL=file:./data/strap-db.sqlite
      - STORAGE_PROVIDER=local
      - QUEUE_PROVIDER=local
      - WEBSOCKET_PROVIDER=local
      - CONNECTIONS_STORE=local

  web:
    # React frontend with Vite
```

---

## Removed Environment Variables

| Variable | Was Used For | Status |
|----------|--------------|--------|
| `POSTGRES_HOST` | PostgreSQL connection | ❌ Remove |
| `POSTGRES_PORT` | PostgreSQL connection | ❌ Remove |
| `POSTGRES_USER` | PostgreSQL auth | ❌ Remove |
| `POSTGRES_PASSWORD` | PostgreSQL auth | ❌ Remove |
| `POSTGRES_DB` | PostgreSQL database name | ❌ Remove |
| `REDIS_HOST` | Redis connection | ❌ Remove |
| `REDIS_PORT` | Redis connection | ❌ Remove |
| `REDIS_PASSWORD` | Redis auth | ❌ Remove |
| `REDIS_URL` | Redis connection string | ❌ Remove |

**New Environment Variables:**
| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | SQLite file path (`file:./data/strap-db.sqlite`) |
| `STORAGE_PROVIDER` | `local` or `s3` |
| `QUEUE_PROVIDER` | `local` or `sqs` |
| `WEBSOCKET_PROVIDER` | `local` or `api-gateway` |
| `CONNECTIONS_STORE` | `local` or `dynamodb` |
| `AUTH_PROVIDER` | `mock` or `cognito` |

---

## Code Audit Checklist

Use this checklist when cleaning up obsolete code:

### Dependencies (package.json)
- [ ] Remove `pg`, `@types/pg`, `pg-pool`
- [ ] Remove `redis`, `ioredis`, `@types/redis`
- [ ] Remove `bull`, `bullmq`, `@types/bull`
- [ ] Remove `socket.io`, `socket.io-client`, `@types/socket.io`
- [ ] Remove `aws-cdk-lib`, `@aws-cdk/*`, `constructs`
- [ ] Remove `connect-redis`
- [ ] Verify `ws` package is installed (WebSocket)
- [ ] Verify AWS SDK v3 packages are installed

### Source Code
- [ ] Search for `import.*pg` or `require.*pg`
- [ ] Search for `import.*redis` or `require.*redis`
- [ ] Search for `import.*bull` or `require.*bull`
- [ ] Search for `import.*socket.io` or `require.*socket.io`
- [ ] Search for `import.*cdk` or `require.*cdk`
- [ ] Search for `createPool` (pg-pool)
- [ ] Search for `Redis.` or `new Redis(`
- [ ] Search for `Queue(` (Bull)
- [ ] Search for `io(` or `io.of(` (Socket.io)

### Configuration Files
- [ ] Remove `cdk.json`, `cdk.context.json`
- [ ] Update `.env.example` with new variables
- [ ] Update `docker-compose.yml` (remove db, redis services)
- [ ] Remove any `Dockerfile.prod` for ECS

### Database
- [ ] Verify Prisma schema uses `provider = "sqlite"`
- [ ] Remove any raw SQL with PostgreSQL syntax
- [ ] Move trigger logic to application layer
- [ ] Move view logic to service layer queries

### Infrastructure
- [ ] Remove `/cdk/` or `/infrastructure/` CDK directories
- [ ] Verify `sst.config.ts` exists and is configured
- [ ] Verify `stacks/` directory has SST stack definitions

---

## Migration Verification

After cleanup, verify the following still work:

1. **Local Development:**
   ```bash
   docker-compose -f docker/dev/docker-compose.yml up
   # Should start api and web only (no db, redis)
   ```

2. **Database Operations:**
   ```bash
   npx prisma migrate dev
   npx prisma generate
   # Should work with SQLite
   ```

3. **Tests:**
   ```bash
   npm run test:api
   npm run test:web
   # All tests should pass
   ```

4. **AWS Deployment:**
   ```bash
   npx sst deploy --stage dev
   # Should deploy Lambda, API Gateway, S3, SQS, DynamoDB
   ```

---

## References

- [Story 6.5: Serverless Infrastructure Migration](../stories/6.5.serverless-infrastructure/)
- [Story 6.6: SQLite CQRS Full Environment Parity](../stories/6.6.sqlite-cqrs-full-parity/)
- [High-Level Architecture](./high-level-architecture.md)
- [Deployment Architecture](./deployment-architecture.md)
- [Tech Stack](./tech-stack.md)
