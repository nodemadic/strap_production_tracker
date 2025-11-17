# Test Organization

**Backend Tests:**
- Unit tests: `apps/api/tests/unit/services/workflow-validation.service.test.ts`
- Integration tests: `apps/api/tests/integration/api/workflow.test.ts`
- Use Jest as testing framework
- Mock Prisma client and other external dependencies for unit tests
- Use test database for integration tests

**Frontend Tests:**
- Unit tests: `apps/web/tests/unit/components/workflow/`
  - `ResourceConsumptionConfig.test.tsx`
  - `ConsumptionPreview.test.tsx`
  - `ResourceAllocationCheck.test.tsx`
  - `ConsumptionReport.test.tsx`
- Integration tests: `apps/web/tests/integration/`
- Use Vitest as testing framework
- Mock API calls using MSW (Mock Service Worker) or similar
- Test user interactions with React Testing Library
