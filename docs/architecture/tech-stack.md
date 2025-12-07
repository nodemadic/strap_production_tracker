# Tech Stack

## Technology Stack Table

| Category | Technology | Version | Purpose | Rationale |
|----------|------------|---------|---------|-----------|
| Frontend Language | TypeScript | 5.3+ | Type-safe frontend development | Prevents runtime errors, improves IDE support, essential for complex drag-and-drop interactions |
| Frontend Framework | React | 18.2+ | UI component framework | Mature ecosystem, excellent drag-and-drop libraries, strong community support |
| UI Component Library | Material-UI (MUI) | 5.15+ | Pre-built UI components | Industrial aesthetic matches requirements, comprehensive component set, excellent data grid |
| State Management | Zustand | 4.4+ | Client state management | Simpler than Redux, TypeScript-first, perfect for kanban board state |
| Backend Language | TypeScript | 5.3+ | Type-safe backend development | Code sharing with frontend, consistent development experience |
| Backend Framework | Express | 4.18+ | HTTP server framework | Mature, simple, extensive middleware ecosystem, team familiarity |
| API Style | REST | OpenAPI 3.0 | API architecture | Simple, well-understood, mobile-friendly with proper design |
| Database | PostgreSQL | 15+ | Primary data store | JSONB for workflows, ACID compliance for inventory accuracy |
| Cache | Redis | 7.2+ | Session store & cache | WebSocket session management, API response caching |
| File Storage | AWS S3 | - | Document/file storage | Scalable, cost-effective, presigned URLs for direct upload |
| Authentication | JWT (jsonwebtoken) | 9.0+ | Token-based auth | Stateless, mobile-ready, pluggable provider architecture |
| Frontend Testing | Vitest | 1.2+ | Unit/integration testing | Fast, ESM-native, Jest-compatible, works great with React |
| Backend Testing | Jest | 29.7+ | Unit/integration testing | Mature, extensive mocking capabilities, wide adoption |
| E2E Testing | *Planned* | - | End-to-end testing | Playwright planned for future implementation |
| Build Tool | Vite | 5.0+ | Frontend build tool | Lightning fast HMR, ESM-based, excellent DX |
| Bundler | esbuild (via Vite) | 0.19+ | JavaScript bundler | Extremely fast builds, built into Vite |
| IaC Tool | SST Ion | 3.17+ | Infrastructure as Code | Pulumi-based, serverless-first, excellent DX for AWS Lambda |
| Cloud Provider SDK | Pulumi AWS | 7.12+ | AWS resource provisioning | Used by SST Ion for type-safe infrastructure |
| CI/CD | GitHub Actions | - | Continuous integration/deployment | Free for public repos, great AWS integration, Docker support |
| Monitoring | CloudWatch | - | Application monitoring | Native AWS integration, cost-effective for low volume |
| Logging | winston + CloudWatch | 3.11+ | Structured logging | Production-grade logging with AWS integration |
| CSS-in-JS | Emotion | 11.11+ | Styling solution | Integrated with MUI, CSS-in-JS approach |

## Additional Key Libraries

| Category | Technology | Version | Purpose | Rationale |
|----------|------------|---------|---------|-----------|
| Drag & Drop | @dnd-kit | 6.1+ | Drag-and-drop library | Modern, accessible, touch-friendly, performant |
| WebSocket | Socket.io | 4.6+ | Real-time communication (local dev) | Reliable fallbacks, room support for production areas |
| WebSocket | API Gateway WebSocket | - | Real-time communication (serverless) | Native AWS serverless WebSocket with DynamoDB connections |
| ORM/Query Builder | Prisma | 6.17+ | Database toolkit | Type-safe queries, migrations, excellent DX |
| API Documentation | Swagger UI Express | 5.0+ | API documentation UI | Interactive API testing, auto-generated from OpenAPI |
| Form Handling | React Hook Form | 7.48+ | Form state management | Performant, minimal re-renders, built-in validation |
| Data Fetching | TanStack Query | 5.17+ | Server state management | Caching, synchronization, optimistic updates |
| Date Handling | date-fns | 2.30+ | Date manipulation | Tree-shakeable, immutable, no moment.js bloat |
| Validation | Zod | 3.22+ | Schema validation | TypeScript-first, works frontend and backend |

## Frontend Libraries

| Category | Technology | Version | Purpose |
|----------|------------|---------|---------|
| MUI Data Grid | @mui/x-data-grid | 6.18+ | Advanced data tables with sorting, filtering |
| MUI Date Pickers | @mui/x-date-pickers | 6.18+ | Date/time input components |
| MUI Icons | @mui/icons-material | 5.15+ | Material Design icons |
| Immutable State | Immer | 10.0+ | Immutable state updates with mutable syntax |
| HTTP Client | Axios | 1.6+ | HTTP requests with interceptors |
| Charting | Recharts | 2.10+ | Data visualization and charts |
| Utilities | Lodash | 4.17+ | Utility functions |
| Expression Parser | expr-eval | 2.0+ | Mathematical expression evaluation |
| Testing - React | @testing-library/react | 14.1+ | React component testing |
| Testing - Mocking | MSW | 2.0+ | API mocking for tests |
| Testing - Accessibility | jest-axe | 8.0+ | Accessibility testing |

## Backend Libraries

| Category | Technology | Version | Purpose |
|----------|------------|---------|---------|
| Security Headers | Helmet | 7.1+ | HTTP security headers |
| Rate Limiting | express-rate-limit | 7.1+ | API rate limiting |
| Password Hashing | bcrypt | 5.1+ | Secure password hashing |
| UUID Generation | uuid | 9.0+ | Unique identifier generation |
| YAML Parsing | yaml | 2.3+ | YAML file handling |
| Testing - HTTP | Supertest | 6.3+ | HTTP assertion testing |
| AWS SDK | @aws-sdk/* | 3.682+ | AWS service clients (S3, SQS, DynamoDB, API Gateway) |
| Lambda Adapter | serverless-http | 3.2+ | Express to Lambda handler adapter |
| JWT JWKS | jwks-rsa | 3.1+ | Cognito JWT validation via JWKS |

## Development Tools

| Category | Technology | Version | Purpose |
|----------|------------|---------|---------|
| Package Manager | pnpm | 8.14+ | Fast, disk-efficient package manager |
| Hot Reload | nodemon | 3.0+ | Backend auto-restart on changes |
| TypeScript Execution | ts-node | 10.9+ | Run TypeScript directly |
| Path Aliases | tsconfig-paths | 4.2+ | TypeScript path alias resolution |
| Linting | ESLint | 8.56+ | Code quality and style enforcement |
| Type Checking | TypeScript | 5.3+ | Static type checking |
