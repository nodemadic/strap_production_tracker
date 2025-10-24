# Tasks / Subtasks

## Phase 1: Quick Structural Fixes (AC: 1, 4)
- [x] Task 1: Fix PCBFlashing component export issues
  - [x] Add default export to `apps/web/src/pages/Inventory/PCBFlashing/index.tsx`
  - [x] Verify this unblocks 13 test files
- [x] Task 2: Fix test import/export mismatches
  - [x] Audit all test files for import statement errors
  - [x] Update imports to match actual component exports
  - [x] Document all fixed import paths
- [x] Task 3: Fix WorkflowValidation test state initialization
  - [x] Add proper mock data setup for missing state (validationErrors, validationWarnings)
  - [x] Ensure all required props are provided to components (added defensive checks)
- [x] Task 4: Fix unhandled promise rejections (AC: 4)
  - [x] Add `setLoadingHistory` state hook to WorkflowBuilder component or remove usage
  - [x] Wrap async operations in try-catch blocks
  - [x] Add error boundaries where needed
  - [x] Verify no unhandled rejections in test output
- [x] Task 5: Resolve testing-library/MUI compatibility issues
  - [x] Wrap MUI interactions in act() where needed
  - [x] Update @testing-library/user-event version if needed
  - [x] Refactor test interactions to work with MUI components (use fireEvent.change for TextField)
  - [x] Document any workarounds needed for MUI testing (see Completion Notes)

## Phase 2: Test-Component Alignment (AC: 1, 2, 3)
- [ ] Task 6: Create test-to-implementation mapping (DO THIS FIRST)
  - [ ] Document expected vs actual behavior for each failing test file
  - [ ] Identify all feature regressions vs test issues
  - [ ] Create decision matrix: fix component vs fix test for each issue
- [ ] Task 7: Audit and align BulkSerialAssignment tests
  - [ ] Compare component implementation vs test expectations (use Task 6 mapping)
  - [ ] DECISION CRITERIA: If component meets original acceptance criteria from Story 2.2, fix the test. If component behavior is wrong, fix the component.
  - [ ] Document decision rationale in comments
- [ ] Task 8: Fix PCBFlashing integration tests
  - [ ] Verify and update success message format assertions
  - [ ] Fix validation error message assertions
  - [ ] Align component labels with test queries (data-testid attributes)
- [ ] Task 9: Fix WorkflowBuilder state management
  - [ ] Add missing `setLoadingHistory` state or remove its usage
  - [ ] Verify all state hooks are properly initialized

## Phase 3: Docker Test Environment (AC: 5)
- [ ] Task 10: Ensure tests run in Docker containers
  - [ ] Verify test commands work: `docker exec -w /app/apps/api strap-tracker-api npm test`
  - [ ] Verify test commands work: `docker exec -w /app/apps/web strap-tracker-web npm test -- --run`
  - [ ] Fix any container-specific test failures
  - [ ] Update docker-compose.yml if needed for test execution

## Phase 4: Regression Testing Suite (AC: 2, 3, 9)
- [ ] Task 11: Create comprehensive regression test checklist
  - [ ] Story 2.2: PCB Serial Number Assignment tests
  - [ ] Story 2.5: PCB Lifecycle Management tests
  - [ ] Story 3.4: Workflow Validation tests
  - [ ] Story 3.5: Workflow Library tests
- [ ] Task 12: Execute and fix regression tests
  - [ ] Run full test suite for each completed story
  - [ ] Fix any actual feature regressions (not just tests)
  - [ ] Verify manual testing matches automated results
- [ ] Task 13: Document regression test automation
  - [ ] Create regression test npm script
  - [ ] Add to CI/CD pipeline

## Phase 5: CI/CD and Process Implementation (AC: 6, 7, 8)
- [ ] Task 14: Configure pre-commit hooks
  - [ ] Research and select pre-commit hook tool (e.g., husky, simple-git-hooks)
  - [ ] Add pre-commit hook: run affected tests
  - [ ] Test hook functionality with sample commits
- [ ] Task 15: Configure CI/CD pipeline
  - [ ] Add test stage that blocks on failures
  - [ ] Configure test output reporting
  - [ ] Add test coverage thresholds
- [ ] Task 16: Update Definition of Done
  - [ ] Document that all tests must pass (0 failures)
  - [ ] Require test output in PR descriptions
  - [ ] Mandate regression test execution

## Phase 6: Documentation and Handoff (AC: 8, 10)
- [ ] Task 17: Generate test coverage report
  - [ ] Run coverage for both api and web
  - [ ] Create combined coverage report
  - [ ] Document coverage gaps
- [ ] Task 18: Update testing documentation
  - [ ] Document fixed issues and resolutions
  - [ ] Update test writing guidelines
  - [ ] Create troubleshooting guide for common test failures
- [ ] Task 19: Create test maintenance runbook
  - [ ] Document how to debug test failures
  - [ ] Include Docker-specific test commands
  - [ ] Add lessons learned from this technical debt work
