# Dev Notes

## Architecture Overview

### SQLite on S3 Pattern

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
│   (Frontend)  │           │    (REST)     │
│               │           └───────┬───────┘
│  React SPA    │                   │
│  Static files │                   ▼
└───────────────┘           ┌───────────────┐
                            │    Lambda     │
                            │   (Express)   │
                            │               │
                            │  ┌─────────┐  │
                            │  │ SQLite  │  │
                            │  │ (/tmp)  │  │
                            │  └────┬────┘  │
                            └───────┼───────┘
                                    │ sync
                                    ▼
                            ┌───────────────┐
                            │   S3 Bucket   │
                            │  (Database)   │
                            │               │
                            │ strap-db.sqlite│
                            │ (versioned)   │
                            └───────────────┘
```

## Database Migration: PostgreSQL → SQLite

### Schema Changes Required

Prisma supports both PostgreSQL and SQLite, but some adjustments are needed:

| PostgreSQL Feature | SQLite Equivalent | Action Required |
|--------------------|-------------------|-----------------|
| `@db.Decimal(10,2)` | Not supported | Store as INTEGER (cents) or REAL |
| `uuid()` default | Not native | Generate UUID in application code |
| `@db.Char(6)` | Just `String` | Remove `@db.Char` annotation |
| `@db.VarChar(N)` | Just `String` | Remove `@db.VarChar` annotation |
| `@db.Text` | Just `String` | Remove `@db.Text` annotation |
| JSON columns | Supported | Works as-is |
| Enums | Stored as strings | Works as-is |
| `@updatedAt` | Supported | Works as-is |

### Migration Strategy

1. **Create SQLite-specific schema** (`schema.sqlite.prisma`)
2. **Generate migration** for SQLite
3. **Data migration script** to export PostgreSQL → import SQLite
4. **Keep PostgreSQL schema** for local development (optional)

### Decimal Handling Options

**Option A: Store as cents (INTEGER)** - Recommended
```prisma
// Before (PostgreSQL)
currentStock Decimal @default(0) @db.Decimal(10, 2)

// After (SQLite) - store as cents
currentStock Int @default(0)
```
Application code: `stock / 100` for display, `stock * 100` for storage.

**Option B: Store as REAL (floating point)**
```prisma
currentStock Float @default(0)
```
Simpler but potential floating point precision issues.

**Recommendation:** Option A (cents as INTEGER) for financial accuracy.

### UUID Generation

SQLite doesn't have native UUID generation. Options:

1. **Generate in Prisma middleware** (recommended)
```typescript
prisma.$use(async (params, next) => {
  if (params.action === 'create' && !params.args.data.id) {
    params.args.data.id = crypto.randomUUID();
  }
  return next(params);
});
```

2. **Use cuid() instead**
```prisma
id String @id @default(cuid())
```

## S3 Sync Implementation

### Sync Strategy: Hybrid Approach

```typescript
// libs/sqlite-s3.ts
import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import Database from 'better-sqlite3';
import fs from 'fs';

const S3_BUCKET = process.env.SQLITE_S3_BUCKET!;
const S3_KEY = 'strap-tracker.sqlite';
const LOCAL_PATH = '/tmp/strap-tracker.sqlite';

let db: Database.Database | null = null;
let lastSyncTime = 0;
const SYNC_INTERVAL = 5000; // 5 seconds

export async function getDatabase(): Promise<Database.Database> {
  if (db) return db;

  // Download from S3 on cold start
  const s3 = new S3Client({});
  try {
    const response = await s3.send(new GetObjectCommand({
      Bucket: S3_BUCKET,
      Key: S3_KEY,
    }));
    const body = await response.Body?.transformToByteArray();
    if (body) {
      fs.writeFileSync(LOCAL_PATH, Buffer.from(body));
    }
  } catch (err: any) {
    if (err.name !== 'NoSuchKey') throw err;
    // First run - create empty database
  }

  db = new Database(LOCAL_PATH);
  return db;
}

export async function syncToS3(): Promise<void> {
  if (!db) return;

  const s3 = new S3Client({});
  const data = fs.readFileSync(LOCAL_PATH);

  await s3.send(new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: S3_KEY,
    Body: data,
  }));

  lastSyncTime = Date.now();
}

// Call after write operations
export async function maybeSyncToS3(): Promise<void> {
  if (Date.now() - lastSyncTime > SYNC_INTERVAL) {
    await syncToS3();
  }
}
```

### Write-Through Pattern

For critical writes, sync immediately:

```typescript
// In service layer
async function createStrap(data: StrapInput) {
  const strap = await prisma.strap.create({ data });
  await syncToS3(); // Immediate sync for important data
  return strap;
}
```

### Lambda Shutdown Hook

Sync on Lambda freeze:

```typescript
// lambda.ts
process.on('SIGTERM', async () => {
  await syncToS3();
  process.exit(0);
});
```

## SST Configuration

### Project Structure

```
/
├── sst.config.ts
├── stacks/
│   ├── Database.ts      # S3 bucket for SQLite
│   ├── Api.ts           # Lambda + API Gateway
│   └── Web.ts           # S3 + CloudFront for frontend
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── lambda.ts        # Lambda entry point
│   │   │   └── lib/
│   │   │       └── sqlite-s3.ts # S3 sync logic
│   │   └── prisma/
│   │       ├── schema.prisma         # PostgreSQL (dev)
│   │       └── schema.sqlite.prisma  # SQLite (prod)
│   └── web/
└── packages/
```

### SST Stack: Database (S3)

```typescript
// stacks/Database.ts
import { Bucket, StackContext } from 'sst/constructs';

export function DatabaseStack({ stack }: StackContext) {
  const bucket = new Bucket(stack, 'Database', {
    versioning: true, // Point-in-time recovery
    cors: false,      // No direct access needed
  });

  return { bucket };
}
```

### SST Stack: API

```typescript
// stacks/Api.ts
import { Api, use, StackContext } from 'sst/constructs';
import { DatabaseStack } from './Database';

export function ApiStack({ stack }: StackContext) {
  const { bucket } = use(DatabaseStack);

  const api = new Api(stack, 'Api', {
    defaults: {
      function: {
        runtime: 'nodejs20.x',
        timeout: '30 seconds',
        memorySize: 1024, // More memory = faster cold starts
        environment: {
          SQLITE_S3_BUCKET: bucket.bucketName,
          NODE_ENV: 'production',
        },
      },
    },
    routes: {
      'ANY /{proxy+}': {
        function: {
          handler: 'apps/api/src/lambda.handler',
        },
      },
    },
  });

  // Grant Lambda access to S3 bucket
  api.attachPermissions([bucket]);

  stack.addOutputs({
    ApiUrl: api.url,
  });

  return { api };
}
```

### SST Stack: Web (Frontend)

```typescript
// stacks/Web.ts
import { StaticSite, use, StackContext } from 'sst/constructs';
import { ApiStack } from './Api';

export function WebStack({ stack }: StackContext) {
  const { api } = use(ApiStack);

  const site = new StaticSite(stack, 'Web', {
    path: 'apps/web',
    buildCommand: 'npm run build',
    buildOutput: 'dist',
    environment: {
      VITE_API_URL: api.url,
    },
  });

  stack.addOutputs({
    WebUrl: site.url,
  });

  return { site };
}
```

### Lambda Entry Point

```typescript
// apps/api/src/lambda.ts
import serverless from 'serverless-http';
import { getDatabase, syncToS3 } from './lib/sqlite-s3';
import app from './app';

// Initialize database on cold start
let initialized = false;

async function initializeDb() {
  if (initialized) return;
  await getDatabase();
  initialized = true;
}

// Wrap Express app
const serverlessHandler = serverless(app, {
  request: (request, event, context) => {
    context.callbackWaitsForEmptyEventLoop = false;
  },
});

export const handler = async (event: any, context: any) => {
  await initializeDb();
  const response = await serverlessHandler(event, context);

  // Background sync (don't await - let Lambda handle in background)
  syncToS3().catch(console.error);

  return response;
};

// Sync on shutdown
process.on('SIGTERM', async () => {
  await syncToS3();
});
```

## Performance Expectations

### Cold Start Breakdown

| Phase | Time | Notes |
|-------|------|-------|
| Lambda initialization | 500-1000ms | Node.js runtime + code |
| S3 download (5MB DB) | 25-50ms | S3 is fast |
| S3 download (50MB DB) | 100-300ms | Still fast |
| SQLite open | 10-50ms | Memory-mapped |
| **Total** | **1-3 seconds** | Well under 5s target |

### Warm Performance

| Operation | Expected Latency |
|-----------|------------------|
| Simple SELECT | <1ms |
| INSERT/UPDATE | <1ms |
| Complex JOIN | 1-5ms |
| Full API request | 50-100ms (including overhead) |

### Database Size Projections

| Timeframe | Estimated Records | Est. DB Size |
|-----------|-------------------|--------------|
| Year 1 | ~10,000 total | 3-5 MB |
| Year 3 | ~50,000 total | 15-25 MB |
| Year 5 | ~100,000 total | 30-50 MB |

Lambda `/tmp` limit is 512MB. Plenty of headroom.

## Cost Breakdown

### Monthly Costs at Various Usage Levels

| Component | Idle | Light (100 req/day) | Medium (1000 req/day) |
|-----------|------|---------------------|----------------------|
| Lambda | $0 | $0.01 | $0.10 |
| API Gateway | $0 | $0.10 | $1.00 |
| S3 (storage) | $0.02 | $0.02 | $0.05 |
| S3 (requests) | $0 | $0.01 | $0.05 |
| CloudFront | $0.50 | $0.50 | $1.00 |
| **Total** | **~$0.52** | **~$0.64** | **~$2.20** |

### Free Tier Coverage

AWS Free Tier (first 12 months) covers:
- 1M Lambda requests/month
- 1M API Gateway requests/month
- 5GB S3 storage
- 50GB CloudFront data transfer

Your usage will likely stay within free tier indefinitely.

## Local Development

### Option A: Keep PostgreSQL for Dev

Use different Prisma schemas:
- `schema.prisma` → PostgreSQL (local Docker)
- `schema.sqlite.prisma` → SQLite (production)

```bash
# Local development (PostgreSQL)
npm run dev

# Test SQLite locally
DATABASE_PROVIDER=sqlite npm run dev
```

### Option B: Use SQLite Everywhere

Simpler but requires completing migration first.

```bash
# Local development (SQLite file)
DATABASE_URL="file:./dev.db" npm run dev
```

## Deployment Commands

```bash
# Install SST
npm install sst --save-dev

# Initialize
npx sst init

# Live development (changes reflect instantly)
npx sst dev

# Deploy to dev stage
npx sst deploy --stage dev

# Deploy to production
npx sst deploy --stage prod

# Remove deployment
npx sst remove --stage dev
```

## Troubleshooting

### Cold Start Too Slow

1. Increase Lambda memory (1024MB → 2048MB) - CPU scales with memory
2. Check S3 bucket region matches Lambda region
3. Reduce database size (archive old audit logs)

### Database Corruption

S3 versioning is enabled. To restore:
1. List versions: `aws s3api list-object-versions --bucket <bucket>`
2. Restore: `aws s3api get-object --bucket <bucket> --key strap-tracker.sqlite --version-id <id> restored.sqlite`

### Concurrent Write Conflicts

For 5 users, this is unlikely. If it occurs:
1. SQLite has automatic retry with busy timeout
2. Configure: `db.pragma('busy_timeout = 5000')`
3. Implement application-level retry

## Bootstrap and API Seeding

### Empty Database on Launch

The production SQLite database starts **completely empty**. There is no data migration from the development PostgreSQL database. This simplifies deployment and ensures a clean production environment.

### First Admin User Creation

The bootstrap endpoint allows creating the first admin user when the database is empty:

```typescript
// POST /api/v1/bootstrap
// Only works when user count is 0

// Option 1: Request body
{
  "email": "admin@example.com",
  "password": "SecurePassword123!",
  "name": "Admin User"
}

// Option 2: Environment variables (for automated deployment)
// Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD
// POST /api/v1/bootstrap with empty body reads from env vars
```

### API-Based Seeding (Admin Only)

After creating the first admin user, test/demo data can be populated via API:

```typescript
// POST /api/v1/admin/seed
// Requires: Authorization: Bearer <admin-jwt>

// Request body
{
  "preset": "demo"  // 'minimal' | 'demo' | 'full'
}

// Response
{
  "success": true,
  "created": {
    "users": 3,
    "components": 28,
    "workflows": 3,
    "pcbs": 65,
    "straps": 64,
    "productLines": 3
  }
}
```

**Preset Levels:**
- `minimal`: 1 additional user, 5 components, 1 workflow
- `demo`: 3 users, all components, 3 workflows, sample straps (default)
- `full`: Complete seed data matching development environment

### Empty State Handling

The frontend must gracefully handle empty database states:

- **Dashboard**: "Welcome! Get started by creating your first workflow."
- **Inventory**: "No components yet. Add your first component to begin."
- **Workflows**: "No workflows defined. Create a workflow to start production."
- **Kanban**: "No straps in production. Create straps from an active workflow."

### First Deployment Procedure

1. Deploy application via GitHub Actions CI/CD
2. Verify deployment successful (check CloudWatch logs)
3. Create first admin user:
   ```bash
   curl -X POST https://<api-url>/api/v1/bootstrap \
     -H "Content-Type: application/json" \
     -d '{"email":"admin@company.com","password":"SecurePass123!","name":"Admin"}'
   ```
4. Login and obtain JWT token
5. (Optional) Seed demo data:
   ```bash
   curl -X POST https://<api-url>/api/v1/admin/seed \
     -H "Authorization: Bearer <jwt-token>" \
     -H "Content-Type: application/json" \
     -d '{"preset":"demo"}'
   ```

## References

- [Litestream](https://litestream.io/) - SQLite streaming replication to S3
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) - Fast SQLite for Node.js
- [SST Documentation](https://docs.sst.dev/) - Serverless Stack framework
- [Prisma SQLite Guide](https://www.prisma.io/docs/concepts/database-connectors/sqlite)
