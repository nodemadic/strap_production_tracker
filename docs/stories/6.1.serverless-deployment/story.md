# Story

**As a** system administrator,
**I want** to deploy the application using serverless architecture with SQLite persisted to S3,
**so that** I can eliminate server maintenance, achieve near-zero idle costs (~$1/month), and benefit from automatic scaling while maintaining fast response times for our 5-user team.

## Context

This story migrates the Strap Production Tracker from a traditional PostgreSQL database to SQLite on S3, enabling true serverless deployment on AWS. This unconventional but effective pattern is ideal for low-traffic applications (5 users, sporadic usage) that require:

- **Near-zero cost when idle** (AWS-only billing requirement)
- **Fast cold starts** (<5 seconds, target 1-3 seconds)
- **Data durability** (S3 provides 11 9's durability)
- **Simple operations** (no database server to manage)

## Key Technical Decisions

### Why SQLite on S3?

| Factor | SQLite on S3 | Neon (PostgreSQL) | RDS Stop/Start |
|--------|--------------|-------------------|----------------|
| Idle cost | ~$0.02/mo | $0 (but external) | ~$2-3/mo |
| AWS-only | ✅ | ❌ | ✅ |
| Cold start | 1-3s | 2-3s | 30-90s |
| Warm latency | <5ms | 20-50ms | 20-50ms |
| Migration needed | Yes | No | No |

### Trade-offs Accepted

1. **Schema migration required** - Prisma supports both, changes are minimal
2. **Write concurrency limitations** - Non-issue at 5 users
3. **Less conventional** - Fewer community resources, but well-documented pattern
