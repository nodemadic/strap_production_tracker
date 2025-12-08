# Deployment Architecture

## Overview

The Strap Production Tracker uses a **unified deployment architecture** with full environment parity. The same application code runs in Local Docker, AWS Dev, and AWS Prod environments, with infrastructure adapters handling environment-specific implementations.

## Infrastructure as Code

| Environment | Tool | Configuration |
|-------------|------|---------------|
| Local Dev | Docker Compose | `docker/dev/docker-compose.yml` |
| AWS Dev/Prod | SST Ion v3 | `sst.config.ts` + `stacks/*.ts` |

## Environment Architecture

### Local Docker Development

```
docker-compose.yml
├── web (React + Vite)
│   ├── Port: 5173
│   ├── Hot Module Reload enabled
│   └── Connects to api:3000
│
├── api (Express + Node.js)
│   ├── Port: 3000 (REST API)
│   ├── Port: 3001 (WebSocket)
│   ├── SQLite: ./data/strap-db.sqlite
│   ├── LocalWriteQueue (in-memory FIFO)
│   ├── LocalWriterHandler (single thread)
│   ├── LocalWSAdapter (simulates API GW)
│   └── LocalConnectionStore (in-memory Map)
│
└── volumes
    └── ./data → SQLite database persistence
```

### AWS Serverless (Dev & Prod)

```
SST Ion Stacks
├── Database Stack (stacks/Database.ts)
│   └── S3 Bucket
│       ├── strap-db.sqlite
│       ├── Versioning enabled (30-day retention)
│       └── SSE-S3 encryption
│
├── Writer Stack (stacks/Writer.ts)
│   ├── SQS FIFO Queue
│   │   ├── MessageGroupId: "writes"
│   │   └── DLQ (3 retries, 14-day retention)
│   └── Writer Lambda
│       ├── Memory: 512MB
│       ├── Timeout: 60s
│       ├── Reserved Concurrency: 1
│       └── Triggers: SQS FIFO
│
├── API Stack (stacks/Api.ts)
│   ├── API Gateway HTTP v2
│   └── Reader Lambda
│       ├── Memory: 512MB
│       ├── Timeout: 30s
│       └── Routes: GET /*, POST /auth/*
│
├── WebSocket Stack (stacks/WebSocket.ts)
│   ├── API Gateway WebSocket
│   │   ├── $connect → Lambda
│   │   ├── $disconnect → Lambda
│   │   └── $default → Lambda
│   └── DynamoDB Connections Table
│       ├── PK: connectionId
│       ├── GSI: byRoom, byUser
│       └── TTL: 24 hours
│
├── Web Stack (stacks/Web.ts)
│   ├── S3 Bucket (static site)
│   └── CloudFront Distribution
│       ├── HTTPS enforced
│       ├── Cache TTL: 1 day
│       └── Invalidation on deploy
│
└── Monitoring Stack (stacks/Monitoring.ts)
    ├── CloudWatch Dashboard
    ├── CloudWatch Alarms
    │   ├── Lambda errors > 5
    │   ├── DLQ messages > 0
    │   └── Latency > 5s
    ├── SNS Topic (email alerts)
    └── AWS Budgets (prod only)
        ├── Warning: $5 (80%)
        └── Limit: $20 (100%)
```

## CI/CD Pipeline

**Tool:** GitHub Actions
**File:** `.github/workflows/deploy.yml`

```yaml
name: Deploy

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
        with:
          version: 8
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'pnpm'
      - run: pnpm install
      - run: pnpm run build:shared
      - run: pnpm run prisma:generate
      - run: pnpm run typecheck
      - run: pnpm run test

  deploy-dev:
    needs: test
    if: github.event_name == 'push' && github.ref == 'refs/heads/develop'
    runs-on: ubuntu-latest
    environment: development
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1
      - run: pnpm install
      - run: npx sst deploy --stage dev

  deploy-prod:
    needs: test
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1
      - run: pnpm install
      - run: npx sst deploy --stage prod
```

## Environment Configuration

### Environment Variables

```bash
# Database (all environments)
DATABASE_URL=file:./data/strap-db.sqlite          # Local
DATABASE_URL=file:/tmp/strap-db.sqlite            # AWS Lambda

# Infrastructure Adapters
STORAGE_PROVIDER=local|s3
QUEUE_PROVIDER=local|sqs
WEBSOCKET_PROVIDER=local|api-gateway
CONNECTIONS_STORE=local|dynamodb

# AWS Resources (set by SST)
S3_BUCKET_NAME=<bucket-name>
S3_DATABASE_KEY=strap-db.sqlite
WRITE_QUEUE_URL=<sqs-queue-url>
WEBSOCKET_URL=<api-gw-ws-url>
CONNECTIONS_TABLE=<dynamodb-table>

# Authentication
AUTH_PROVIDER=mock|cognito
JWT_SECRET=<secret>                               # Mock auth only
COGNITO_USER_POOL_ID=<pool-id>                   # Cognito only
COGNITO_CLIENT_ID=<client-id>                    # Cognito only
COGNITO_REGION=us-east-1                         # Cognito only

# Runtime
NODE_ENV=development|production
LOG_LEVEL=debug|info|warn|error
```

### Environment Matrix

| Variable | Local Docker | AWS Dev | AWS Prod |
|----------|-------------|---------|----------|
| `STORAGE_PROVIDER` | local | s3 | s3 |
| `QUEUE_PROVIDER` | local | sqs | sqs |
| `WEBSOCKET_PROVIDER` | local | api-gateway | api-gateway |
| `CONNECTIONS_STORE` | local | dynamodb | dynamodb |
| `AUTH_PROVIDER` | mock | mock | cognito |
| `NODE_ENV` | development | production | production |

## Deployment Commands

### Local Development

```bash
# Start all services
docker-compose -f docker/dev/docker-compose.yml up

# Start in background
docker-compose -f docker/dev/docker-compose.yml up -d

# View logs
docker-compose -f docker/dev/docker-compose.yml logs -f

# Stop services
docker-compose -f docker/dev/docker-compose.yml down

# Reset database
rm -rf ./data/strap-db.sqlite
docker-compose -f docker/dev/docker-compose.yml up
```

### AWS Deployment

```bash
# Deploy to dev
npx sst deploy --stage dev

# Deploy to prod
npx sst deploy --stage prod

# View deployed resources
npx sst console --stage dev

# Remove stack
npx sst remove --stage dev

# Run locally with SST dev mode
npx sst dev
```

## Database Management

### SQLite Lifecycle

**Local:**
- Database file: `./data/strap-db.sqlite`
- Persists across container restarts via Docker volume
- Reset by deleting file

**AWS:**
- Database file: `s3://<bucket>/strap-db.sqlite`
- S3 versioning provides point-in-time recovery
- Cold start: Lambda downloads from S3 to `/tmp`
- After write: Lambda uploads modified database to S3

### Migrations

```bash
# Generate migration (local)
npx prisma migrate dev --name <migration-name>

# Apply migrations (local)
npx prisma migrate dev

# Apply migrations (production - via Lambda)
# Migrations applied automatically on first cold start
```

## Monitoring & Observability

### CloudWatch Dashboard (AWS)

Metrics displayed:
- Lambda invocations and errors
- Lambda duration (p50, p95, p99)
- SQS queue depth
- SQS message age
- DLQ message count
- API Gateway requests

### Alarms

| Alarm | Threshold | Action |
|-------|-----------|--------|
| Lambda Errors | > 5 in 5 min | SNS notification |
| DLQ Messages | > 0 | SNS notification |
| API Latency | > 5s p95 | SNS notification |
| Budget Warning | 80% of $5 | Email |
| Budget Limit | 100% of $20 | Email |

### Logging

- **Local:** Console output with winston
- **AWS:** CloudWatch Logs with structured JSON
- **Log retention:** 14 days (configurable)

## Security

### Network

- **Local:** Docker bridge network
- **AWS:** Default VPC (no VPC configuration needed for serverless)
- **HTTPS:** Enforced via CloudFront

### Authentication

- **Local/Dev:** MockAuthProvider (development only)
- **Prod:** AWS Cognito with JWKS JWT validation

### Secrets

- **Local:** `.env` file (gitignored)
- **AWS:** SST secrets + environment variables
- **Sensitive:** JWT_SECRET, Cognito credentials

### IAM Permissions

| Resource | Permissions |
|----------|-------------|
| Reader Lambda | s3:GetObject, sqs:SendMessage |
| Writer Lambda | s3:GetObject, s3:PutObject, dynamodb:Query, execute-api:ManageConnections |
| WebSocket Lambdas | dynamodb:PutItem, dynamodb:DeleteItem, dynamodb:Query |

## Rollback Procedures

### Application Rollback

```bash
# Revert to previous git commit
git revert HEAD
git push

# Redeploy
npx sst deploy --stage <stage>
```

### Database Rollback (AWS)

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
# SST maintains state, can redeploy previous version
git checkout <previous-commit>
npx sst deploy --stage <stage>
```
