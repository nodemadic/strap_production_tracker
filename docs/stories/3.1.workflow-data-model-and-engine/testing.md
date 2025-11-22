# Testing

## Testing Strategy Overview

This story follows the testing pyramid strategy with emphasis on backend unit and integration tests.

[Source: docs/architecture/testing-strategy.md#Testing Pyramid]

```
        E2E Tests (10%)
        /              \
    Integration Tests (30%)
    /                      \
Backend Unit (30%)  Backend Unit (30%)
```

## Test Categories

### 1. Repository Unit Tests (30%)

**Location:** `apps/api/tests/unit/repositories/`

**Files:**
- `workflow.repository.test.ts`
- `strap.repository.test.ts`

**Coverage Requirements:**
- All custom repository methods (findByProductLine, getLatestVersion, etc.)
- Transaction parameter support (tx?: Prisma.TransactionClient)
- Filter and query logic
- Edge cases (empty results, null checks)

**Mock Strategy:**
- Mock Prisma client using Jest mocks
- Mock database responses
- Test repository logic in isolation

### 2. Service Unit Tests (30%)

**Location:** `apps/api/tests/unit/services/`

**Files:**
- `workflow.service.test.ts`
- `strap.service.test.ts`

**Coverage Requirements:**
- All service methods (create, update, validate, etc.)
- Business logic validation
- Error handling (AppError throwing)
- Version increment logic (AC #3)
- Step validation logic (AC #1, #2)
- Resource consumption calculation (AC #5)
- State transition validation (AC #4)

**Mock Strategy:**
- Mock repository layer
- Mock Prisma client for transactions
- Test service logic in isolation

### 3. Integration Tests (30%)

**Location:** `apps/api/tests/integration/api/`

**Files:**
- `workflow.test.ts`
- `strap.test.ts`

**Coverage Requirements:**
- All API endpoints (POST, GET, PUT)
- Request/response validation
- Authentication and authorization
- Database operations (create, read, update)
- Workflow versioning (AC #3)
- Step type validation (AC #2)
- Transaction rollback scenarios (AC #7)

**Test Environment:**
- Use real test database in Docker
- Use valid UUID formats for all IDs
- Clean up test data after each test
- Run inside Docker: `docker exec strap-tracker-api npm test -- workflow.test.ts`

### 4. E2E Tests (10%)

**Note:** E2E tests for workflow UI will be implemented in Story 3.2 (Drag-and-Drop Workflow Builder UI).
This story focuses on backend API testing only.

## Required Test Scenarios

### Workflow Creation (AC #1, #2, #3)

**Unit Tests:**
- ✅ Create workflow with valid steps (all four types)
- ✅ Create workflow with version = 1 (first version)
- ✅ Create workflow with incremented version (second+ version)
- ✅ Validate step structure (order, type, requiredComponents)
- ✅ Reject invalid step type
- ✅ Reject non-sequential step order
- ✅ Reject negative estimatedDuration

**Integration Tests:**
- ✅ POST /workflows returns 201 with workflow object
- ✅ POST /workflows validates step types (AC #2)
- ✅ POST /workflows enforces unique (name, version)
- ✅ POST /workflows requires authentication
- ✅ POST /workflows requires Engineer/Admin role

### Workflow Versioning (AC #3)

**Unit Tests:**
- ✅ getLatestVersion() returns highest version
- ✅ createNewVersion() increments version correctly
- ✅ New version doesn't affect existing versions

**Integration Tests:**
- ✅ Create workflow v1, verify version = 1
- ✅ Create workflow v2 with same name, verify version = 2
- ✅ Verify v1 unchanged after v2 creation
- ✅ Strap with v1 snapshot continues executing v1 (not affected by v2)

### Step Validation (AC #1, #2)

**Unit Tests:**
- ✅ validateWorkflowSteps() accepts Manual steps
- ✅ validateWorkflowSteps() accepts ResourceConsumption steps
- ✅ validateWorkflowSteps() accepts QualityGate steps
- ✅ validateWorkflowSteps() accepts PCBAssignment steps
- ✅ validateWorkflowSteps() rejects invalid step type
- ✅ validateWorkflowSteps() validates requiredComponents structure

**Integration Tests:**
- ✅ POST /workflows/:id/validate returns validation results
- ✅ POST /workflows/:id/validate identifies invalid steps

### State Machine (AC #4)

**Unit Tests:**
- ✅ validateStepTransition() allows valid transitions
- ✅ validateStepTransition() blocks transitions from Blocked status
- ✅ validateStepTransition() blocks transitions from Complete status
- ✅ validateStepTransition() validates step index bounds
- ✅ validateStepTransition() validates stepHistory consistency

**Integration Tests:**
- ✅ Advancing strap through workflow steps sequentially
- ✅ Cannot advance blocked strap
- ✅ Cannot advance completed strap
- ✅ Cannot skip steps

### Resource Consumption (AC #5, #7)

**Unit Tests:**
- ✅ consumeStepResources() processes all required components
- ✅ consumeStepResources() skips components with consumeOnComplete = false
- ✅ calculateResourceQuantity() returns correct quantity
- ✅ calculateResourceQuantity() supports parameterization (AC #6)

**Integration Tests:**
- ✅ Advancing step consumes inventory within transaction (AC #7)
- ✅ Insufficient inventory rolls back transaction
- ✅ Strap.components records consumedAt timestamp
- ✅ Transaction atomicity (strap state + inventory update)

## Test Execution Commands

### Run All Tests
```bash
docker exec strap-tracker-api npm test
```

### Run Repository Tests Only
```bash
docker exec strap-tracker-api npm test -- workflow.repository.test.ts
docker exec strap-tracker-api npm test -- strap.repository.test.ts
```

### Run Service Tests Only
```bash
docker exec strap-tracker-api npm test -- workflow.service.test.ts
docker exec strap-tracker-api npm test -- strap.service.test.ts
```

### Run Integration Tests Only
```bash
docker exec strap-tracker-api npm test -- workflow.test.ts
docker exec strap-tracker-api npm test -- strap.test.ts
```

### Run Specific Test Suite
```bash
docker exec strap-tracker-api npm test -- workflow.test.ts -t "POST /api/v1/workflows"
```

### Check Test Coverage
```bash
docker exec strap-tracker-api npm test -- --coverage
```

## Test Data Requirements

### Valid UUID Formats
All test data must use valid UUID format (not simple strings like 'workflow-1'):
```typescript
const validWorkflowId = '550e8400-e29b-41d4-a716-446655440001';
const validUserId = '550e8400-e29b-41d4-a716-446655440002';
const validComponentId = '550e8400-e29b-41d4-a716-446655440003';
```

[Source: docs/stories/2.4.component-compatibility-matrix/dev-agent-record.md]

### Test Fixtures
Create fixture files for reusable test data:
- `apps/api/tests/fixtures/workflows.ts` - Sample workflows with all step types
- `apps/api/tests/fixtures/straps.ts` - Sample straps in different states
- `apps/api/tests/fixtures/users.ts` - Test users with different roles

## Test Success Criteria

### Minimum Test Count
- Repository tests: 15+ tests (across workflow and strap repositories)
- Service tests: 20+ tests (across workflow and strap services)
- Integration tests: 20+ tests (across workflow and strap APIs)
- **Total: 55+ tests minimum**

### Coverage Requirements
- All acceptance criteria (1-7) must have corresponding test cases
- All four step types must be tested (AC #2)
- Workflow versioning must be thoroughly tested (AC #3)
- State machine transitions must be validated (AC #4)
- Resource consumption with transactions must be tested (AC #5, #7)
- Parameterization support must be tested (AC #6)

### Test Quality Standards
- Each test must have clear describe/it structure
- Tests must be isolated (no shared state between tests)
- Tests must use meaningful assertions
- Tests must clean up data after execution
- Tests must handle async operations properly (async/await)

## Known Testing Patterns

From previous stories (2.1, 2.4):
- Use `beforeEach()` to set up mocks and test data
- Use `afterEach()` to clean up and reset mocks
- Mock external dependencies (repositories, services)
- Use Jest `expect()` assertions
- Test both success and error paths
- Verify error messages and status codes
- Use `jest.fn()` for mock functions
- Use `jest.spyOn()` for spying on methods

[Source: docs/stories/2.4.component-compatibility-matrix/dev-agent-record.md]
