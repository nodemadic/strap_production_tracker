# Testing

## Test Locations and Standards

**Backend Unit Tests** [Source: architecture/testing-strategy.md]
- Location: apps/api/tests/unit/services/strap.service.test.ts
- Framework: Jest 29.7+
- Coverage: All service methods, UID generation, validation logic
- Mocking: Mock StrapRepository, WorkflowService, InventoryService

**Frontend Unit Tests** [Source: architecture/testing-strategy.md]
- Location: apps/web/tests/unit/components/StrapCreateForm.test.tsx
- Framework: Vitest 1.2+ with React Testing Library
- Coverage: Form validation, user interactions, error states
- Mocking: Mock strapService, useKanbanStore

**Backend Integration Tests** [Source: architecture/testing-strategy.md]
- Location: apps/api/tests/integration/api/strap-creation.test.ts
- Framework: Jest with Supertest
- Coverage: Full API endpoint testing with real database
- Setup: Use test database with fixtures

## Testing Requirements

**Must Test:**
- UID uniqueness and format validation
- Workflow active status validation
- Inventory availability validation with specific scenarios
- Component pre-allocation from workflow step 0
- Transaction rollback on errors for batch creation
- WebSocket event broadcasting
- Form validation on frontend
- Optimistic UI updates and reconciliation
- Error notification display

**Test Data Fixtures:**
- Active and inactive workflows
- Components with varying stock levels
- Valid and invalid request payloads
