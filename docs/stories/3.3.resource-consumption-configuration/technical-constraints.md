# Technical Constraints

[Source: architecture/coding-standards.md]

## Critical Fullstack Rules
- **Type Sharing:** Define all workflow types in `packages/shared` and import from there
- **Validation:** Use Zod schemas for all user input validation (both frontend and backend)
- **API Calls:** Never make direct HTTP calls - use the service layer (`workflowService.ts`)
- **Error Handling:** All API routes must use standard error handler middleware
- **Database Transactions:** Complex consumption operations must use Prisma transactions for atomicity
- **State Updates:** Never mutate state directly - use Zustand actions with immer

## Naming Conventions
- Components: PascalCase (e.g., `ResourceConsumptionConfig.tsx`)
- Hooks: camelCase with 'use' prefix (e.g., `useConsumptionPreview.ts`)
- API Routes: kebab-case (e.g., `/workflows/:id/preview-consumption`)
- Database Tables: snake_case (already defined in schema)
