# Troubleshooting Guide

This guide covers common issues encountered when developing and deploying the Strap Production Tracker with the SQLite/CQRS architecture.

## Local Development Issues

### Docker Services Won't Start

**Symptoms:**
- `docker-compose up` fails
- Services keep restarting
- Health checks fail

**Solutions:**

```bash
# 1. Check Docker is running
docker info

# 2. View detailed logs
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose logs

# 3. Clean restart (removes volumes - fresh database)
npm run dev:clean
npm run dev:build

# 4. Check port conflicts (3000, 3001, 5173)
lsof -i :3000
lsof -i :3001
lsof -i :5173

# 5. Rebuild images from scratch
docker-compose -f docker/dev/docker-compose.yml build --no-cache
```

### SQLite Database Issues

**Symptoms:**
- "database is locked" errors
- Migration failures
- Data not persisting

**Solutions:**

```bash
# 1. Check if database file exists and is writable
ls -la ./data/

# 2. Reset database (removes all data)
rm -rf ./data/strap_tracker.db
npm run dev:clean
npm run dev

# 3. Run migrations manually
docker exec -it strap-tracker-api sh -c "cd /app/apps/api && npx prisma migrate deploy"

# 4. Verify database integrity
docker exec -it strap-tracker-api sqlite3 /app/data/strap_tracker.db "PRAGMA integrity_check;"

# 5. Check for locked database (SQLite only supports single writer)
docker exec -it strap-tracker-api sh -c "fuser /app/data/strap_tracker.db"
```

### WebSocket Connection Issues

**Symptoms:**
- Real-time updates not working
- WebSocket disconnections
- "Connection refused" on port 3001

**Solutions:**

```bash
# 1. Check WebSocket server is running
curl http://localhost:3001

# 2. Verify WEBSOCKET_PROVIDER is set correctly
docker exec strap-tracker-api env | grep WEBSOCKET

# 3. Check connection store
docker exec -it strap-tracker-api sh -c "curl localhost:3000/api/v1/health"

# 4. View WebSocket logs
npm run api:logs | grep -i websocket

# 5. Test WebSocket from browser console
const ws = new WebSocket('ws://localhost:3001');
ws.onopen = () => console.log('Connected');
ws.onerror = (e) => console.error('Error:', e);
```

### CQRS Write Queue Issues

**Symptoms:**
- POST/PUT/DELETE return 202 but data doesn't update
- Queue appears stuck
- Write operations timing out

**Solutions:**

```bash
# 1. Check queue provider configuration
docker exec strap-tracker-api env | grep QUEUE

# 2. View queue metrics (via health endpoint)
curl http://localhost:3000/api/v1/health

# 3. Check for dead letter queue messages
docker exec -it strap-tracker-api sh -c "cat /tmp/dlq.log 2>/dev/null || echo 'No DLQ messages'"

# 4. Restart API to clear in-memory queue
docker restart strap-tracker-api

# 5. Check writer handler logs
npm run api:logs | grep -i writer
```

### Hot-Reload Not Working

**Symptoms:**
- Code changes not reflected
- Need to restart containers manually

**Solutions:**

```bash
# 1. Verify volume mounts in docker-compose.yml
docker inspect strap-tracker-api | grep -A 10 Mounts

# 2. Check nodemon is running (backend)
docker exec strap-tracker-api ps aux | grep nodemon

# 3. Check Vite HMR (frontend)
docker logs strap-tracker-web | grep -i hmr

# 4. Restart specific service
docker restart strap-tracker-api   # Backend
docker restart strap-tracker-web   # Frontend

# 5. Force rebuild
npm run dev:clean && npm run dev:build
```

## Test Issues

### Tests Fail with Database Errors

**Symptoms:**
- "database is locked" in tests
- Tests pass individually but fail together
- Cleanup not working

**Solutions:**

```bash
# 1. Run tests with fresh database
rm -rf ./data/test-*.db
npm run test:api

# 2. Run tests sequentially (not parallel)
npm run test:api -- --runInBand

# 3. Check test database URL
grep DATABASE_URL apps/api/.env.test

# 4. Verify test setup/teardown
cat apps/api/tests/setup/globalSetup.ts
cat apps/api/tests/setup/globalTeardown.ts

# 5. Reset test environment
docker exec strap-tracker-api sh -c "rm -f /app/data/test-*.db"
```

### Mock Auth Not Working in Tests

**Symptoms:**
- 401 Unauthorized in tests
- Token validation failing
- User not found errors

**Solutions:**

```bash
# 1. Verify AUTH_PROVIDER is set to 'mock'
grep AUTH_PROVIDER apps/api/.env.test

# 2. Check MockAuthProvider is being used
grep -r "MockAuthProvider" apps/api/src

# 3. Ensure test user is created in setup
cat apps/api/tests/fixtures/test-users.ts

# 4. Verify JWT_SECRET matches
grep JWT_SECRET apps/api/.env.test
```

## AWS Deployment Issues

### Lambda Cold Start Too Slow

**Symptoms:**
- First request takes > 5 seconds
- Timeouts on initial requests

**Solutions:**

1. **Enable provisioned concurrency** (for production):
   ```typescript
   // stacks/Api.ts
   provisionedConcurrency: {
     count: 1
   }
   ```

2. **Reduce bundle size:**
   ```bash
   # Check current bundle size
   npx esbuild apps/api/src/lambda.ts --bundle --analyze
   ```

3. **Lazy load Prisma client:**
   ```typescript
   // utils/prisma.ts
   let prisma: PrismaClient | null = null;
   export const getPrisma = () => {
     if (!prisma) prisma = new PrismaClient();
     return prisma;
   };
   ```

### SQLite on S3 Issues

**Symptoms:**
- "SQLITE_READONLY" errors
- Database not syncing
- S3 permission errors

**Solutions:**

```bash
# 1. Check Lambda has S3 permissions
aws lambda get-function-configuration --function-name <writer-function>

# 2. Verify S3 bucket exists and has correct policy
aws s3 ls s3://<bucket-name>/

# 3. Check SQLite file in S3
aws s3 ls s3://<bucket-name>/strap-db.sqlite

# 4. Download and check database integrity
aws s3 cp s3://<bucket-name>/strap-db.sqlite /tmp/
sqlite3 /tmp/strap-db.sqlite "PRAGMA integrity_check;"

# 5. Check CloudWatch logs for S3 errors
aws logs tail /aws/lambda/<writer-function> --since 1h
```

### SQS FIFO Queue Issues

**Symptoms:**
- Messages not being processed
- Duplicate messages
- DLQ filling up

**Solutions:**

```bash
# 1. Check queue depth
aws sqs get-queue-attributes \
  --queue-url <queue-url> \
  --attribute-names ApproximateNumberOfMessages

# 2. Check DLQ
aws sqs get-queue-attributes \
  --queue-url <dlq-url> \
  --attribute-names ApproximateNumberOfMessages

# 3. View DLQ messages
aws sqs receive-message \
  --queue-url <dlq-url> \
  --max-number-of-messages 10

# 4. Purge queue (CAUTION: loses messages)
aws sqs purge-queue --queue-url <queue-url>

# 5. Check Writer Lambda logs
aws logs tail /aws/lambda/<writer-function> --since 1h
```

### WebSocket (API Gateway) Issues

**Symptoms:**
- Connections not establishing
- Broadcasts not working
- DynamoDB connection errors

**Solutions:**

```bash
# 1. Check DynamoDB connections table
aws dynamodb scan --table-name <connections-table>

# 2. Test WebSocket endpoint
wscat -c wss://<api-gw-url>?token=<jwt>

# 3. Check $connect Lambda logs
aws logs tail /aws/lambda/<connect-function> --since 1h

# 4. Verify IAM permissions for WebSocket management
aws iam get-role-policy --role-name <lambda-role> --policy-name WebSocketPolicy

# 5. Check for stale connections (TTL should clean these)
aws dynamodb query \
  --table-name <connections-table> \
  --key-condition-expression "connectionId = :id" \
  --expression-attribute-values '{":id": {"S": "<connection-id>"}}'
```

## Environment Configuration Issues

### Wrong Providers Being Used

**Symptoms:**
- Local code trying to use S3/SQS
- AWS code trying to use local adapters

**Solutions:**

```bash
# 1. Verify environment variables
env | grep -E "STORAGE_PROVIDER|QUEUE_PROVIDER|WEBSOCKET_PROVIDER|CONNECTIONS_STORE|AUTH_PROVIDER"

# 2. Check .env file for local development
cat apps/api/.env

# 3. Expected values by environment:

# Local Docker:
STORAGE_PROVIDER=local
QUEUE_PROVIDER=local
WEBSOCKET_PROVIDER=local
CONNECTIONS_STORE=local
AUTH_PROVIDER=mock

# AWS Dev:
STORAGE_PROVIDER=s3
QUEUE_PROVIDER=sqs
WEBSOCKET_PROVIDER=api-gateway
CONNECTIONS_STORE=dynamodb
AUTH_PROVIDER=mock

# AWS Prod:
STORAGE_PROVIDER=s3
QUEUE_PROVIDER=sqs
WEBSOCKET_PROVIDER=api-gateway
CONNECTIONS_STORE=dynamodb
AUTH_PROVIDER=cognito
```

### validateConfig() Failures

**Symptoms:**
- "Missing required environment variable" errors
- Server won't start

**Solutions:**

```bash
# 1. Check which variables are missing
docker exec strap-tracker-api env | sort

# 2. Copy from example and customize
cp apps/api/.env.example apps/api/.env

# 3. Required variables for local:
DATABASE_URL=file:./data/strap_tracker.db
JWT_SECRET=any-secret-for-dev
AUTH_PROVIDER=mock
STORAGE_PROVIDER=local
QUEUE_PROVIDER=local
WEBSOCKET_PROVIDER=local
CONNECTIONS_STORE=local
```

## Performance Issues

### Slow Read Operations

**Symptoms:**
- GET requests taking > 500ms
- Dashboard loading slowly

**Solutions:**

1. **Check for missing indexes:**
   ```sql
   -- Run in SQLite CLI
   EXPLAIN QUERY PLAN SELECT * FROM straps WHERE status = 'InProgress';
   ```

2. **Add missing indexes to schema.prisma:**
   ```prisma
   @@index([status])
   @@index([workflowId, status])
   ```

3. **Check query patterns:**
   ```bash
   # Enable query logging
   DEBUG=prisma:query npm run dev
   ```

### Slow Write Operations

**Symptoms:**
- 202 responses are quick but data updates are slow
- Write queue backing up

**Solutions:**

1. **Check queue depth:**
   ```bash
   # Local: Check logs for queue metrics
   npm run api:logs | grep -i queue

   # AWS: Check SQS metrics
   aws sqs get-queue-attributes --queue-url <url> --attribute-names All
   ```

2. **Check Writer Lambda duration:**
   ```bash
   aws cloudwatch get-metric-statistics \
     --namespace AWS/Lambda \
     --metric-name Duration \
     --dimensions Name=FunctionName,Value=<writer-function> \
     --statistics Average \
     --period 300 \
     --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%SZ) \
     --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ)
   ```

3. **Optimize write operations:**
   - Batch writes where possible
   - Reduce transaction scope
   - Use `createMany` instead of loops

## Getting Help

If you're still stuck:

1. **Check logs thoroughly:**
   ```bash
   npm run logs                          # All services
   npm run api:logs                      # API only
   docker logs strap-tracker-api 2>&1    # Raw container logs
   ```

2. **Search existing issues:**
   - Check `docs/stories/*/dev-notes.md` for known issues
   - Search GitHub issues if applicable

3. **Collect diagnostic info:**
   ```bash
   # Create diagnostic bundle
   docker-compose version
   docker ps -a
   docker logs strap-tracker-api > api.log 2>&1
   docker logs strap-tracker-web > web.log 2>&1
   env | grep -E "DATABASE|PROVIDER|AUTH" > env.log
   ```

4. **Reference architecture docs:**
   - `docs/architecture/high-level-architecture.md`
   - `docs/architecture/deployment-architecture.md`
   - `docs/architecture/backend-architecture.md`
