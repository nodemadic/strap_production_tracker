# Testing

**Backend Testing Standards** [Source: architecture/testing-strategy.md]
- Test Location: `apps/api/tests/`
  - Unit tests: `apps/api/tests/unit/services/strap.service.test.ts`
  - Integration tests: `apps/api/tests/integration/api/strap.test.ts`
- Framework: Jest 29.7+
- Patterns:
  - Unit tests should mock all external dependencies (database, WebSocket)
  - Integration tests should use test database and actual API calls
  - Use fixtures for test data consistency
  - Test both success and failure scenarios
  - Verify transaction rollback behavior

**Frontend Testing Standards** [Source: architecture/testing-strategy.md]
- Test Location: `apps/web/tests/`
  - Unit tests: `apps/web/tests/unit/components/strap/ScrapStrapDialog.test.tsx`
  - Integration tests: `apps/web/tests/integration/scrap-workflow.test.ts`
- Framework: Vitest 1.2+
- Patterns:
  - Unit tests should mock API service calls
  - Integration tests should test full user workflows
  - Use React Testing Library for component testing
  - Test form validation and error states
  - Verify optimistic UI updates and rollback scenarios

**Test Coverage Requirements**
- Aim for 70%+ code coverage on new code
- All critical paths (scrap with salvage, bulk operations, reversal) must have test coverage
- Edge cases (time window expiration, transaction failures) must be tested

---
