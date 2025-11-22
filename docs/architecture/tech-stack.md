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
| E2E Testing | Playwright | 1.41+ | End-to-end testing | Cross-browser support, reliable, great debugging tools |
| Build Tool | Vite | 5.0+ | Frontend build tool | Lightning fast HMR, ESM-based, excellent DX |
| Bundler | esbuild (via Vite) | 0.19+ | JavaScript bundler | Extremely fast builds, built into Vite |
| IaC Tool | AWS CDK | 2.115+ | Infrastructure as Code | TypeScript-native, better than CloudFormation templates |
| CI/CD | GitHub Actions | - | Continuous integration/deployment | Free for public repos, great AWS integration, Docker support |
| Monitoring | CloudWatch | - | Application monitoring | Native AWS integration, cost-effective for low volume |
| Logging | winston + CloudWatch | 3.11+ | Structured logging | Production-grade logging with AWS integration |
| CSS Framework | Tailwind CSS | 3.4+ | Utility-first CSS | Rapid UI development, small bundle size with purging |

## Additional Key Libraries

| Category | Technology | Version | Purpose | Rationale |
|----------|------------|---------|---------|-----------|
| Drag & Drop | @dnd-kit | 6.1+ | Drag-and-drop library | Modern, accessible, touch-friendly, performant |
| WebSocket | Socket.io | 4.6+ | Real-time communication | Reliable fallbacks, room support for production areas |
| ORM/Query Builder | Prisma | 5.7+ | Database toolkit | Type-safe queries, migrations, excellent DX |
| API Documentation | Swagger UI Express | 5.0+ | API documentation UI | Interactive API testing, auto-generated from OpenAPI |
| Form Handling | React Hook Form | 7.48+ | Form state management | Performant, minimal re-renders, built-in validation |
| Data Fetching | TanStack Query | 5.17+ | Server state management | Caching, synchronization, optimistic updates |
| Date Handling | date-fns | 3.0+ | Date manipulation | Tree-shakeable, immutable, no moment.js bloat |
| Validation | Zod | 3.22+ | Schema validation | TypeScript-first, works frontend and backend |
