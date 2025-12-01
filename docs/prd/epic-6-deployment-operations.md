# Epic 6: Deployment & Operations

**Goal:** Deploy the Strap Production Tracker application to a true serverless AWS infrastructure that scales to zero when idle, minimizing costs for low-traffic usage (5 users, sporadic access) while maintaining data durability and sub-10-second cold start times.

## Architecture Overview

This deployment uses a **SQLite on S3** pattern - an unconventional but well-suited approach for low-traffic applications requiring:
- Near-zero cost when idle
- AWS-only billing (no third-party services)
- Fast warm performance
- Data durability

### Why SQLite on S3?

| Requirement | SQLite on S3 | Neon (external) | RDS Stop/Start |
|-------------|--------------|-----------------|----------------|
| Cost at idle | ~$0.02/mo | $0 (free tier) | ~$2-3/mo |
| AWS-only billing | ✅ | ❌ | ✅ |
| Cold start | 1-3 seconds | 2-3 seconds | 30-90 seconds |
| Warm latency | <5ms | 20-50ms | 20-50ms |
| Data durability | S3 (11 9's) | Excellent | Excellent |

For 5 users with sporadic usage, SQLite on S3 provides the best balance of cost, performance, and simplicity.

## Story 6.1: Serverless Deployment with SQLite on S3

As a system administrator,
I want to deploy the application using serverless architecture with SQLite persisted to S3,
so that I can eliminate server maintenance, achieve near-zero idle costs, and benefit from automatic scaling.

**Acceptance Criteria:**
1. Prisma schema migrated from PostgreSQL to SQLite
2. SQLite database persisted to S3 with automatic sync
3. Lambda function serves Express API via serverless-http
4. Cold start time < 5 seconds (target: 1-3 seconds)
5. Warm request latency < 100ms
6. Frontend deployed to S3 + CloudFront
7. HTTPS enforced via CloudFront + ACM certificate
8. GitHub Actions CI/CD pipeline for automated deployments
9. CloudWatch monitoring and alerting configured
10. Database backup strategy documented (S3 versioning)
11. Cost alerts configured ($5 warning, $20 limit)

## Story 6.2: Monitoring and Alerting

As an operations administrator,
I want comprehensive monitoring and alerting,
so that I can proactively identify and resolve issues.

**Acceptance Criteria:**
1. CloudWatch dashboard with Lambda metrics (invocations, errors, duration)
2. API Gateway latency and error rate monitoring
3. S3 database sync success tracking
4. Alert routing via SNS (email notifications)
5. Cost anomaly detection enabled
6. Log retention configured (30 days)

## Story 6.3: CI/CD Pipeline

As a developer,
I want automated deployment pipelines,
so that releases are consistent and low-risk.

**Acceptance Criteria:**
1. GitHub Actions workflow for automated testing
2. Automated build and SST deployment
3. Staging environment (`--stage dev`)
4. Production deployment with manual approval (`--stage prod`)
5. Database migration handling in pipeline
6. Rollback capability via git SHA deployment
7. Deployment notifications

## Story 6.4: AWS Cognito Authentication Migration (Future)

As a system administrator,
I want to migrate authentication to AWS Cognito,
so that the Strap Production Tracker integrates with company SSO.

**Acceptance Criteria:**
1. CognitoAuthProvider implements existing AuthProvider interface
2. USER_PASSWORD_AUTH flow against company Cognito User Pool
3. Token refresh via REFRESH_TOKEN_AUTH flow
4. User synchronization on first Cognito login
5. LocalAuthProvider remains functional for development
6. All protected routes work with Cognito tokens
7. Environment variables documented

## Infrastructure Summary

### Serverless Architecture Components

| Component | Service | Est. Cost (Idle) | Est. Cost (Light Use) |
|-----------|---------|------------------|----------------------|
| API | Lambda + API Gateway | $0 | ~$0.50/mo |
| Database | SQLite on S3 | $0.02/mo | $0.05/mo |
| Frontend | S3 + CloudFront | $0.50/mo | $1.00/mo |
| DNS | Route 53 (optional) | $0.50/mo | $0.50/mo |
| Monitoring | CloudWatch | $0 | ~$0.50/mo |
| **Total (Idle)** | | **~$1/mo** | |
| **Total (Light Use)** | | | **~$3/mo** |

### Cost Comparison

| Deployment Model | Idle Cost | Light Use Cost | Cold Start |
|------------------|-----------|----------------|------------|
| **SQLite on S3 (chosen)** | ~$1/mo | ~$3/mo | 1-3s |
| EC2 t3.micro (always on) | $8.50/mo | $11/mo | None |
| Neon + Lambda | ~$0.50/mo | ~$3/mo | 2-3s |
| RDS + Lambda (stop/start) | ~$2/mo | ~$5/mo | 30-90s |

## Technical Decisions

### Why SQLite on S3 vs PostgreSQL?

**Pros:**
- True scale-to-zero (no minimum database cost)
- Faster warm queries (no network latency)
- Simpler architecture (no connection pooling needed)
- S3 durability (99.999999999%)

**Cons:**
- Requires schema migration from PostgreSQL
- Less conventional (fewer Stack Overflow answers)
- Write concurrency limitations (not an issue at 5 users)

**Migration Complexity:** Low - Prisma supports both PostgreSQL and SQLite. Main changes are decimal handling and UUID generation.

### Why Not Neon?

Neon is technically superior but violates the AWS-only billing requirement. If that constraint relaxes, Neon is the recommended alternative (no migration needed, true serverless PostgreSQL).

### Data Protection Strategy

- **Durability:** S3 provides 99.999999999% durability
- **Backup:** S3 versioning enabled (point-in-time recovery)
- **Sync Strategy:** Write-through to S3 on each mutation, async batch sync every 5 seconds
- **Worst Case Data Loss:** 5 seconds (only if Lambda crashes mid-sync)

## Architecture Diagram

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

## Request Flow

### Cold Start (First Request After Idle)
1. API Gateway receives request → triggers Lambda
2. Lambda cold starts (~500ms)
3. Lambda downloads SQLite DB from S3 to `/tmp` (~100-300ms for 50MB)
4. SQLite opens database (~10ms)
5. Query executes (<5ms)
6. Response returned
7. **Total: 1-3 seconds**

### Warm Request
1. API Gateway receives request → triggers warm Lambda
2. SQLite already loaded in `/tmp`
3. Query executes (<5ms)
4. Response returned
5. **Total: 50-100ms**

### Write Flow
1. Write request received
2. SQLite write completes (~1ms)
3. Response sent to user immediately
4. Background: sync SQLite to S3 (~50-100ms, user doesn't wait)

## Dependencies

- All development stories (Epics 1-5) completed
- AWS account with appropriate permissions
- AWS CLI configured locally
- Domain name (optional, for custom domain)

## Success Metrics

- Application available 99.9% of time
- Cold start < 5 seconds
- Warm response < 100ms
- Monthly cost < $5 (light usage)
- Zero data loss incidents
- Successful deployments via CI/CD
