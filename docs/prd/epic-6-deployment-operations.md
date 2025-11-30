# Epic 6: Deployment & Operations

**Goal:** Deploy the Strap Production Tracker application to a cost-optimized AWS infrastructure with automated backups, monitoring, and disaster recovery capabilities. This epic enables production use with a target cost of ~$11/month while maintaining 1-hour RPO for data protection.

## Story 6.1: EC2 Deployment with S3 Backup

As an operations administrator,
I want to deploy the application to a single EC2 instance with automated S3 backups,
so that the system is production-ready with cost-effective data protection.

**Acceptance Criteria:**
1. EC2 instance provisioned with t3.micro (or t3.small if needed)
2. PostgreSQL 15 installed and configured locally on EC2
3. Node.js application deployed via PM2 with auto-restart
4. Nginx reverse proxy configured with SSL/TLS termination
5. Hourly automated database backups to S3
6. S3 lifecycle policy configured (7 days to Glacier, 30 days delete)
7. Restore procedure documented and tested
8. CloudWatch alarms configured for:
   - Disk usage > 80%
   - No backup in 2 hours
   - CPU sustained > 80%
   - Memory > 85%
   - Instance status check failures
9. Security group restricts access appropriately (SSH restricted, HTTP/HTTPS public)
10. SSL/TLS configured via Let's Encrypt with auto-renewal
11. Security hardening applied (fail2ban, disabled root SSH, key-only auth)
12. Disaster recovery runbook documented with RTO < 30 minutes

## Story 6.2: Monitoring and Alerting (Future)

As an operations administrator,
I want comprehensive monitoring and alerting,
so that I can proactively identify and resolve issues.

**Acceptance Criteria:**
1. Application performance metrics collected
2. Error rate monitoring with thresholds
3. Uptime monitoring with external health checks
4. Alert routing to appropriate channels (email, Slack)
5. Dashboard for operational visibility
6. Log aggregation and search capability
7. Performance trend analysis

## Story 6.3: CI/CD Pipeline (Future)

As a developer,
I want automated deployment pipelines,
so that releases are consistent and low-risk.

**Acceptance Criteria:**
1. GitHub Actions workflow for automated testing
2. Automated build and artifact creation
3. Staging environment deployment
4. Production deployment with approval gate
5. Rollback capability for failed deployments
6. Deployment notifications
7. Environment configuration management

## Story 6.4: AWS Cognito Authentication Migration

As a system administrator,
I want to migrate authentication to AWS Cognito using the company's existing auth protocol,
so that the Strap Production Tracker integrates seamlessly with company SSO and benefits from managed authentication services.

**Acceptance Criteria:**
1. New CognitoAuthProvider implements existing AuthProvider interface
2. Authentication uses USER_PASSWORD_AUTH flow against company Cognito User Pool
3. Token refresh uses REFRESH_TOKEN_AUTH flow (no Redis dependency)
4. Factory pattern supports AUTH_PROVIDER=cognito configuration
5. User synchronization creates local records on first Cognito login
6. LocalAuthProvider remains functional for development/testing
7. All existing protected routes work identically with Cognito tokens
8. WebSocket authentication continues working
9. Unit tests with mocked AWS SDK
10. Integration tests with real Cognito
11. Environment variables documented (COGNITO_USER_POOL_ID, COGNITO_CLIENT_ID, COGNITO_REGION)
12. No regression in existing LocalAuthProvider functionality

## Infrastructure Summary

| Component | Specification | Est. Cost/Month |
|-----------|---------------|-----------------|
| EC2 | t3.micro (2 vCPU, 1 GB RAM) | $8.50 |
| EBS | 20 GB gp3 | $1.60 |
| S3 | ~5 GB with lifecycle | $0.15 |
| Data Transfer | Minimal | ~$0.50 |
| **Total** | | **~$11** |

## Technical Decisions

### Why EC2 + Local PostgreSQL vs RDS?
- **Cost:** RDS minimum ~$15/month vs local PostgreSQL $0
- **Simplicity:** Single instance to manage for small-scale production
- **Trade-off:** Accepted risk of single point of failure mitigated by hourly S3 backups

### Why Not ECS Fargate?
- **Cost:** Fargate pricing higher for always-on workloads
- **Complexity:** Overkill for single-instance deployment
- **Future Path:** Can migrate to ECS when scaling requirements emerge

### Data Protection Strategy
- **RPO (Recovery Point Objective):** 1 hour (hourly backups)
- **RTO (Recovery Time Objective):** 30 minutes (fresh EC2 + restore)
- **Backup Retention:** 7 days hot, 30 days total with Glacier transition

## Dependencies

- All development stories (Epics 1-5) completed
- AWS account with appropriate permissions
- Domain name (optional, for SSL)

## Success Metrics

- Application uptime > 99%
- Backup success rate 100%
- Recovery tested and documented
- Monthly cost within $15 budget
