# Acceptance Criteria

## Database Migration
1. Prisma schema successfully migrated from PostgreSQL to SQLite
2. Application launches with empty database (no pre-seeded data required)
3. UUID generation works correctly for all models
4. JSON columns function identically to PostgreSQL

## Initial Data & Bootstrap
30. First admin user can be created via bootstrap API endpoint or environment variable
31. Admin-only API seeding endpoint available for populating test/demo data
32. Application handles empty state gracefully (empty tables, zero counts, helpful empty-state UI)

## Infrastructure
5. SQLite database stored in S3 with versioning enabled
6. Lambda function serves all API endpoints via API Gateway
7. Frontend deployed to S3 and served via CloudFront
8. HTTPS enforced on all endpoints (ACM certificate)

## Performance
9. Cold start time < 5 seconds (target: 1-3 seconds)
10. Warm request latency < 100ms
11. S3 database sync completes < 200ms
12. Frontend initial load < 3 seconds

## Data Durability
13. Database syncs to S3 after write operations
14. S3 versioning enables point-in-time recovery
15. Lambda shutdown handler ensures final sync before freeze
16. No data loss during normal operation

## Cost
17. Idle cost < $2/month
18. Light usage (100 requests/day) cost < $5/month
19. Cost alerts configured at $5 (warning) and $20 (limit)

## CI/CD
20. GitHub Actions deploys automatically on merge to main
21. Tests run before deployment
22. Rollback procedure documented and tested

## Monitoring
23. CloudWatch dashboard shows Lambda and API Gateway metrics
24. Alerts configured for errors and high latency
25. Logs retained for 30 days

## Security
26. S3 database bucket not publicly accessible
27. JWT authentication works end-to-end
28. Secrets stored in SSM Parameter Store (not in code)
29. Lambda has minimal required IAM permissions
