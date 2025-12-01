# Story 6.1: Tasks and Subtasks

## Phase 1: Schema Migration (PostgreSQL → SQLite)

### Task 1.1: Create SQLite-Compatible Prisma Schema
- [x] Copy `schema.prisma` to `schema.sqlite.prisma`
- [x] Change datasource provider to `sqlite`
- [x] Remove all `@db.Decimal(10,2)` annotations → use `Int` (store as cents)
- [x] Remove all `@db.Char(N)` and `@db.VarChar(N)` annotations
- [x] Remove all `@db.Text` annotations
- [x] Update `@default(uuid())` to `@default(cuid())` or handle in middleware
- [x] Verify JSON columns work (they do in SQLite)
- [x] Test schema validation: `npx prisma validate --schema=schema.sqlite.prisma`

### Task 1.2: Update Application Code for Decimal Handling
```typescript
// Create utility functions for cents conversion
// packages/shared/src/utils/currency.ts
export const toCents = (amount: number): number => Math.round(amount * 100);
export const fromCents = (cents: number): number => cents / 100;
```
- [x] Create cents conversion utilities
- [x] Update Component service (currentStock, reorderThreshold, unitCost)
- [x] Update InventoryAdjustment service (quantities)
- [x] Update API response serialization to convert cents → decimals
- [x] Update API request parsing to convert decimals → cents
- [x] Add unit tests for conversion functions

### Task 1.3: UUID Generation Middleware
```typescript
// apps/api/src/lib/prisma-middleware.ts
import { Prisma } from '@prisma/client';
import crypto from 'crypto';

export function uuidMiddleware(): Prisma.Middleware {
  return async (params, next) => {
    if (params.action === 'create') {
      const model = params.model;
      if (model && !params.args.data.id) {
        params.args.data.id = crypto.randomUUID();
      }
    }
    return next(params);
  };
}
```
- [x] Create UUID middleware
- [x] Apply middleware to Prisma client
- [x] Test that all models get UUIDs on create
- [x] Handle models with custom ID fields (e.g., Strap.uid)

### Task 1.4: Bootstrap and API Seeding Strategy (AC: #30, #31, #32)
- [x] Create bootstrap endpoint `POST /api/v1/bootstrap` for first admin user creation
  - Only works when database has zero users
  - Accepts admin email/password from request body or reads from `BOOTSTRAP_ADMIN_EMAIL`/`BOOTSTRAP_ADMIN_PASSWORD` env vars
  - Returns 409 Conflict if users already exist
- [x] Create admin-only seeding endpoint `POST /api/v1/admin/seed`
  - Protected by JWT authentication (Admin role required)
  - Accepts optional `{ preset: 'minimal' | 'demo' | 'full' }` parameter
  - Populates test data (users, components, workflows, straps) via existing services
  - Returns summary of created entities
- [ ] Add empty state handling across frontend pages (deferred to frontend story)
  - Dashboard: Show "Get Started" guidance when no straps exist
  - Inventory: Show "Add your first component" prompt
  - Workflows: Show "Create your first workflow" guidance
- [x] Test empty database state handling across all API endpoints
- [x] Document bootstrap and seeding procedures

---

## Phase 2: S3 Sync Layer

### Task 2.1: Install Dependencies
```bash
npm install better-sqlite3 @aws-sdk/client-s3
npm install -D @types/better-sqlite3
```
- [x] Install better-sqlite3 (synchronous SQLite for Node.js)
- [x] Install AWS SDK v3 S3 client
- [x] Install type definitions
- [x] Verify Lambda compatibility (better-sqlite3 has native bindings)

### Task 2.2: Create SQLite-S3 Sync Module
```typescript
// apps/api/src/lib/sqlite-s3.ts
```
- [x] Implement `getDatabase()` - download from S3 on cold start
- [x] Implement `syncToS3()` - upload current database to S3
- [x] Implement `maybeSyncToS3()` - conditional sync based on time interval
- [x] Handle first-run scenario (no database in S3 yet)
- [x] Add error handling and logging
- [x] Configure S3 bucket name from environment variable

### Task 2.3: Integrate with Prisma
```typescript
// apps/api/src/lib/prisma.ts - update for SQLite + S3
```
- [x] Modify Prisma client initialization for SQLite
- [x] Call `getDatabase()` before Prisma connects
- [x] Add write hooks to trigger S3 sync
- [x] Test connection lifecycle

### Task 2.4: Lambda Shutdown Handler
```typescript
// apps/api/src/lambda.ts
process.on('SIGTERM', async () => {
  await syncToS3();
  process.exit(0);
});
```
- [x] Implement SIGTERM handler for graceful shutdown
- [x] Ensure sync completes before Lambda freezes
- [x] Test with Lambda timeout scenarios

---

## Phase 3: SST Infrastructure Setup

### Task 3.1: Initialize SST
```bash
npm install sst --save-dev
npx sst init
```
- [x] Install SST as dev dependency
- [x] Initialize SST in project root
- [x] Configure `sst.config.ts` with project name and region
- [x] Add SST to monorepo workspace configuration

### Task 3.2: Create Database Stack (S3 Bucket)
```typescript
// stacks/Database.ts
```
- [x] Create S3 bucket for SQLite database
- [x] Enable versioning for point-in-time recovery
- [x] Configure lifecycle rules (optional: move old versions to Glacier)
- [x] Disable public access
- [x] Add stack outputs

### Task 3.3: Create API Stack (Lambda + API Gateway)
```typescript
// stacks/Api.ts
```
- [x] Create Lambda function with Express handler
- [x] Configure memory (1024MB recommended)
- [x] Configure timeout (30 seconds)
- [x] Set environment variables (SQLITE_S3_BUCKET, NODE_ENV, JWT_SECRET)
- [x] Grant S3 bucket permissions to Lambda
- [x] Configure API Gateway routes
- [x] Add CORS configuration
- [x] Add stack outputs (API URL)

### Task 3.4: Create Web Stack (S3 + CloudFront)
```typescript
// stacks/Web.ts
```
- [x] Create StaticSite for React frontend
- [x] Configure build command and output directory
- [x] Inject API URL as environment variable
- [x] Configure custom domain (optional)
- [x] Add stack outputs (Web URL)

### Task 3.5: Lambda Entry Point
```typescript
// apps/api/src/lambda.ts
```
- [x] Create serverless-http wrapper for Express app
- [x] Initialize database on cold start
- [x] Configure `callbackWaitsForEmptyEventLoop = false`
- [x] Add background S3 sync after response
- [ ] Test locally with `sst dev`

---

## Phase 4: AWS Prerequisites

### Task 4.1: AWS Account Setup
- [ ] Verify AWS CLI is configured with appropriate credentials
- [ ] Verify IAM permissions for SST deployment:
  - CloudFormation
  - Lambda
  - API Gateway
  - S3
  - CloudFront
  - IAM (for role creation)
  - CloudWatch Logs
- [ ] Note AWS region for deployment

### Task 4.2: Secrets Management
```bash
# Store secrets in SSM Parameter Store
aws ssm put-parameter --name "/strap-tracker/prod/jwt-secret" --value "your-secret" --type SecureString
```
- [ ] Store JWT_SECRET in SSM Parameter Store
- [ ] Update SST stack to read from SSM
- [ ] Test secret retrieval in Lambda

### Task 4.3: Custom Domain (Optional)
- [ ] Configure Route 53 hosted zone (if using custom domain)
- [ ] Request ACM certificate for domain
- [ ] Update WebStack with custom domain configuration

---

## Phase 5: CI/CD Pipeline

### Task 5.1: GitHub Actions Workflow
```yaml
# .github/workflows/deploy.yml
name: Deploy

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm test

  deploy:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - name: Deploy to AWS
        run: npx sst deploy --stage prod
        env:
          AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
```
- [x] Create `.github/workflows/deploy.yml`
- [x] Configure test job
- [x] Configure deploy job (production on main)
- [x] Add dev stage deployment for PRs (optional)

### Task 5.2: GitHub Secrets
- [ ] Add `AWS_ACCESS_KEY_ID` to GitHub secrets
- [ ] Add `AWS_SECRET_ACCESS_KEY` to GitHub secrets
- [ ] Create IAM user with deployment permissions
- [ ] Document IAM policy requirements

### Task 5.3: Database Setup in CI (AC: #30)
- [ ] Add Prisma migrate deploy step to workflow (applies schema to empty SQLite)
- [ ] Document first-deployment bootstrap procedure:
  1. Deploy application via CI/CD
  2. Call bootstrap endpoint to create first admin user
  3. Optionally call seed endpoint for demo data
- [ ] Test deployment pipeline end-to-end with empty database

---

## Phase 6: Monitoring & Alerting

### Task 6.1: CloudWatch Dashboard
- [ ] Create CloudWatch dashboard with key metrics:
  - Lambda invocations
  - Lambda errors
  - Lambda duration (p50, p90, p99)
  - API Gateway latency
  - API Gateway 4xx/5xx errors
- [ ] Save dashboard as infrastructure code (optional)

### Task 6.2: CloudWatch Alarms
- [ ] Lambda errors > 5/hour → SNS notification
- [ ] Lambda duration p99 > 5 seconds → SNS notification
- [ ] API Gateway 5xx rate > 1% → SNS notification
- [ ] Create SNS topic for alerts
- [ ] Subscribe email to SNS topic

### Task 6.3: Cost Alerts
- [ ] Create AWS Budget: $5/month warning
- [ ] Create AWS Budget: $20/month limit
- [ ] Configure budget notifications
- [ ] Enable Cost Explorer tags for project

---

## Phase 7: Testing & Validation

### Task 7.1: Local Testing
```bash
# Test with SST dev mode
npx sst dev
```
- [ ] Test all API endpoints via SST dev
- [ ] Verify database persistence across Lambda restarts
- [ ] Test S3 sync behavior
- [ ] Verify frontend can connect to API

### Task 7.2: Staging Deployment
```bash
npx sst deploy --stage dev
```
- [ ] Deploy to dev stage
- [ ] Run full application test suite against dev
- [ ] Test cold start performance
- [ ] Test warm request performance
- [ ] Verify S3 database sync

### Task 7.3: Production Deployment
```bash
npx sst deploy --stage prod
```
- [ ] Deploy to production
- [ ] Verify all endpoints functional
- [ ] Test authentication flow
- [ ] Verify CORS configuration
- [ ] Check CloudWatch logs for errors

### Task 7.4: Performance Validation
- [ ] Measure cold start time (target: <3 seconds)
- [ ] Measure warm response time (target: <100ms)
- [ ] Measure S3 sync latency
- [ ] Load test with expected usage patterns

---

## Phase 8: Documentation & Handoff

### Task 8.1: Operational Documentation
- [ ] Document deployment process
- [ ] Document rollback procedure
- [ ] Document database restore procedure
- [ ] Document monitoring dashboard usage

### Task 8.2: Developer Documentation
- [ ] Update README with serverless deployment info
- [ ] Document local development with SST
- [ ] Document environment variables
- [ ] Update architecture diagrams

### Task 8.3: Runbook
- [ ] Create runbook for common operational tasks:
  - Viewing logs
  - Checking deployment status
  - Restoring database from S3 version
  - Scaling considerations
  - Cost monitoring

---

## Verification Checklist

### Functional
- [ ] All API endpoints respond correctly
- [ ] Authentication works end-to-end
- [ ] Database operations succeed (CRUD)
- [ ] Frontend loads and renders
- [ ] CORS configured correctly
- [ ] Data persists across Lambda cold starts

### Performance
- [ ] Cold start < 5 seconds (target: 1-3s)
- [ ] Warm response < 100ms
- [ ] Frontend loads < 3 seconds
- [ ] S3 sync completes < 200ms

### Operations
- [ ] Deployments work via GitHub Actions
- [ ] Logs visible in CloudWatch
- [ ] Alerts configured and tested
- [ ] Cost tracking enabled
- [ ] S3 versioning working (can restore)

### Security
- [ ] HTTPS enforced
- [ ] JWT validation working
- [ ] Secrets stored in SSM (not code)
- [ ] S3 bucket not publicly accessible
- [ ] Lambda has minimal required permissions

---

## Rollback Procedure

### Quick Rollback (Code)
```bash
# Redeploy previous version
git checkout <previous-sha>
npx sst deploy --stage prod
```

### Database Rollback
```bash
# List S3 versions
aws s3api list-object-versions --bucket <bucket-name> --prefix strap-tracker.sqlite

# Download specific version
aws s3api get-object --bucket <bucket-name> --key strap-tracker.sqlite --version-id <version-id> restored.sqlite

# Upload as current (after stopping traffic)
aws s3 cp restored.sqlite s3://<bucket-name>/strap-tracker.sqlite
```

### Full Rollback to PostgreSQL
If SQLite approach fails:
1. Export SQLite data
2. Restore PostgreSQL deployment
3. Import data to PostgreSQL
4. Update DNS/API Gateway
