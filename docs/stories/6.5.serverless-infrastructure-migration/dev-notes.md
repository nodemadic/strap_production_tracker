# Story 6.5: Developer Notes

## Quick Reference

### Source Branch
```bash
# All infrastructure files come from:
integration/serverless-plus-epic5

# View a file from source branch:
git show integration/serverless-plus-epic5:path/to/file

# Copy file from source branch:
git show integration/serverless-plus-epic5:path/to/file > path/to/file
```

### Key Commands
```bash
# Install dependencies (after adding to package.json):
pnpm install

# SST commands:
npx sst dev          # Local development with live Lambda
npx sst deploy --stage dev   # Deploy to dev stage
npx sst deploy --stage prod  # Deploy to production

# Verify SST installation:
npx sst version
```

---

## Architecture Overview

### CQRS Pattern (Reader/Writer Split)

The serverless architecture uses Command Query Responsibility Segregation (CQRS) to handle SQLite's single-writer limitation:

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

### Why SQS FIFO + Concurrency=1?

SQLite is single-writer. The FIFO queue + reserved concurrency ensures:
1. All writes are serialized via single `MessageGroupId = "writes"`
2. Only one Lambda instance writes at a time
3. No write conflicts or database locks
4. Writes return 202 Accepted immediately (async processing)

### Request Flows

**Read Request (GET):**
```
Client → API Gateway → Reader Lambda
  → Check /tmp for cached SQLite
  → If missing: download from S3 (~200ms)
  → Execute query (<5ms)
  → Return JSON response
Total: 50-100ms (warm), 1-3s (cold)
```

**Write Request (POST/PUT/DELETE):**
```
Client → API Gateway → Reader Lambda
  → Validate request
  → Enqueue to SQS FIFO
  → Return 202 Accepted (~50ms)
Writer Lambda (async):
  → Dequeue message
  → Download SQLite from S3
  → Execute write transaction
  → Upload to S3
  → Broadcast WebSocket update
Total processing: 100-300ms
```

---

## SST v3 Ion Specifics

### Differences from SST v2

SST v3 Ion uses Pulumi instead of AWS CDK:

| Feature | SST v2 | SST v3 Ion |
|---------|--------|------------|
| IaC Engine | AWS CDK | Pulumi |
| Syntax | CDK Constructs | SST Constructs + Pulumi |
| Variable Interpolation | `${resource.prop}` | `$interpolate\`${resource.prop}\`` |
| App Stage | `app.stage` | `$app.stage` |
| Global Functions | N/A | `$config()`, `$interpolate` |

### SST v3 Config Pattern
```typescript
/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
  app(input) {
    return {
      name: 'strap-tracker',
      removal: input?.stage === 'prod' ? 'retain' : 'remove',
      protect: ['prod'].includes(input?.stage ?? ''),
      home: 'aws',
      providers: {
        aws: { region: 'us-east-1' },
      },
    };
  },
  async run() {
    // Import stacks here
    const { bucket } = await import('./stacks/Database');
    // ...
    return { /* outputs */ };
  },
});
```

### Pulumi Interpolation
Use `$interpolate` for dynamic string values:
```typescript
// Correct:
resources: [$interpolate`${bucket.arn}/*`]

// Wrong (won't work):
resources: [`${bucket.arn}/*`]
```

---

## WebSocket Implementation

### Abstraction Layer Pattern

The WebSocket implementation uses a Strategy pattern with dependency injection:

```typescript
// Interface (broadcaster.interface.ts)
export interface WebSocketBroadcaster {
  broadcastToRoom(room: string, event: string, data: unknown): Promise<void>;
  broadcastToUser(userId: string, event: string, data: unknown): Promise<void>;
  isConnected(): boolean;
}

// Implementations
- SocketIOBroadcaster: For local development with Socket.io
- ApiGatewayBroadcaster: For serverless with API Gateway WebSocket
- NoOpBroadcaster: For testing without WebSocket
```

### Connection Manager (DynamoDB)

**Table Design: One room per connection**
```
Table: Connections
├── PK: connectionId (string)
├── userId (string)
├── roomId (string) - single room (nullable until joinRoom)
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

**Note:** `roomId` starts as `'__lobby__'` (DynamoDB GSI keys cannot be empty). Updated when client sends `joinRoom` action.

### JWT Token Handling

API Gateway WebSocket `$connect` does NOT support custom headers. Token must be passed via query string:

```typescript
// Frontend connection:
const ws = new WebSocket(`${wsUrl}?token=${accessToken}`);

// $connect handler extraction:
const token = event.queryStringParameters?.token;
```

---

## Lambda Handler Patterns

### Reader Lambda (api.ts)

Key responsibilities:
1. Download SQLite from S3 on cold start (cache in /tmp)
2. Serve GET requests directly via Express/serverless-http
3. Enqueue POST/PUT/PATCH/DELETE to SQS FIFO
4. Handle auth routes synchronously (login returns tokens)

```typescript
// Express app wrapping
import serverless from 'serverless-http';
const app = await import('../app');
serverlessHandler = serverless(app.default);

// Write detection (skip auth routes)
function isWriteOperation(method: string, path: string): boolean {
  if (method === 'OPTIONS') return false;
  if (path.includes('/auth/')) return false;
  if (path.includes('/health')) return false;
  return ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
}
```

### Writer Lambda (writer.ts)

Key responsibilities:
1. Download SQLite from S3 (if not cached)
2. Process SQS message by re-invoking Express app
3. Upload modified SQLite back to S3
4. Broadcast WebSocket update

```typescript
// Mock request for Express
const mockReq = {
  method: operation.method,
  url: operation.path,
  body: operation.body,
  headers: { 'content-type': 'application/json', ...operation.headers },
  // ... socket, connection for rate limiter
};

// Re-invoke through Express
app(mockReq, mockRes, (err) => { /* handle */ });
```

### Prisma Lambda Configuration

Prisma requires the query engine to be bundled:

```typescript
// In stack definition:
copyFiles: [
  {
    from: 'node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node',
    to: 'node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node',
  },
  {
    from: 'node_modules/.prisma/client/schema.prisma',
    to: 'node_modules/.prisma/client/schema.prisma',
  },
],
environment: {
  PRISMA_QUERY_ENGINE_LIBRARY: '/var/task/node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node',
},
```

---

## Environment Variables

### Required for Lambda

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
AUTH_PROVIDER=cognito  # 'mock' for dev without auth
COGNITO_USER_POOL_ID=us-east-1_8HPD2lyJL
COGNITO_CLIENT_ID=<from AWS Console>
COGNITO_REGION=us-east-1

# Prisma
PRISMA_QUERY_ENGINE_LIBRARY=/var/task/node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node
```

### Stage-Based Configuration

```typescript
const isProd = $app.stage === 'prod';

environment: {
  NODE_ENV: isProd ? 'production' : 'development',
  AUTH_PROVIDER: isProd ? 'cognito' : 'mock',
  // Cognito vars only in prod
  COGNITO_USER_POOL_ID: isProd ? process.env.COGNITO_USER_POOL_ID : '',
}
```

---

## Security Configuration

### IAM Permissions by Lambda

| Lambda | Service | Actions |
|--------|---------|---------|
| Reader | S3 | GetObject, PutObject |
| Reader | SQS | SendMessage |
| Writer | S3 | GetObject, PutObject |
| Writer | DynamoDB | Query |
| Writer | API Gateway | ManageConnections |
| Writer | SQS | ReceiveMessage, DeleteMessage |
| $connect | DynamoDB | PutItem |
| $disconnect | DynamoDB | DeleteItem, Query |
| $default | DynamoDB | UpdateItem, GetItem |

### Cognito JWT Validation

```typescript
// JWKS client with caching (reused across Lambda invocations)
const jwksClient = jwks({
  jwksUri: `${issuer}/.well-known/jwks.json`,
  cache: true,
  cacheMaxAge: 600000, // 10 minutes
  rateLimit: true,
  jwksRequestsPerMinute: 10,
});

// Verify token
jwt.verify(token, getKey, { issuer, algorithms: ['RS256'] }, callback);

// Validate token_use claim
if (claims.token_use !== 'access') {
  reject(new Error('Invalid token type'));
}
```

---

## Testing Checklist

### Local Development (Docker)
- [ ] `docker-compose up` still works
- [ ] All existing tests pass
- [ ] Can interact with app normally
- [ ] Socket.io WebSocket works

### SST Dev Mode
- [ ] `npx sst dev` starts successfully
- [ ] API endpoints respond
- [ ] Hot reload works

### Deployed (AWS)
- [ ] API health check responds
- [ ] Auth flow works (Cognito or mock)
- [ ] CRUD operations persist to S3
- [ ] WebSocket connects and receives updates
- [ ] Cold start < 5 seconds

---

## Potential Gotchas

### 1. Prisma Engine for Lambda
Lambda requires the Linux ARM64 query engine. If you see `Query engine not found`, verify:
- `copyFiles` in stack definition
- `PRISMA_QUERY_ENGINE_LIBRARY` env var
- `prisma generate` was run after schema changes

### 2. Express App Export
The Reader Lambda imports the Express app. Ensure it's exported:
```typescript
// apps/api/src/app.ts
export const app = express();
// OR
export default app;
```

### 3. Environment Variables Timing
Lambda handlers must set `DATABASE_URL` BEFORE importing app/Prisma:
```typescript
// Set BEFORE importing app
process.env.DATABASE_URL = `file:${DATABASE_PATH}`;
// THEN import
const app = await import('../app');
```

### 4. WebSocket URL Format
API Gateway WebSocket URLs include the stage:
- `wss://abc123.execute-api.us-east-1.amazonaws.com/dev`

### 5. Cold Start Database Download
First request after cold start downloads SQLite from S3. Expect 2-5s latency.

### 6. SQS Message Deduplication
FIFO queue uses `MessageDeduplicationId`. Use unique operationId:
```typescript
MessageDeduplicationId: operationId, // UUID for each request
```

### 7. DynamoDB GSI Empty Keys
GSI partition keys cannot be empty strings. Use placeholder like `'__lobby__'` for connections not yet in a room.

---

## Source Files Reference

All files should be ported from `integration/serverless-plus-epic5` using:
```bash
git show integration/serverless-plus-epic5:path/to/file > path/to/file
```

### SST Configuration
- `sst.config.ts` - Main SST configuration
- `stacks/Database.ts` - S3 bucket for SQLite
- `stacks/Writer.ts` - SQS FIFO + Writer Lambda
- `stacks/Api.ts` - API Gateway + Reader Lambda
- `stacks/WebSocket.ts` - WebSocket API + DynamoDB
- `stacks/Web.ts` - CloudFront + S3
- `stacks/Monitoring.ts` - CloudWatch + Alarms

### Lambda Handlers
- `apps/api/src/handlers/api.ts` - Reader Lambda
- `apps/api/src/handlers/writer.ts` - Writer Lambda

### WebSocket
- `apps/api/src/websocket/broadcaster.interface.ts`
- `apps/api/src/websocket/socket-io-broadcaster.ts`
- `apps/api/src/websocket/noop-broadcaster.ts`
- `apps/api/src/websocket/api-gateway-broadcaster.ts`
- `apps/api/src/websocket/broadcaster-factory.ts`
- `apps/api/src/websocket/connection-manager.ts`
- `apps/api/src/websocket/handlers/connect.handler.ts`
- `apps/api/src/websocket/handlers/disconnect.handler.ts`
- `apps/api/src/websocket/handlers/default.handler.ts`
- `apps/api/src/websocket/index.ts`
