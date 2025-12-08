# Technical Assumptions

## Repository Structure: Monorepo
Single repository containing frontend, backend, and infrastructure code. This simplifies initial development and deployment while maintaining the option to split services later if needed.

## Service Architecture
**Monolithic application with modular design** - Single deployable unit with clear module boundaries for workflows, inventory, PCB tracking, and orders. This approach balances simplicity for MVP with future microservice migration paths. The API-first design with mobile-optimized endpoints ensures clean separation and future mobile app compatibility.

**CQRS Pattern** - Command Query Responsibility Segregation separates read and write operations to handle SQLite's single-writer constraint. Writes are queued (SQS FIFO in AWS, in-memory FIFO locally) and processed by a single writer, while reads are served directly from cached SQLite.

## Testing Requirements
**Unit + Integration testing focus** - Comprehensive unit tests for business logic (workflow rules, inventory calculations, PCB state management) plus integration tests for critical paths (order-to-fulfillment, PCB lifecycle). E2E testing for major user workflows. Manual testing convenience methods for workflow validation. All tests run within Docker containers.

## Additional Technical Assumptions and Requests

**Development Environment:**
- **Docker-first development** - All dependencies contained in Docker, zero local installations required
- Docker Compose for service orchestration (API, Web)
- Hot-reload support within containers for development efficiency
- Consistent environment across all developers and CI/CD
- Local environment mirrors AWS serverless architecture (CQRS pattern parity)

**Frontend Stack:**
- React with TypeScript for type safety and developer experience
- @dnd-kit for drag-and-drop functionality (replaces React Beautiful DnD)
- Material-UI (MUI) component library for consistent UI
- TanStack Query for API caching and server state management
- Zustand for client state management
- WebSocket connection for real-time kanban updates (abstracted for local/AWS)
- All served from Docker container with Node.js base image (local) or CloudFront + S3 (AWS)

**Backend Stack:**
- Node.js with Express and TypeScript for consistency with frontend
- **Mobile-optimized RESTful API** with pagination, field filtering, and response compression
- OpenAPI/Swagger documentation for API contracts (supports mobile team collaboration)
- **SQLite** as the database in all environments (local file, S3 in AWS)
- **CQRS with write queue** - SQS FIFO (AWS) / in-memory FIFO (local) for write serialization
- Native WebSocket (`ws` package) with abstraction layer for local/API Gateway
- All services containerized with appropriate health checks
- Prisma ORM for type-safe database access

**API Design for Mobile Readiness:**
- Stateless authentication (JWT) compatible with mobile apps
- Granular endpoints avoiding over-fetching (important for mobile data usage)
- Consistent error responses and status codes
- **202 Accepted for write operations** (CQRS eventual consistency)
- Offline-capable data sync endpoints (for future mobile offline mode)
- Push notification webhook structure (for future mobile alerts)
- Response caching headers for mobile performance
- File upload endpoints supporting chunked uploads (mobile-friendly)

**Infrastructure & Deployment:**
- **SST Ion v3 (Pulumi-based)** for infrastructure as code
- Docker containers for local development
- GitHub Actions for CI/CD pipeline
- **AWS Lambda** for serverless compute (Reader Lambda, Writer Lambda, WebSocket Lambdas)
- **API Gateway HTTP v2** for REST API
- **API Gateway WebSocket** for real-time connections
- **S3** for SQLite database storage and static frontend hosting
- **SQS FIFO** for write queue with DLQ
- **DynamoDB** for WebSocket connection management
- **CloudFront** for CDN and HTTPS termination
- CloudWatch for logging, metrics, and alarms
- SNS for alert notifications

**Development & Security:**
- Environment-based configuration via Docker environment variables
- JWT-based authentication ready for mobile app integration
- **MockAuthProvider** for local and dev environments
- **CognitoAuthProvider** for production (AWS Cognito with JWKS validation)
- CORS configuration supporting future mobile domains
- Role-based access control (RBAC) middleware
- Database migrations using Prisma (run in containers)
- API rate limiting via API Gateway throttling
- HTTPS enforced via CloudFront

**Docker Configuration:**
- Development containers with mounted volumes for code changes
- Database seed scripts in containers for consistent test data
- Docker health checks for all services
- SQLite database persisted via Docker volume mount

**Environment Parity:**
| Component | Local Docker | AWS Dev | AWS Prod |
|-----------|-------------|---------|----------|
| Database | SQLite (file) | SQLite on S3 | SQLite on S3 |
| Write Queue | In-memory FIFO | SQS FIFO | SQS FIFO |
| WebSocket | Local WS Adapter | API Gateway WS | API Gateway WS |
| Connections | In-memory Map | DynamoDB | DynamoDB |
| Auth | MockAuthProvider | MockAuthProvider | CognitoAuthProvider |
| Storage | Local filesystem | S3 | S3 |
| IaC | Docker Compose | SST Ion | SST Ion |

## Removed Technologies

The following technologies have been removed from the original assumptions:

| Removed | Replaced By | Reason |
|---------|-------------|--------|
| PostgreSQL on AWS RDS | SQLite on S3 | Serverless-compatible, zero idle cost |
| Redis | DynamoDB / In-memory | Managed, serverless connection store |
| Bull/BullMQ | SQS FIFO | Managed, serverless queue |
| Socket.io | Native WebSocket + API Gateway WS | Serverless-compatible |
| AWS CDK | SST Ion (Pulumi-based) | Better DX, serverless-first |
| ECS Fargate | Lambda Functions | Scale-to-zero, cost optimization |
| TypeORM | Prisma | Type-safe, better DX |

See [removed-features.md](../architecture/removed-features.md) for detailed migration information.
