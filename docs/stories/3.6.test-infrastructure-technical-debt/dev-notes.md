# Dev Notes

## Testing Standards
[Source: architecture/testing-strategy.md]

**Test Organization:**
- Frontend tests location: `apps/web/tests/` with subdirectories:
  - `unit/` - for components, hooks, stores
  - `integration/` - for integration tests
  - `setup.ts` - test configuration
- Backend tests location: `apps/api/tests/` with subdirectories:
  - `unit/services/` - service layer tests
  - `unit/utils/` - utility tests
  - `integration/api/` - API endpoint tests
  - `integration/database/` - database tests
  - `fixtures/` - test data fixtures

**Testing Frameworks:**
- Backend (API): Jest framework (`npm test` in package.json)
- Frontend (Web): Vitest framework (`npm test` in package.json)
- Testing Library for React component testing

## Docker Testing Requirements
[Source: architecture/docker-workflow.md]

**CRITICAL: All tests MUST run inside Docker containers**

Test execution commands:
```bash
# Backend tests
docker exec strap-tracker-api npm test

# Frontend tests
docker exec strap-tracker-web npm test

# Generate Prisma client if needed
docker exec strap-tracker-api npx prisma generate --schema=src/prisma/schema.prisma
```

**Common Docker test issues:**
- If Prisma client errors: Regenerate inside container
- If module not found: Rebuild container with `docker-compose up -d --build`
- Tests must NOT run locally - only inside containers

## Previous Story Context
[Note: These are observations from test failures, not sourced from story documents]

**Related to Story 3.4 (Workflow Validation):**
- Workflow validation tests exist but have execution issues
- Test infrastructure assumptions about component structures may be outdated

**Related to Story 3.5 (Workflow Library):**
- Library management tests show import/export errors
- Component state management patterns (e.g., `setLoadingHistory`) need verification

## Test File Structure
[Source: architecture/source-tree.md]

**Backend Test Structure:**
```
apps/api/tests/
├── unit/
│   ├── services/          # Service layer tests
│   └── utils/             # Utility tests
├── integration/
│   ├── api/               # API endpoint tests
│   └── database/          # Database tests
├── fixtures/              # Test data
└── setup.ts               # Test configuration
```

**Frontend Test Structure:**
```
apps/web/tests/
├── unit/
│   ├── components/        # Component tests
│   ├── hooks/             # Hook tests
│   └── stores/            # State management tests
├── integration/           # Integration tests
└── setup.ts               # Test configuration (Vitest)
```

## Critical Files to Review

Based on the error analysis:
- `apps/web/src/pages/Inventory/PCBFlashing/index.tsx` - Missing default export
- `apps/web/src/pages/Workflows/WorkflowBuilder.tsx:272` - Missing `setLoadingHistory` state
- `apps/web/tests/` - All test files for import errors
- `apps/api/tests/integration/` - Integration test assertions
- `apps/api/tests/unit/services/workflow-validation.service.test.ts:612` - Performance test timing issue
- Docker configuration files for test execution

## Testing Pyramid Target
[Source: architecture/testing-strategy.md]
- E2E Tests: 10%
- Integration Tests: 30%
- Unit Tests: 60% (30% frontend, 30% backend)

## Current Failure Analysis
[Source: Test run output 2025-10-24, see test output files /tmp/api-test-output.txt and /tmp/web-test-output.txt]

**Baseline Metrics (2025-10-24):**
- Combined pass rate: 72% (604 passing / 835 total, 231 failing)
- API tests: 78% pass rate (383 passing / 490 total, 107 failing)
  - 12 test suites failed, 17 passed (29 total suites)
- Web tests: 64% pass rate (221 passing / 345 total, 124 failing)
  - 23 test suites failed, 8 passed (31 total suites)
  - 1 unhandled promise rejection error detected

**Example Failures (from actual test output):**

1. **Unhandled Promise Rejection (Web):**
   ```
   TypeError: setLoadingHistory is not a function
   at WorkflowBuilder.tsx:272:7
   ```

2. **API Integration Test Failure:**
   ```
   GET /api/v1 should return API information
   Expected: 200, Received: 401
   ```

3. **Performance Test Failure (API):**
   ```
   WorkflowValidationService › executeDryRun
   expect(result.totalExecutionTime).toBeGreaterThan(0)
   Received: 0
   ```

**Known Issues to Fix:**
1. Component export/import mismatches
2. Missing state initialization in tests (`setLoadingHistory` in WorkflowBuilder)
3. Testing library compatibility with MUI (act() warnings)
4. Docker environment test execution
5. Unhandled promise rejections
6. No regression testing process
