# Testing

## Testing Strategy [Source: docs/architecture/testing-strategy.md]

**Backend Testing:**
- **Location:** `apps/api/tests/integration/api/workflow.test.ts`
- **Framework:** Jest 29.7+ [Source: docs/architecture/tech-stack.md]
- **Coverage Requirements:** Unit tests for service methods, integration tests for API endpoints
- **Test Database:** Use test database with migrations applied
- **Fixtures:** Create workflow fixtures with different product lines, statuses, versions

**Frontend Testing:**
- **Location:** `apps/web/tests/`
  - Unit tests: `apps/web/tests/unit/stores/workflowStore.library.test.ts`
  - Integration tests: `apps/web/tests/integration/WorkflowLibrary.test.tsx`
- **Framework:** Vitest 1.2+ [Source: docs/architecture/tech-stack.md]
- **Test Structure:** Follow existing pattern from Story 3.2 tests

**Key Test Scenarios:**
1. Workflow library filtering by product line, status, search query
2. Archive workflow - verify isActive flag and status update
3. Publish workflow - verify status transition and validation
4. Version history retrieval - verify all versions returned
5. Rollback workflow - verify new version created with old content
6. Export workflow - verify WorkflowExport JSON structure
7. Import workflow - verify validation and creation
8. Analytics calculation - verify usage counts and success rates
9. Component-based search - verify workflows found by component ID
10. Import validation - reject invalid workflow JSON
11. Authorization tests - verify only workflow owner or Admin can publish/archive/rollback
12. Edge case - rollback to non-existent version returns 404
13. Analytics time-range filtering - verify date filters work correctly

## Coding Standards [Source: docs/architecture/coding-standards.md]

**Critical Rules:**
- **Type Sharing:** Define all new types in `packages/shared/src/types/workflow.ts`
- **API Calls:** Use `workflowService.ts`, never direct axios calls
- **Validation:** Use Zod schemas for all API input validation
- **Error Handling:** All API routes must use standard error handler middleware
- **Database Transactions:** Use Prisma transactions for rollback operations
- **State Management:** Use Zustand immer middleware, never mutate state directly

**Naming Conventions:**
- Components: PascalCase (e.g., `WorkflowLibrary.tsx`)
- Hooks: camelCase with 'use' prefix (e.g., `useWorkflowLibrary.ts`)
- API Routes: kebab-case (e.g., `/workflows/library`)
- Database columns: snake_case (e.g., `product_line`)

## Dependencies

**Backend:** [Source: docs/architecture/tech-stack.md]
- Prisma 5.7+ (ORM)
- Zod 3.22+ (validation)
- Express 4.18+ (HTTP server)
- Jest 29.7+ (testing)

**Frontend:** [Source: docs/architecture/tech-stack.md]
- React 18.2+
- Material-UI 5.15+
- Zustand 4.4+ (state management)
- React Hook Form 7.48+ (form handling)
- TanStack Query 5.17+ (data fetching)
- Vitest 1.2+ (testing)
- Recharts 2.10+ for analytics charts (add to package.json if not present)

**Note:** All major dependencies already installed per Story 3.2. Recharts may need to be added to package.json for analytics visualization.
