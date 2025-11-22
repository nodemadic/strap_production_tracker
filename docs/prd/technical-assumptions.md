# Technical Assumptions

## Repository Structure: Monorepo
Single repository containing frontend, backend, and infrastructure code. This simplifies initial development and deployment while maintaining the option to split services later if needed.

## Service Architecture
**Monolithic application with modular design** - Single deployable unit with clear module boundaries for workflows, inventory, PCB tracking, and orders. This approach balances simplicity for MVP with future microservice migration paths. The API-first design with mobile-optimized endpoints ensures clean separation and future mobile app compatibility.

## Testing Requirements
**Unit + Integration testing focus** - Comprehensive unit tests for business logic (workflow rules, inventory calculations, PCB state management) plus integration tests for critical paths (order-to-fulfillment, PCB lifecycle). E2E testing for major user workflows. Manual testing convenience methods for workflow validation. All tests run within Docker containers.

## Additional Technical Assumptions and Requests

**Development Environment:**
- **Docker-first development** - All dependencies contained in Docker, zero local installations required
- Docker Compose for multi-service orchestration (database, backend, frontend, Redis)
- Hot-reload support within containers for development efficiency
- Consistent environment across all developers and CI/CD

**Frontend Stack:**
- React with TypeScript for type safety and developer experience
- React Beautiful DnD or similar for drag-and-drop functionality
- Material-UI or Ant Design component library for consistent UI
- React Query for API state management
- WebSocket connection for real-time kanban updates
- All served from Docker container with Node.js base image

**Backend Stack:**
- Node.js with Express and TypeScript for consistency with frontend
- **Mobile-optimized RESTful API** with pagination, field filtering, and response compression
- OpenAPI/Swagger documentation for API contracts (supports mobile team collaboration)
- PostgreSQL on AWS RDS for relational data and JSONB for flexible schemas
- Bull/BullMQ for job queue management (test script execution)
- WebSocket server (Socket.io) with mobile-friendly event structure
- All services containerized with appropriate health checks

**API Design for Mobile Readiness:**
- Stateless authentication (JWT) compatible with mobile apps
- Granular endpoints avoiding over-fetching (important for mobile data usage)
- Consistent error responses and status codes
- Offline-capable data sync endpoints (for future mobile offline mode)
- Push notification webhook structure (for future mobile alerts)
- Response caching headers for mobile performance
- File upload endpoints supporting chunked uploads (mobile-friendly)

**Infrastructure & Deployment:**
- AWS-native deployment using CDK for infrastructure as code
- Docker containers for all services (local and production consistency)
- GitHub Actions for CI/CD pipeline with Docker build/push
- AWS ECS Fargate for serverless container hosting (cost-effective for low volume)
- AWS RDS PostgreSQL with automatic backups
- AWS S3 for file storage with presigned URLs (mobile-compatible)
- CloudWatch for logging and monitoring
- AWS API Gateway for future mobile API versioning

**Development & Security:**
- Environment-based configuration via Docker environment variables
- JWT-based authentication ready for mobile app integration
- CORS configuration supporting future mobile domains
- Role-based access control (RBAC) middleware
- Database migrations using TypeORM or Prisma (run in containers)
- API rate limiting with device-aware limits (mobile vs web)
- HTTPS enforced in production with certificate management

**Docker Configuration:**
- Multi-stage Dockerfiles for optimized production images
- Development containers with mounted volumes for code changes
- Database seed scripts in containers for consistent test data
- Container registry (ECR) for production image storage
- Docker health checks for all services
- Resource limits defined to simulate production constraints
