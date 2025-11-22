# Testing Requirements

[Source: architecture/testing-strategy.md]

## Backend Testing

**Unit Tests:**
- Location: `apps/api/tests/unit/services/`
- Mock dependencies (Prisma, other services)
- Test validation algorithms (circular dependency detection, compatibility checks)
- Test dry-run execution engine
- Test test data generation
- Test performance analysis

**Integration Tests:**
- Location: `apps/api/tests/integration/api/`
- Use test database fixtures
- Test complete request/response flow for validation endpoints
- Verify validation results accuracy
- Test dry-run execution with real workflow data

## Frontend Testing

**Unit Tests:**
- Location: `apps/web/tests/unit/components/workflow/`
- Mock API calls and services
- Test user interactions and state updates
- Test validation result display
- Test dry-run debugger controls

**Integration Tests:**
- Location: `apps/web/tests/integration/`
- Test workflow validation flow end-to-end
- Test dry-run execution with step-by-step debugging
- Test validation history viewing

## Testing Tools
[Source: architecture/tech-stack.md]

- **Backend:** Jest for unit and integration testing
- **Frontend:** Vitest for unit and integration testing
- **E2E:** Playwright (not in this story)
