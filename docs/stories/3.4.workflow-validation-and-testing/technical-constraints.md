# Technical Constraints

[Source: architecture/coding-standards.md]

## Critical Fullstack Rules

- **Type Sharing:** Define all validation types in `packages/shared` and import from there
- **Validation:** Use Zod schemas for all user input validation (both frontend and backend)
- **API Calls:** Never make direct HTTP calls - use the service layer (`workflowService.ts`)
- **Error Handling:** All API routes must use standard error handler middleware
- **Database Transactions:** Dry-run operations must use read-only transactions or in-memory simulation
- **State Updates:** Never mutate state directly - use Zustand actions with immer

## Naming Conventions
[Source: architecture/coding-standards.md#naming-conventions]

- Components: PascalCase (e.g., `WorkflowValidationPanel.tsx`)
- Hooks: camelCase with 'use' prefix (e.g., `useWorkflowValidation.ts`)
- API Routes: kebab-case (e.g., `/workflows/:id/dry-run`)
- Database Tables: snake_case (already defined in schema)
