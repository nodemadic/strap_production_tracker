# Dev Notes

## Architecture Decisions

### Database: Neon.tech (Recommended)
- Full PostgreSQL compatibility with Prisma
- Generous free tier (0.5 GB storage, 191 compute hours)
- True serverless (scales to zero)
- Built-in connection pooling
- ~500ms cold start after inactivity

### Infrastructure as Code: SST (Serverless Stack)
- TypeScript-native (matches existing stack)
- Live Lambda development with instant reload
- Built on AWS CDK
- Excellent DX for Node.js applications

### API Implementation: serverless-http wrapper
- Minimal code changes to existing Express app
- Keep existing routes intact
- Easy to test locally
- Can refactor hot paths to native handlers later if needed

### Frontend Hosting: S3 + CloudFront
- AWS-native solution
- Low cost (~$1/month)
- Global CDN
- Easy SSL via ACM

## Migration Scope

### What Changes
| Component | Current | Serverless |
|-----------|---------|------------|
| API server | Express on EC2 | Lambda functions |
| Database | PostgreSQL on EC2 | Neon serverless Postgres |
| Frontend hosting | Nginx on EC2 | S3 + CloudFront |
| Auth | JWT (same) | JWT + API Gateway Authorizer |
| ORM | Prisma (same) | Prisma (same) |
| Backups | Cron + S3 | Automated by DB provider |

### What Stays the Same
- Prisma schema (100% compatible)
- React frontend code
- Business logic
- API route structure
- Authentication flow

## Cold Start Mitigation Strategies

| Strategy | Implementation | Effect |
|----------|----------------|--------|
| Warm-up pings | CloudWatch Events every 5 min | Free, keeps 1 instance warm |
| Smaller bundles | Tree-shaking, exclude dev deps | 200ms → 100ms cold start |
| Lazy loading | Load Prisma on first DB call | Faster initial response |
| Provisioned Concurrency | Keep 1-2 instances warm | Eliminates cold starts (+$15/month) |

**Recommendation:** Start with warm-up pings (free), add Provisioned Concurrency if users complain.

## Cost Projections

### Monthly Cost at Various Scales (with Neon)

| Scale | Requests/day | Lambda | API GW | Neon | S3/CF | Total |
|-------|--------------|--------|--------|------|-------|-------|
| Minimal | 100 | $0.01 | $0.10 | $0 | $0.50 | ~$1 |
| Low | 1,000 | $0.10 | $1.00 | $0 | $1.00 | ~$3 |
| Medium | 10,000 | $1.00 | $10.00 | $19 | $2.00 | ~$32 |
| High | 100,000 | $10.00 | $35.00 | $39 | $5.00 | ~$89 |

## Dependencies

- AWS account with appropriate permissions
- Neon.tech account
- GitHub Actions for CI/CD
- Domain name for CloudFront (optional)
