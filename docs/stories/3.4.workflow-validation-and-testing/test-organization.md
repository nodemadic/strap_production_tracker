# Test Organization

**Backend Tests:**
- Unit tests: `apps/api/tests/unit/services/`
  - `workflow-validation.service.test.ts` (UPDATE - add new validation tests)
  - `workflow-test-data.service.test.ts` (CREATE)
- Integration tests: `apps/api/tests/integration/api/workflow.test.ts` (UPDATE)
- Use Jest as testing framework
- Mock Prisma client and other external dependencies for unit tests
- Use test database for integration tests

**Frontend Tests:**
- Unit tests: `apps/web/tests/unit/components/workflow/`
  - `WorkflowValidationPanel.test.tsx` (CREATE)
  - `DryRunDebugger.test.tsx` (CREATE)
  - `TestDataGenerator.test.tsx` (CREATE)
  - `PerformanceAnalysis.test.tsx` (CREATE)
  - `ValidationHistory.test.tsx` (CREATE)
- Integration tests: `apps/web/tests/integration/`
- Use Vitest as testing framework
- Mock API calls using MSW (Mock Service Worker) or similar
- Test user interactions with React Testing Library
