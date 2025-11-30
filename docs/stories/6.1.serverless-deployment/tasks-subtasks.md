# Story 6.1: Tasks and Subtasks

## Phase 1: Infrastructure Setup

### Task 1.1: SST Project Setup
- [ ] Install SST: `npm install sst --save-dev`
- [ ] Initialize SST: `npx sst init`
- [ ] Configure `sst.config.ts` with project name
- [ ] Add to monorepo workspace

### Task 1.2: Neon Database Setup
- [ ] Create Neon account
- [ ] Create project "strap-tracker-prod"
- [ ] Create database "strap_tracker"
- [ ] Get connection string (pooled)
- [ ] Store in AWS SSM Parameter Store
- [ ] Create dev branch for development

### Task 1.3: AWS Prerequisites
- [ ] Ensure AWS CLI configured
- [ ] Create SSM parameters:
  - `/strap-tracker/prod/database-url`
  - `/strap-tracker/prod/jwt-secret`
- [ ] Configure Route 53 hosted zone (if custom domain)
- [ ] Request ACM certificate for domain

---

## Phase 2: API Migration

### Task 2.1: Lambda Wrapper Setup
```typescript
// apps/api/src/lambda.ts
import serverless from 'serverless-http';
import app from './app';

// Reuse Prisma client across invocations
import { prisma } from './lib/prisma';

export const handler = serverless(app, {
  request: (request, event, context) => {
    // Add context to request for logging
    context.callbackWaitsForEmptyEventLoop = false;
  }
});
```
- [ ] Install serverless-http: `npm install serverless-http`
- [ ] Create lambda.ts entry point
- [ ] Update Prisma client for connection pooling
- [ ] Test locally with `sst dev`

### Task 2.2: Prisma Connection Pooling
```typescript
// apps/api/src/lib/prisma.ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
});

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
```
- [ ] Update Prisma client singleton
- [ ] Use Neon's pooled connection string
- [ ] Test connection in Lambda environment

### Task 2.3: SST API Stack
```typescript
// stacks/ApiStack.ts
import { Api, use } from 'sst/constructs';
import { DatabaseStack } from './DatabaseStack';

export function ApiStack({ stack }) {
  const { databaseUrl } = use(DatabaseStack);

  const api = new Api(stack, 'Api', {
    defaults: {
      function: {
        runtime: 'nodejs20.x',
        timeout: '30 seconds',
        environment: {
          DATABASE_URL: databaseUrl,
        },
        nodejs: {
          install: ['@prisma/client'],
          esbuild: {
            external: ['@prisma/client'],
          },
        },
      },
    },
    routes: {
      'ANY /{proxy+}': {
        function: {
          handler: 'apps/api/src/lambda.handler',
          copyFiles: [
            { from: 'apps/api/src/prisma/schema.prisma' },
            { from: 'node_modules/.prisma', to: 'node_modules/.prisma' },
          ],
        },
      },
    },
  });

  stack.addOutputs({
    ApiUrl: api.url,
  });

  return { api };
}
```
- [ ] Create ApiStack.ts
- [ ] Configure Prisma binary bundling
- [ ] Set up environment variables from SSM
- [ ] Test deployment with `sst deploy`

### Task 2.4: JWT Authorizer (Optional Enhancement)
```typescript
// apps/api/src/authorizer.ts
import jwt from 'jsonwebtoken';

export const handler = async (event) => {
  const token = event.headers.authorization?.replace('Bearer ', '');

  if (!token) {
    return { isAuthorized: false };
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!);
    return {
      isAuthorized: true,
      context: {
        userId: decoded.userId,
        role: decoded.role,
      },
    };
  } catch {
    return { isAuthorized: false };
  }
};
```
- [ ] Create Lambda Authorizer function
- [ ] Configure API Gateway to use authorizer
- [ ] Cache authorization for 5 minutes
- [ ] Test protected routes

---

## Phase 3: Frontend Deployment

### Task 3.1: SST Static Site Stack
```typescript
// stacks/WebStack.ts
import { StaticSite, use } from 'sst/constructs';
import { ApiStack } from './ApiStack';

export function WebStack({ stack }) {
  const { api } = use(ApiStack);

  const site = new StaticSite(stack, 'Web', {
    path: 'apps/web',
    buildCommand: 'npm run build',
    buildOutput: 'dist',
    environment: {
      VITE_API_URL: api.url,
    },
    customDomain: stack.stage === 'prod' ? {
      domainName: 'app.yourcompany.com',
      hostedZone: 'yourcompany.com',
    } : undefined,
  });

  stack.addOutputs({
    WebUrl: site.url,
  });
}
```
- [ ] Create WebStack.ts
- [ ] Configure build command
- [ ] Set API URL environment variable
- [ ] Configure custom domain (optional)
- [ ] Test deployment

### Task 3.2: Update Vite Config for Production
```typescript
// apps/web/vite.config.ts
export default defineConfig({
  // ... existing config
  define: {
    'import.meta.env.VITE_API_URL': JSON.stringify(
      process.env.VITE_API_URL || 'http://localhost:3001'
    ),
  },
});
```
- [ ] Update Vite config for env variables
- [ ] Verify API URL injection works
- [ ] Test production build locally

---

## Phase 4: Database Migration

### Task 4.1: Migrate Schema to Neon
- [ ] Update DATABASE_URL to Neon connection string
- [ ] Run `npx prisma migrate deploy`
- [ ] Verify all tables created
- [ ] Run `npx prisma generate`

### Task 4.2: Seed Production Data (if needed)
- [ ] Create initial admin user
- [ ] Create default workflows (if any)
- [ ] Verify data integrity

### Task 4.3: Data Migration from EC2 (if applicable)
- [ ] Export data from EC2 PostgreSQL: `pg_dump`
- [ ] Import to Neon: `psql < dump.sql`
- [ ] Verify record counts match
- [ ] Test application with migrated data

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
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - run: npm ci

      - name: Deploy to AWS
        run: npx sst deploy --stage ${{ github.ref == 'refs/heads/main' && 'prod' || 'dev' }}
        env:
          AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
```
- [ ] Create .github/workflows/deploy.yml
- [ ] Add AWS credentials to GitHub secrets
- [ ] Test deployment on PR (dev stage)
- [ ] Test deployment on merge (prod stage)

### Task 5.2: Database Migrations in CI
```yaml
# Add to deploy.yml
- name: Run migrations
  run: npx prisma migrate deploy
  env:
    DATABASE_URL: ${{ secrets.DATABASE_URL }}
```
- [ ] Add migration step to workflow
- [ ] Store DATABASE_URL in GitHub secrets
- [ ] Test migration on deployment

---

## Phase 6: Monitoring & Observability

### Task 6.1: CloudWatch Dashboard
- [ ] Create dashboard with:
  - Lambda invocations
  - Lambda errors
  - Lambda duration
  - API Gateway latency
  - API Gateway 4xx/5xx errors
- [ ] Save dashboard configuration

### Task 6.2: CloudWatch Alarms
- [ ] Lambda errors > 10/hour
- [ ] API Gateway 5xx > 1%
- [ ] Lambda duration > 10s
- [ ] Set up SNS notifications

### Task 6.3: Cost Monitoring
- [ ] Create AWS Budget: $20/month warning
- [ ] Create AWS Budget: $50/month limit
- [ ] Enable Cost Explorer tags

---

## Phase 7: Cold Start Optimization

### Task 7.1: Bundle Optimization
- [ ] Analyze bundle size: `sst build`
- [ ] Exclude unnecessary dependencies
- [ ] Consider Prisma Data Proxy (reduces bundle)

### Task 7.2: Warm-up Schedule
```typescript
// stacks/ApiStack.ts - add to function config
warmingSchedule: 'rate(5 minutes)',
```
- [ ] Add warming schedule to API function
- [ ] Verify Lambda stays warm
- [ ] Measure cold start frequency

### Task 7.3: Provisioned Concurrency (if needed)
```typescript
// Only if cold starts are problematic
provisionedConcurrency: 1,
```
- [ ] Evaluate if needed after launch
- [ ] Configure if user feedback indicates issues
- [ ] Monitor costs

---

## Verification Checklist

### Functional
- [ ] All API endpoints respond correctly
- [ ] Authentication works end-to-end
- [ ] Database operations succeed
- [ ] Frontend loads and renders
- [ ] CORS configured correctly

### Performance
- [ ] Cold start < 2 seconds
- [ ] Warm response < 500ms
- [ ] Frontend loads < 3 seconds

### Operations
- [ ] Deployments work via GitHub Actions
- [ ] Logs visible in CloudWatch
- [ ] Alerts configured and tested
- [ ] Cost tracking enabled

### Security
- [ ] HTTPS enforced
- [ ] JWT validation working
- [ ] Database credentials in SSM (not code)
- [ ] API Gateway rate limiting enabled

---

## Rollback Procedure

If issues arise:

1. **Quick Rollback:**
   ```bash
   sst deploy --stage prod --from <previous-git-sha>
   ```

2. **Database Rollback:**
   - Neon has point-in-time recovery
   - Restore to before migration

3. **Full Rollback to EC2:**
   - Export Neon database
   - Deploy EC2 stack
   - Import data
   - Update DNS
