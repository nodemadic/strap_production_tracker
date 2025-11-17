# Testing

## Testing Standards
[Source: architecture/testing-strategy.md]

### Test Pyramid Distribution
- Backend Unit Tests: 30%
- Integration Tests: 30%
- E2E Tests: 10% (future)

### Test File Locations
[Source: architecture/testing-strategy.md:25-35]

**Backend Unit Tests:**
```
apps/api/tests/unit/
├── services/
│   └── pcb-lifecycle.service.test.ts
└── repositories/
    └── pcb.repository.test.ts
```

**Backend Integration Tests:**
```
apps/api/tests/integration/
├── api/
│   └── pcb-lifecycle.test.ts
└── database/
    └── pcb-state-transitions.test.ts
```

### Testing Framework
[Source: architecture/tech-stack.md:19]
- **Framework:** Jest 29.7+
- **Mocking:** Jest mock capabilities
- **Database:** Test fixtures from `apps/api/tests/fixtures/`

## Unit Test Requirements

### PCB Lifecycle Service Tests
**File:** `apps/api/tests/unit/services/pcb-lifecycle.service.test.ts`

**Test Cases:**
1. State Transition Validation
   - Valid transitions should succeed
   - Invalid transitions should throw AppError with 400 status
   - Transition from Failed to Assigned should be blocked
   - Transition from Quarantined to Assigned should be blocked

2. History Entry Creation
   - History entry includes timestamp, fromState, toState, userId
   - History entry optionally includes notes and strapId
   - History is appended, not overwritten
   - User information is correctly populated

3. Quarantine Functionality
   - Quarantine requires reason (throw error if missing)
   - Quarantine reason is stored correctly
   - Quarantine transitions PCB to Quarantined state

4. Reuse Warning System
   - Salvaged PCBs generate warnings
   - Warning includes previous strap assignments
   - Warning includes usage history
   - Non-salvaged PCBs do not generate warnings

5. Bulk State Transitions
   - All valid transitions succeed
   - Single invalid transition causes entire operation to fail
   - Transaction rollback on error
   - Returns success/failure report

### PCB Repository Tests
**File:** `apps/api/tests/unit/repositories/pcb.repository.test.ts`

**Test Cases:**
1. State Update Operations
   - `updateState` updates status and history
   - Transaction support works correctly
   - Timestamps are set correctly

2. Query Operations
   - `findByState` returns PCBs in specified state
   - `findQuarantined` filters by quarantine reason
   - Pagination works correctly

## Integration Test Requirements

### PCB Lifecycle API Tests
**File:** `apps/api/tests/integration/api/pcb-lifecycle.test.ts`

**Test Cases:**
1. Single PCB State Transition (POST /api/v1/pcbs/:id/transition)
   - Returns 200 on valid transition
   - Returns 400 on invalid transition
   - Returns 404 if PCB not found
   - Returns 401 if not authenticated
   - History is updated in database
   - Actor information is recorded

2. Bulk State Transition (POST /api/v1/pcbs/bulk-transition)
   - Returns 200 with success/failure report
   - All transitions succeed or all fail (atomic)
   - Returns 400 if any transition is invalid
   - Database state is consistent after operation

3. PCB History Retrieval (GET /api/v1/pcbs/:id/history)
   - Returns complete history array
   - History entries are ordered by timestamp
   - Returns 404 if PCB not found

4. PCB State Queries (GET /api/v1/pcbs?status=Available)
   - Filters by single status
   - Filters by multiple statuses
   - Supports pagination
   - Returns correct PCB data

5. Quarantine Operations (POST /api/v1/pcbs/:id/quarantine)
   - Returns 200 on successful quarantine
   - Returns 400 if reason is missing
   - PCB status updates to Quarantined
   - Quarantine reason is stored

6. Quarantine Search (GET /api/v1/pcbs/quarantined?search=<term>)
   - Returns quarantined PCBs matching search term
   - Search is case-insensitive
   - Returns empty array if no matches

7. Reuse Warnings (GET /api/v1/pcbs/:id/warnings)
   - Returns warnings for salvaged PCBs
   - Returns empty for non-salvaged PCBs
   - Includes previous strap assignments

8. Authorization Tests
   - Engineer role can transition states
   - Admin role can transition states
   - Technician role is rejected (403)
   - OrderManagement role is rejected (403)

## Test Data Fixtures

### Sample PCB States
Create fixtures for each PCB state:
```typescript
const fixtures = {
  unflashedPCB: { status: 'Unflashed', history: [] },
  flashedPCB: { status: 'Flashed', history: [...] },
  availablePCB: { status: 'Available', testStatus: 'Pass', history: [...] },
  assignedPCB: { status: 'Assigned', currentStrapId: 'STR-001', history: [...] },
  inUsePCB: { status: 'InUse', currentStrapId: 'STR-001', history: [...] },
  failedPCB: { status: 'Failed', testStatus: 'Fail', history: [...] },
  salvagedPCB: { status: 'Salvaged', history: [{ strapId: 'STR-001', ... }] },
  quarantinedPCB: { status: 'Quarantined', notes: 'Defective component', history: [...] }
};
```

## Coverage Requirements

### Minimum Coverage Targets
- **PCB Lifecycle Service:** >80% code coverage
- **PCB Repository:** >80% code coverage
- **Controllers:** >70% code coverage
- **Overall:** >75% code coverage

### Critical Paths to Cover
1. All valid state transition paths
2. All invalid state transition rejections
3. Bulk operation transaction rollback
4. History entry creation for all transitions
5. Quarantine reason validation
6. Reuse warning generation
7. Authentication/authorization checks

## Test Execution

### Running Tests
```bash
# Run all unit tests
npm run test:unit -w apps/api

# Run all integration tests
npm run test:integration -w apps/api

# Run specific test file
npm run test apps/api/tests/unit/services/pcb-lifecycle.service.test.ts

# Run with coverage
npm run test:coverage -w apps/api
```

### Test Database Setup
Integration tests should:
1. Use separate test database
2. Run migrations before tests
3. Seed fixtures before each test suite
4. Clean up after each test
5. Use transactions for test isolation

## Mocking Strategy

### Unit Tests
Mock these dependencies:
- PCB Repository
- User Repository
- Prisma Client
- WebSocket Manager (if used)

### Integration Tests
Do NOT mock:
- Database connections
- Prisma Client
- HTTP request/response

DO mock:
- External APIs (if any)
- Email/notification services (if any)

## Test-Driven Development Approach

Recommended implementation order:
1. Write unit tests for state transition validation
2. Implement state transition logic
3. Write unit tests for history tracking
4. Implement history tracking
5. Write integration tests for API endpoints
6. Implement API endpoints
7. Verify all tests pass
8. Check coverage meets requirements

## Performance Testing (Optional)

Consider testing:
- Bulk transition with 100+ PCBs
- History retrieval for PCB with 1000+ entries
- Query performance for state filters
- Concurrent state transition handling

## Regression Testing

Ensure existing functionality still works:
- PCB creation (from Story 2.1/2.2)
- PCB assignment to straps
- Serial number generation
- Component compatibility checks
