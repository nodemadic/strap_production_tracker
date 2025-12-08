# Tech Stack

## Core Technology Stack

| Category | Technology | Version | Purpose | Rationale |
|----------|------------|---------|---------|-----------|
| **Frontend** |
| Language | TypeScript | 5.3+ | Type-safe frontend development | Prevents runtime errors, improves IDE support |
| Framework | React | 18.2+ | UI component framework | Mature ecosystem, excellent drag-and-drop libraries |
| UI Library | Material-UI (MUI) | 5.15+ | Pre-built UI components | Industrial aesthetic, comprehensive component set |
| State | Zustand | 4.4+ | Client state management | Simpler than Redux, TypeScript-first |
| Server State | TanStack Query | 5.17+ | API caching & sync | Optimistic updates, cache invalidation |
| Build Tool | Vite | 5.0+ | Frontend bundler | Fast HMR, ESM-native |
| **Backend** |
| Language | TypeScript | 5.3+ | Type-safe backend | Code sharing with frontend |
| Framework | Express | 4.18+ | HTTP server | Mature, extensive middleware ecosystem |
| ORM | Prisma | 6.17+ | Database toolkit | Type-safe queries, migrations |
| **Database** |
| Database | SQLite | 3.x | Primary data store | Serverless-compatible, zero-config, portable |
| **Infrastructure** |
| IaC | SST Ion | 3.17+ | Infrastructure as Code | Pulumi-based, serverless-first |
| Cloud SDK | Pulumi AWS | 7.12+ | AWS provisioning | Type-safe infrastructure |
| Containers | Docker | 24+ | Local development | Environment consistency |
| **Authentication** |
| Local/Dev | MockAuthProvider | - | Development auth | Any credentials accepted |
| Production | AWS Cognito | - | Production auth | Managed service, JWKS validation |
| JWT | jsonwebtoken | 9.0+ | Token handling | Stateless, mobile-ready |
| **Real-time** |
| Local | ws (WebSocket) | 8.16+ | Local WebSocket | Native WebSocket server |
| AWS | API Gateway WS | - | Serverless WebSocket | Managed WebSocket with DynamoDB |
| **Queue** |
| Local | In-memory FIFO | - | Local write queue | Mirrors SQS behavior |
| AWS | SQS FIFO | - | Write serialization | Exactly-once, ordered delivery |
| **Storage** |
| Local | Filesystem | - | SQLite persistence | Docker volume mount |
| AWS | S3 | - | SQLite + static files | Versioning, encryption |
| **Testing** |
| Backend | Jest | 29.7+ | Unit/integration tests | Extensive mocking, wide adoption |
| Frontend | Vitest | 1.2+ | Component tests | Fast, ESM-native, Jest-compatible |
| HTTP | Supertest | 6.3+ | API testing | HTTP assertions |

## Frontend Libraries

| Category | Technology | Version | Purpose |
|----------|------------|---------|---------|
| Drag & Drop | @dnd-kit | 6.1+ | Kanban board interactions |
| Forms | React Hook Form | 7.48+ | Form state management |
| Validation | Zod | 3.22+ | Schema validation |
| HTTP | Axios | 1.6+ | API requests |
| Charts | Recharts | 2.10+ | Data visualization |
| Icons | @mui/icons-material | 5.15+ | Material Design icons |
| Data Grid | @mui/x-data-grid | 6.18+ | Advanced tables |
| Dates | date-fns | 2.30+ | Date manipulation |
| Styling | Emotion | 11.11+ | CSS-in-JS (MUI integration) |

## Backend Libraries

| Category | Technology | Version | Purpose |
|----------|------------|---------|---------|
| Security | Helmet | 7.1+ | HTTP security headers |
| Rate Limiting | express-rate-limit | 7.1+ | API rate limiting |
| Passwords | bcrypt | 5.1+ | Password hashing |
| UUID | uuid | 9.0+ | ID generation |
| Logging | winston | 3.11+ | Structured logging |
| Lambda | serverless-http | 3.2+ | Express to Lambda adapter |
| JWKS | jwks-rsa | 3.1+ | Cognito JWT validation |

## AWS SDK Packages

| Package | Purpose |
|---------|---------|
| @aws-sdk/client-s3 | S3 operations (database storage) |
| @aws-sdk/client-sqs | SQS operations (write queue) |
| @aws-sdk/client-dynamodb | DynamoDB operations (connections) |
| @aws-sdk/lib-dynamodb | DynamoDB document client |
| @aws-sdk/client-apigatewaymanagementapi | WebSocket broadcasts |
| @aws-sdk/client-cognito-identity-provider | Cognito authentication |

## Development Tools

| Category | Technology | Version | Purpose |
|----------|------------|---------|---------|
| Package Manager | pnpm | 8.14+ | Fast, disk-efficient |
| Hot Reload | nodemon | 3.0+ | Backend auto-restart |
| TypeScript | ts-node | 10.9+ | Run TS directly |
| Linting | ESLint | 8.56+ | Code quality |
| CI/CD | GitHub Actions | - | Automated deployment |
| Monitoring | CloudWatch | - | AWS logging/metrics |

## Architecture Decisions

### Why SQLite?

| Factor | Benefit |
|--------|---------|
| **Serverless-native** | No connection pooling issues with Lambda |
| **Zero-config** | No database server to manage |
| **Portable** | Single file, easy backup/restore |
| **Cost** | No RDS charges, only S3 storage |
| **Performance** | Fast reads from Lambda `/tmp` cache |

**Trade-offs:**
- Single-writer constraint (solved with CQRS + FIFO queue)
- Eventual consistency on writes (solved with WebSocket broadcasts)
- No advanced PostgreSQL features (acceptable for this use case)

### Why CQRS Pattern?

| Factor | Benefit |
|--------|---------|
| **SQLite constraint** | Single writer enforced via queue |
| **Scalable reads** | Multiple Lambdas read from cache |
| **Consistency** | FIFO queue guarantees ordering |
| **Simplicity** | Clear separation of read/write paths |

### Why Environment Parity?

| Factor | Benefit |
|--------|---------|
| **Catch bugs early** | CQRS issues surface in local dev |
| **Consistent mental model** | One architecture to understand |
| **Simplified testing** | Same patterns everywhere |
| **Reduced surprises** | What works locally works in AWS |

## Removed Technologies

The following were removed to achieve environment parity:

| Technology | Reason for Removal |
|------------|-------------------|
| PostgreSQL | Replaced by SQLite for serverless compatibility |
| Redis | Not needed; WebSocket connections in DynamoDB |
| Socket.io | Replaced by native WebSocket + API Gateway WS |
| ECS Fargate | Replaced by Lambda functions |
| RDS | Replaced by SQLite on S3 |

## Version Constraints

All packages follow semantic versioning. Key constraints:

```json
{
  "engines": {
    "node": ">=20.0.0",
    "pnpm": ">=8.0.0"
  }
}
```

- **Node.js 20.x** - Required for Lambda runtime and modern ES features
- **pnpm 8.x** - Required for workspace management
- **SST 3.17+** - Required for Ion (Pulumi-based) infrastructure
