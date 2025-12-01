# Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-12-01 | 3.0 | Implementation: Phase 1-3 and Phase 5 complete - Schema, S3 sync, SST stacks, CI/CD workflow | James (Dev Agent) |
| 2025-12-01 | 2.1 | Empty database launch strategy: Removed data migration, added bootstrap API and API-based seeding (AC #30-32) | Sarah (PO Agent) |
| 2025-12-01 | 2.0 | Major architecture revision: PostgreSQL/Neon → SQLite on S3 for true scale-to-zero with AWS-only billing | Winston (Architect) |
| 2025-11-29 | 1.0 | Initial story creation for Epic 6.1 | Sarah (PO Agent) |

## Version 3.0 Changes (2025-12-01) - Implementation

### Files Created/Modified

**Phase 1: Schema Migration**
- `apps/api/src/prisma/schema.sqlite.prisma` - SQLite-compatible Prisma schema
- `packages/shared/src/utils/currency.ts` - Cents conversion utilities
- `packages/shared/src/utils/index.ts` - Utils export
- `apps/api/src/lib/id-generation.ts` - UUID/CUID generation utilities
- `apps/api/tests/unit/utils/currency.test.ts` - Currency utility tests

**Phase 1.4: Bootstrap & Seeding**
- `apps/api/src/services/bootstrap.service.ts` - Bootstrap and seed logic
- `apps/api/src/controllers/bootstrap.controller.ts` - Bootstrap endpoints
- `apps/api/src/routes/v1/bootstrap.routes.ts` - Bootstrap routes
- `apps/api/tests/unit/services/bootstrap.service.test.ts` - Bootstrap tests

**Phase 2: S3 Sync Layer**
- `apps/api/src/lib/sqlite-s3.ts` - S3 sync module
- `apps/api/src/lambda.ts` - Lambda entry point with SIGTERM handler

**Phase 3: SST Infrastructure**
- `sst.config.ts` - SST project configuration
- `stacks/Database.ts` - S3 bucket for SQLite
- `stacks/Api.ts` - Lambda + API Gateway
- `stacks/Web.ts` - Static site + CloudFront

**Phase 5: CI/CD**
- `.github/workflows/deploy.yml` - GitHub Actions workflow

**Modified Files**
- `apps/api/package.json` - Added S3/SQLite/serverless dependencies
- `apps/api/src/utils/prisma.ts` - Updated for SQLite support
- `apps/api/src/routes/v1/index.ts` - Added bootstrap routes
- `packages/shared/src/index.ts` - Export utils
- `package.json` - Added SST dependencies and scripts

### Remaining Tasks
- Phase 4: AWS Prerequisites (manual AWS configuration)
- Phase 6: Monitoring & Alerting
- Phase 7: Testing & Validation (requires deployed environment)
- Phase 8: Documentation & Handoff

---

## Version 2.1 Changes (2025-12-01)

### Empty Database Launch Strategy
- **Previous:** AC #2 assumed data migration from PostgreSQL to SQLite
- **New:** Database launches completely empty; no data migration required

### Key Changes
- Updated AC #2: "Application launches with empty database" (was: "All existing data migrated")
- Added AC #30: Bootstrap endpoint for first admin user creation
- Added AC #31: Admin-only API seeding endpoint for test/demo data
- Added AC #32: Empty state handling across frontend pages
- Removed Task 1.4 (Data Migration Script)
- Added Task 1.4 (Bootstrap and API Seeding Strategy)
- Updated Task 5.3 for empty database CI/CD flow
- Added Dev Notes section on bootstrap and seeding procedures

### Rationale
1. Production environment starts fresh - no legacy data to migrate
2. API-based seeding allows flexible test data population post-deployment
3. Bootstrap endpoint enables secure first-admin creation without hardcoded credentials
4. Empty state handling improves UX for new deployments

---

## Version 2.0 Changes (2025-12-01)

### Architecture Change
- **Previous:** Neon.tech (serverless PostgreSQL) + Lambda + S3/CloudFront
- **New:** SQLite on S3 + Lambda + S3/CloudFront

### Rationale
User requirements clarified:
1. **AWS-only billing** - Neon is a third-party service
2. **Near-zero cost at idle** - Target ~$1/month when not in use
3. **5-10 second cold start acceptable** - SQLite on S3 achieves 1-3s
4. **5 users, sporadic usage** - Ideal fit for SQLite's concurrency model

### Key Changes
- Added Phase 1: Schema Migration (PostgreSQL → SQLite)
- Added decimal-to-cents conversion strategy
- Added UUID generation middleware approach
- Replaced Neon connection with S3 sync layer
- Updated cost projections (now ~$1/month idle vs ~$3/month with Neon)
- Updated performance expectations (warm latency now <5ms vs 20-50ms)

### Trade-offs Documented
- Schema migration required (~2-4 hours)
- Less conventional approach (fewer community resources)
- Write concurrency limitations (non-issue at 5 users)
