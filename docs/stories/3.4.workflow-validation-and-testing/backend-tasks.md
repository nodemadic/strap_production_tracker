# Backend Tasks

- [ ] **Task 1: Create Workflow Validation Service** (AC: 1, 6)
  - [ ] Create `apps/api/src/services/workflow-validation.service.ts` for comprehensive validation
  - [ ] Implement circular dependency detection algorithm (detect cycles in step transitions)
  - [ ] Implement missing resource validation (check all required components exist and are active)
  - [ ] Implement component compatibility validation using component matrix from Story 2.4
  - [ ] Add validation for workflow structure (steps must have valid order, types, etc.)
  - [ ] Create detailed validation error reporting with actionable messages
  - [ ] Write unit tests for validation service in `apps/api/tests/unit/services/workflow-validation.service.test.ts`

- [ ] **Task 2: Implement Dry-Run Execution Engine** (AC: 2, 4)
  - [ ] Create dry-run execution method in workflow validation service
  - [ ] Execute workflow steps in simulation mode without database commits
  - [ ] Track simulated state changes at each step (inventory consumption, PCB assignment, etc.)
  - [ ] Capture step-by-step execution trace with timestamps and state snapshots
  - [ ] Handle conditional logic and formulas in dry-run mode (from Story 3.3)
  - [ ] Return detailed execution log with state at each point
  - [ ] Add unit tests for dry-run execution engine

- [ ] **Task 3: Create Test Data Generation Service** (AC: 3)
  - [ ] Create `apps/api/src/services/workflow-test-data.service.ts`
  - [ ] Implement test component inventory data generator
  - [ ] Implement test strap data generator with workflow parameters
  - [ ] Generate realistic test scenarios (normal flow, edge cases, error conditions)
  - [ ] Support parameterized test data for different workflow types
  - [ ] Add seed data templates for common test scenarios
  - [ ] Write unit tests for test data generation

- [ ] **Task 4: Implement Performance Analysis** (AC: 5)
  - [ ] Add performance profiling to dry-run execution
  - [ ] Track execution time for each step
  - [ ] Identify potential bottlenecks (slow formulas, complex validations, large inventory checks)
  - [ ] Calculate estimated total workflow execution time
  - [ ] Generate performance report with recommendations
  - [ ] Add unit tests for performance analysis

- [ ] **Task 5: Create Validation Results Storage** (AC: 7)
  - [ ] Add WorkflowValidationResult model to Prisma schema or use JSONB field
  - [ ] Store validation results with workflow version for audit trail
  - [ ] Include validation errors, warnings, and test execution logs
  - [ ] Track validation timestamp, performed by user, and result status
  - [ ] Create indexes for efficient validation history queries
  - [ ] Add migration for validation results storage

- [ ] **Task 6: Create Workflow Validation API Endpoints** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [ ] Update `apps/api/src/controllers/workflow.controller.ts` with validation methods
  - [ ] Add POST `/workflows/:id/validate` endpoint for comprehensive validation
  - [ ] Add POST `/workflows/:id/dry-run` endpoint for simulation execution
  - [ ] Add POST `/workflows/:id/generate-test-data` endpoint for test data generation
  - [ ] Add GET `/workflows/:id/validation-history` endpoint for audit trail
  - [ ] Add proper authorization (Engineers and Admins only)
  - [ ] Create Zod validation schemas for request/response in `apps/api/src/schemas/workflow.schema.ts`

- [ ] **Task 7: Write Backend Integration Tests** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [ ] Test validation API endpoint in `apps/api/tests/integration/api/workflow.test.ts`
  - [ ] Test dry-run execution API
  - [ ] Test test data generation API
  - [ ] Test validation history retrieval
  - [ ] Test workflow validation with various error scenarios
  - [ ] Test performance analysis results
