# Regression Test Checklist

## Purpose
This document defines the automated regression test suite that must be executed to verify completed stories remain functional. All tests listed here must pass (0 failures) before deploying to production.

## Test Execution Commands

### Backend (API) Tests
```bash
# Run all API tests in Docker
docker exec -w /app/apps/api strap-tracker-api npm test

# Run specific test suite
docker exec -w /app/apps/api strap-tracker-api npm test -- <test-file-pattern>
```

### Frontend (Web) Tests
```bash
# Run all Web tests in Docker
docker exec -w /app/apps/web strap-tracker-web npm test -- --run

# Run specific test suite
docker exec -w /app/apps/web strap-tracker-web npm test -- --run <test-file-pattern>
```

---

## Story 2.2: PCB Serial Number Assignment System

### Acceptance Criteria Mapping
- AC1: Serial number generation logic (format: PCB-YYYYMMDD-XXXX)
- AC2: Bulk serial assignment workflow
- AC3: Serial number uniqueness validation
- AC4: Assignment history tracking

### Backend Tests (API)
- [ ] **apps/api/tests/unit/services/pcb.service.test.ts**
  - Serial number generation
  - Serial assignment logic
  - Uniqueness validation

- [ ] **apps/api/tests/unit/repositories/pcb.repository.test.ts**
  - Database queries for serial assignment
  - Serial lookup operations

- [ ] **apps/api/tests/integration/api/pcb.test.ts**
  - POST /api/v1/pcb/:id/assign-serial
  - GET /api/v1/pcb/:id/serial-history
  - Serial assignment error handling

### Frontend Tests (Web)
- [ ] **apps/web/tests/unit/components/pcb/SerialAssignment.test.tsx**
  - Single serial assignment UI
  - Serial format validation
  - Error display

- [ ] **apps/web/tests/unit/components/pcb/BulkSerialAssignment.test.tsx** (BLOCKED - see Phase 2 notes)
  - Batch serial generation UI
  - Bulk assignment workflow
  - Assignment status feedback

- [ ] **apps/web/tests/unit/hooks/usePCB.test.ts**
  - PCB hook integration
  - Serial number fetching

- [ ] **apps/web/tests/integration/PCBFlashing.test.tsx** (BLOCKED - see Phase 2 notes)
  - End-to-end serial assignment workflow
  - PCB flashing integration with serial assignment

**Expected Pass Rate:** 6 test files (4 unblocked, 2 blocked pending MSW implementation)

---

## Story 2.5: PCB Lifecycle State Management

### Acceptance Criteria Mapping
- AC1: State transition validation (new → manufactured → flashed → tested → assembled → shipped → failed)
- AC2: State history tracking
- AC3: Invalid transition prevention
- AC4: Lifecycle reporting

### Backend Tests (API)
- [ ] **apps/api/tests/unit/services/pcb-lifecycle.service.test.ts**
  - State transition logic
  - Validation rules
  - History tracking

- [ ] **apps/api/tests/unit/schemas/pcb-lifecycle.schema.test.ts**
  - Lifecycle schema validation
  - State enum validation

- [ ] **apps/api/tests/integration/api/pcb-lifecycle.test.ts**
  - POST /api/v1/pcb/:id/lifecycle/transition
  - GET /api/v1/pcb/:id/lifecycle/history
  - Invalid transition error handling

### Frontend Tests (Web)
- [ ] **No dedicated frontend tests identified**
  - Note: PCB lifecycle may be tested through integration with other components

**Expected Pass Rate:** 3 test files

---

## Story 3.4: Workflow Validation and Testing System

### Acceptance Criteria Mapping
- AC1: Workflow dry-run execution
- AC2: Resource allocation validation
- AC3: Compatibility matrix validation
- AC4: Validation error reporting
- AC5: Validation history tracking

### Backend Tests (API)
- [ ] **apps/api/tests/unit/services/workflow-validation.service.test.ts**
  - Dry-run execution logic
  - Resource validation
  - Compatibility checks
  - Performance metrics calculation

- [ ] **apps/api/tests/unit/services/workflow-test-data.service.test.ts**
  - Test data generation
  - Mock component creation

- [ ] **apps/api/tests/unit/services/workflow.service.test.ts**
  - Workflow service integration with validation

- [ ] **apps/api/tests/integration/api/workflow.test.ts**
  - POST /api/v1/workflows/:id/validate
  - POST /api/v1/workflows/:id/dry-run
  - GET /api/v1/workflows/:id/validation-history

### Frontend Tests (Web)
- [ ] **apps/web/tests/unit/stores/workflowStore.validation.test.ts**
  - Validation state management
  - Error/warning state updates

- [ ] **apps/web/tests/unit/hooks/useWorkflowValidation.test.ts**
  - Validation hook logic
  - API integration

- [ ] **apps/web/tests/unit/components/workflow/WorkflowValidationPanel.test.tsx**
  - Validation panel UI
  - Error/warning display

- [ ] **apps/web/tests/unit/components/workflow/ValidationHistory.test.tsx**
  - History display
  - History filtering

- [ ] **apps/web/tests/unit/components/workflow/ResourceAllocationCheck.test.tsx**
  - Resource allocation UI
  - Validation feedback

- [ ] **apps/web/tests/integration/workflow/ValidationFlow.test.tsx**
  - End-to-end validation workflow
  - Dry-run execution flow

- [ ] **apps/web/tests/integration/workflow/ResourceConsumption.test.tsx**
  - Resource consumption calculation
  - Resource validation integration

- [ ] **apps/web/tests/integration/WorkflowBuilder.test.tsx**
  - Workflow builder with validation
  - Validation trigger from builder UI

**Expected Pass Rate:** 12 test files

---

## Story 3.5: Workflow Library Management System

### Acceptance Criteria Mapping
- AC1: Save workflow as template
- AC2: Load template into builder
- AC3: Template versioning
- AC4: Template search and filtering
- AC5: Template metadata management

### Backend Tests (API)
- [ ] **apps/api/tests/integration/api/workflow.test.ts**
  - POST /api/v1/workflows/templates
  - GET /api/v1/workflows/templates
  - PUT /api/v1/workflows/templates/:id
  - DELETE /api/v1/workflows/templates/:id

### Frontend Tests (Web)
- [ ] **apps/web/tests/unit/stores/workflowStore.library.test.ts**
  - Library state management
  - Template CRUD operations

- [ ] **apps/web/tests/integration/WorkflowLibrary.test.tsx**
  - Template save workflow
  - Template load workflow
  - Template search/filter
  - Template versioning

**Expected Pass Rate:** 3 test files (1 API file covers library endpoints, 2 Web files)

---

## Cross-Story Integration Tests

These tests validate interactions between multiple stories:

- [ ] **apps/web/tests/unit/stores/workflowStore.test.ts**
  - General workflow store functionality
  - Integration of validation, library, and builder features

---

## Summary Statistics

### Total Test Files by Story
- Story 2.2: 6 files (4 unblocked, 2 blocked)
- Story 2.5: 3 files
- Story 3.4: 12 files
- Story 3.5: 3 files
- Cross-Story: 1 file

**Total: 25 regression test files**

### Execution Plan
1. Run all backend API tests first (fastest, no UI dependencies)
2. Run frontend unit tests (faster than integration tests)
3. Run frontend integration tests (slowest, full component trees)
4. Generate combined test report

### Pass Criteria
- All tests must pass (0 failures)
- No unhandled promise rejections
- No console errors or warnings (except known issues documented in dev-notes)

---

## Maintenance Notes

### When to Update This Checklist
- When a new story is completed that adds testable functionality
- When tests are refactored or renamed
- When test files are split or merged
- When acceptance criteria are added or modified

### Known Blockers (Phase 2 Work)
- `BulkSerialAssignment.test.tsx` - Blocked on React Query + Vitest mocking issue (MSW needed)
- `PCBFlashing.test.tsx` - Blocked on same mocking architecture issue (MSW needed)

These blockers do NOT prevent Story 3.6 completion, but should be tracked for future resolution.
