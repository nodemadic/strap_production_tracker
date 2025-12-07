# Story 6.5: Tasks and Subtasks

This document contains detailed tasks organized by micro-story. Each micro-story should be completed and verified before moving to the next.

---

## Story 6.5.1: WebSocket Abstraction Layer

### Task 1.1: Create WebSocket Broadcaster Interface
```bash
# Port interface from integration branch
git show integration/serverless-plus-epic5:apps/api/src/websocket/broadcaster.interface.ts > apps/api/src/websocket/broadcaster.interface.ts
```
- [x] Interface defines `broadcastToRoom(room, event, data)`
- [x] Interface defines `broadcastToUser(userId, event, data)`
- [x] Interface defines `isConnected()`
- [x] JSDoc documentation added

### Task 1.2: Create SocketIOBroadcaster Implementation
```bash
git show integration/serverless-plus-epic5:apps/api/src/websocket/socket-io-broadcaster.ts > apps/api/src/websocket/socket-io-broadcaster.ts
```
- [x] Implements WebSocketBroadcaster interface
- [x] Wraps existing Socket.io Server
- [x] Adds debug logging for broadcasts

### Task 1.3: Create NoOpBroadcaster Implementation
```bash
git show integration/serverless-plus-epic5:apps/api/src/websocket/noop-broadcaster.ts > apps/api/src/websocket/noop-broadcaster.ts
```
- [x] Implements all methods as no-ops
- [x] `isConnected()` returns false
- [x] Debug logging for no-op calls

### Task 1.4: Create Broadcaster Factory
```bash
git show integration/serverless-plus-epic5:apps/api/src/websocket/broadcaster-factory.ts > apps/api/src/websocket/broadcaster-factory.ts
```
- [x] Factory returns appropriate broadcaster based on `WEBSOCKET_PROVIDER` env var
- [x] Supports: `socketio`, `apigateway`, `noop`

### Task 1.5: Update Barrel Export
```bash
git show integration/serverless-plus-epic5:apps/api/src/websocket/index.ts > apps/api/src/websocket/index.ts
```
- [x] Exports all broadcaster types
- [x] Clean import paths for consumers

### Task 1.6: Refactor Services to Use Broadcaster
- [x] Update `strap.service.ts` to use `setBroadcaster()`
- [x] Update other services using WebSocket to accept broadcaster
- [x] Remove direct Socket.io imports from services

### Task 1.7: Update index.ts Initialization
- [x] Import `createBroadcaster` from factory
- [x] Create broadcaster after Socket.io initialization
- [x] Pass broadcaster to services

### Task 1.8: Write Unit Tests
- [x] Create `broadcaster.test.ts` (combined all broadcaster tests)
- [x] Test all interface methods (17 tests passing)

### Task 1.9: Verify Existing Tests Pass
```bash
pnpm test:api
```
- [x] All existing WebSocket tests pass
- [x] No functional changes to real-time behavior

---

## Story 6.5.2: SST v3 Ion Project Setup

### Task 2.1: Install SST Dependencies
```bash
# Add to root package.json devDependencies
pnpm add -D sst@3.17.24 @pulumi/aws@7.12.0 @pulumi/pulumi@3.210.0
```
- [x] Dependencies install without errors

### Task 2.2: Update .gitignore
```bash
# Add to .gitignore
.sst/
```
- [x] `.sst/` directory ignored

### Task 2.3: Create SST Configuration
```bash
git show integration/serverless-plus-epic5:sst.config.ts > sst.config.ts
```
- [x] `sst.config.ts` created at project root
- [x] Configure app name: `strap-tracker`
- [x] Configure region: `us-east-1`
- [x] Configure stage handling (dev/prod)

### Task 2.4: Create Stacks Directory
```bash
mkdir -p stacks
```
- [x] `stacks/` directory created

### Task 2.5: Update root package.json Scripts
```json
{
  "scripts": {
    "sst:dev": "sst dev",
    "sst:deploy": "sst deploy"
  }
}
```
- [x] SST scripts added

### Task 2.6: Verify SST Installation
```bash
npx sst version
```
- [x] SST version shows 3.17.25 (compatible with 3.17.24)

---

## Story 6.5.3: Database Stack (S3 for SQLite)

### Task 3.1: Port Database Stack
```bash
git show integration/serverless-plus-epic5:stacks/Database.ts > stacks/Database.ts
```
- [x] S3 bucket with versioning enabled
- [x] Server-side encryption (AES256)
- [x] Lifecycle rules (30-day noncurrent version expiration)

### Task 3.2: Verify Stack Compiles
```bash
npx sst install && npx sst diff
```
- [x] No TypeScript errors

### Task 3.3: Export Bucket for Other Stacks
- [x] `bucket` exported from Database.ts
- [x] `bucket.name` and `bucket.arn` accessible

---

## Story 6.5.4: WebSocket Stack (API Gateway + DynamoDB)

### Task 4.1: Port WebSocket Stack
```bash
git show integration/serverless-plus-epic5:stacks/WebSocket.ts > stacks/WebSocket.ts
```
- [ ] DynamoDB Connections table created
- [ ] GSIs: byRoom, byUser
- [ ] TTL attribute configured
- [ ] API Gateway WebSocket API created
- [ ] Routes: $connect, $disconnect, $default

### Task 4.2: Port Connection Manager
```bash
git show integration/serverless-plus-epic5:apps/api/src/websocket/connection-manager.ts > apps/api/src/websocket/connection-manager.ts
```
- [ ] `storeConnection()` implemented
- [ ] `removeConnection()` implemented
- [ ] `joinRoom()` / `leaveRoom()` implemented
- [ ] `getConnectionsInRoom()` implemented
- [ ] `getUserConnections()` implemented

### Task 4.3: Port WebSocket Handlers
```bash
mkdir -p apps/api/src/websocket/handlers
git show integration/serverless-plus-epic5:apps/api/src/websocket/handlers/connect.handler.ts > apps/api/src/websocket/handlers/connect.handler.ts
git show integration/serverless-plus-epic5:apps/api/src/websocket/handlers/disconnect.handler.ts > apps/api/src/websocket/handlers/disconnect.handler.ts
git show integration/serverless-plus-epic5:apps/api/src/websocket/handlers/default.handler.ts > apps/api/src/websocket/handlers/default.handler.ts
```
- [ ] $connect validates Cognito JWT from query string
- [ ] $disconnect cleans up connection
- [ ] $default routes joinRoom/leaveRoom actions

### Task 4.4: Port API Gateway Broadcaster
```bash
git show integration/serverless-plus-epic5:apps/api/src/websocket/api-gateway-broadcaster.ts > apps/api/src/websocket/api-gateway-broadcaster.ts
```
- [ ] Implements WebSocketBroadcaster interface
- [ ] Uses API Gateway Management API
- [ ] Handles 410 Gone (stale connection cleanup)
- [ ] Batch processing for large rooms

### Task 4.5: Install WebSocket Dependencies
```bash
cd apps/api
pnpm add @aws-sdk/client-apigatewaymanagementapi @aws-sdk/client-dynamodb @aws-sdk/lib-dynamodb jwks-rsa
pnpm add -D @types/aws-lambda
```
- [ ] Dependencies installed

### Task 4.6: Update Broadcaster Factory
- [ ] Add 'apigateway' case in factory
- [ ] Configure with endpoint, tableName, region

### Task 4.7: Write Unit Tests
- [ ] `connection-manager.test.ts`
- [ ] `api-gateway-broadcaster.test.ts`
- [ ] Handler tests (connect, disconnect, default)

---

## Story 6.5.5: Writer Stack (SQS FIFO + Writer Lambda)

### Task 5.1: Port Writer Stack
```bash
git show integration/serverless-plus-epic5:stacks/Writer.ts > stacks/Writer.ts
```
- [x] SQS FIFO queue created
- [x] DLQ with 14-day retention
- [x] Writer Lambda with reserved concurrency = 1
- [x] 60-second timeout configured
- [x] Prisma engine copied to bundle

### Task 5.2: Port Writer Handler
```bash
mkdir -p apps/api/src/handlers
git show integration/serverless-plus-epic5:apps/api/src/handlers/writer.ts > apps/api/src/handlers/writer.ts
```
- [x] Downloads SQLite from S3 on cold start
- [x] Processes SQS messages
- [x] Uploads SQLite back to S3 after writes
- [x] Broadcasts WebSocket updates

### Task 5.3: Install Writer Dependencies
```bash
cd apps/api
pnpm add @aws-sdk/client-s3 @aws-sdk/client-sqs
```
- [x] AWS SDK dependencies installed

### Task 5.4: Define WriteOperation Type
- [x] Export `WriteOperation` interface from writer.ts
- [x] Include: operationId, method, path, body, headers, userId, timestamp

### Task 5.5: Verify Stack Compiles
```bash
npx tsc --noEmit
```
- [x] No TypeScript errors

---

## Story 6.5.6: API Stack (Reader Lambda + API Gateway)

### Task 6.1: Port API Stack
```bash
git show integration/serverless-plus-epic5:stacks/Api.ts > stacks/Api.ts
```
- [ ] API Gateway REST API created
- [ ] Reader Lambda created
- [ ] CORS configured
- [ ] Prisma engine copied to bundle
- [ ] Environment variables configured

### Task 6.2: Port Reader Handler
```bash
git show integration/serverless-plus-epic5:apps/api/src/handlers/api.ts > apps/api/src/handlers/api.ts
```
- [ ] Downloads SQLite from S3 on cold start
- [ ] Wraps Express with serverless-http
- [ ] Enqueues write operations to SQS FIFO
- [ ] Returns 202 Accepted for writes
- [ ] Handles auth routes synchronously

### Task 6.3: Install Reader Dependencies
```bash
cd apps/api
pnpm add serverless-http
```
- [ ] serverless-http installed

### Task 6.4: Ensure Express App Exportable
- [ ] `apps/api/src/app.ts` exports app
- [ ] Can be imported dynamically in handler

### Task 6.5: Test Cold Start Logging
- [ ] Cold start timing logged
- [ ] Database download timing logged

---

## Story 6.5.7: Web Stack (CloudFront + S3)

### Task 7.1: Port Web Stack
```bash
git show integration/serverless-plus-epic5:stacks/Web.ts > stacks/Web.ts
```
- [x] S3 bucket for static files
- [x] CloudFront distribution
- [x] HTTPS enforcement
- [x] Environment variable injection

### Task 7.2: Configure Build Settings
- [x] Build command: `pnpm build`
- [x] Build output: `apps/web/dist`
- [x] Environment variables: VITE_API_URL, VITE_WEBSOCKET_URL

### Task 7.3: Update Frontend Environment
- [x] Add `VITE_WS_PROVIDER` support
- [ ] Update `useKanbanWebSocket` for API Gateway WebSocket (deferred - requires full WebSocket abstraction)

---

## Story 6.5.8: Monitoring Stack

### Task 8.1: Port Monitoring Stack
```bash
git show integration/serverless-plus-epic5:stacks/Monitoring.ts > stacks/Monitoring.ts
```
- [ ] SNS topic for alerts
- [ ] CloudWatch dashboard
- [ ] Lambda error alarms
- [ ] DLQ message alarm
- [ ] Duration alarm

### Task 8.2: Configure Cost Budgets (Prod Only)
- [ ] $5 warning budget
- [ ] $20 limit budget
- [ ] Email notifications

### Task 8.3: Verify Alarms Compile
- [ ] All alarms reference correct Lambda functions
- [ ] SNS topic linked to alarms

---

## Story 6.5.9: CI/CD Pipeline

### Task 9.1: Create Deploy Workflow
```bash
git show integration/serverless-plus-epic5:.github/workflows/deploy.yml > .github/workflows/deploy.yml
```
- [ ] Test job runs on all PRs
- [ ] Deploy-dev job runs on PR push
- [ ] Deploy-prod job requires manual approval

### Task 9.2: Configure GitHub Secrets
Document required secrets:
- [ ] `AWS_ACCESS_KEY_ID`
- [ ] `AWS_SECRET_ACCESS_KEY`
- [ ] `COGNITO_USER_POOL_ID`
- [ ] `COGNITO_CLIENT_ID`

### Task 9.3: Test Workflow Syntax
```bash
# Validate workflow file
yamllint .github/workflows/deploy.yml
```
- [ ] Workflow YAML is valid

---

## Story 6.5.10: Deployment Verification & Documentation

### Task 10.1: Deploy to Dev Stage
```bash
npx sst deploy --stage dev
```
- [ ] All stacks deploy successfully
- [ ] No deployment errors

### Task 10.2: Verify API Endpoints
```bash
# Get API URL from stack outputs
curl https://<api-url>/api/v1/health
```
- [ ] Health check responds 200
- [ ] Auth endpoints work

### Task 10.3: Verify WebSocket
- [ ] WebSocket connects with token
- [ ] joinRoom action works
- [ ] Broadcasts received by clients

### Task 10.4: Verify S3 Persistence
- [ ] Create a record via API
- [ ] Verify S3 bucket contains database file
- [ ] Force cold start (delete Lambda)
- [ ] Verify record persists

### Task 10.5: Update Architecture Documentation
- [x] Update `docs/architecture/tech-stack.md` with SST v3 Ion
- [x] Update `docs/architecture/source-tree.md` with new directories
- [x] Document CQRS pattern in backend architecture

### Task 10.6: Update README
- [x] Add serverless deployment instructions
- [x] Document environment variables
- [x] Add SST commands

### Task 10.7: Verify Docker Dev Still Works
```bash
docker compose -f docker/dev/docker-compose.yml up
```
- [x] Docker environment starts
- [x] App functions normally (API healthy, health checks passing)
- [x] Socket.io WebSocket works (broadcaster factory uses dynamic imports)
- [x] All 17 broadcaster unit tests pass

---

## Verification Checklist (Final)

### Infrastructure
- [ ] `.sst/` in `.gitignore`
- [ ] `sst.config.ts` uses v3 Ion syntax
- [ ] All 6 stacks present and compiling
- [ ] SST dependencies in `package.json`

### Handlers
- [ ] `handlers/api.ts` wraps existing Express app
- [ ] `handlers/writer.ts` processes SQS messages
- [ ] Prisma engine copied to Lambda bundle

### WebSocket
- [ ] Connection manager uses DynamoDB
- [ ] Broadcaster implements API Gateway WebSocket
- [ ] All 3 route handlers ($connect, $disconnect, $default)

### Deployment
- [ ] `sst deploy --stage dev` succeeds
- [ ] API responds to requests
- [ ] WebSocket connections work
- [ ] S3 SQLite persists across cold starts

### Compatibility
- [ ] Docker dev environment still works
- [ ] All existing tests pass
- [ ] Epic 5 features functional
