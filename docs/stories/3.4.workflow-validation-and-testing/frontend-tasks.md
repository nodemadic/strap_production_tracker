# Frontend Tasks

- [ ] **Task 8: Create Workflow Validation Panel Component** (AC: 1)
  - [ ] Create `apps/web/src/components/workflow/WorkflowValidationPanel.tsx`
  - [ ] Display validation results with error/warning categorization
  - [ ] Show circular dependency visualization if detected
  - [ ] Display missing resource errors with component details
  - [ ] Show component compatibility issues with matrix violations
  - [ ] Add "Validate Workflow" button to trigger validation
  - [ ] Implement real-time validation during workflow editing

- [ ] **Task 9: Create Dry-Run Debugger Component** (AC: 2, 4)
  - [ ] Create `apps/web/src/components/workflow/DryRunDebugger.tsx`
  - [ ] Build step-by-step execution visualizer
  - [ ] Display state at each workflow step (inventory levels, strap status, etc.)
  - [ ] Show execution timeline with timestamps
  - [ ] Add step navigation controls (play, pause, step forward/backward)
  - [ ] Highlight state changes between steps
  - [ ] Display execution log with detailed information

- [ ] **Task 10: Create Test Data Generator UI** (AC: 3)
  - [ ] Create `apps/web/src/components/workflow/TestDataGenerator.tsx`
  - [ ] Add form for test scenario configuration (normal, edge cases, error conditions)
  - [ ] Display generated test data preview
  - [ ] Add "Generate & Run" button to create test data and execute dry-run
  - [ ] Show test scenario templates (respiration strap, blast strap, etc.)
  - [ ] Allow customization of generated data parameters

- [ ] **Task 11: Create Performance Analysis Dashboard** (AC: 5)
  - [ ] Create `apps/web/src/components/workflow/PerformanceAnalysis.tsx`
  - [ ] Visualize step execution times with bar chart
  - [ ] Highlight bottleneck steps in red/yellow
  - [ ] Display total estimated workflow time
  - [ ] Show performance recommendations and warnings
  - [ ] Add performance comparison for workflow versions

- [ ] **Task 12: Create Validation History Viewer** (AC: 7)
  - [ ] Create `apps/web/src/components/workflow/ValidationHistory.tsx`
  - [ ] Display list of previous validation runs with timestamps
  - [ ] Show validation result summary (passed/failed, error count)
  - [ ] Allow viewing detailed results of historical validations
  - [ ] Filter by validation status, date range, user
  - [ ] Support exporting validation history for compliance

- [ ] **Task 13: Integrate Validation into Workflow Builder** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [ ] Update workflow builder page to include validation panel
  - [ ] Add validation tab/section to workflow configuration
  - [ ] Wire up validation triggers (manual and automatic on save)
  - [ ] Display validation results inline with workflow editor
  - [ ] Prevent publishing workflows with validation errors
  - [ ] Add dry-run testing mode toggle
  - [ ] Ensure seamless UX for validation workflow

- [ ] **Task 14: Create Workflow Service Methods** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [ ] Update or create `apps/web/src/services/api/workflowService.ts`
  - [ ] Add method for workflow validation API call
  - [ ] Add method for dry-run execution API call
  - [ ] Add method for test data generation API call
  - [ ] Add method for validation history retrieval
  - [ ] Ensure proper TypeScript types from shared package
  - [ ] Add error handling for validation failures

- [ ] **Task 15: Update Workflow Store with Validation State** (AC: 1, 2, 4)
  - [ ] Update `apps/web/src/stores/workflowStore.ts` to manage validation state
  - [ ] Add state for validation results (errors, warnings, success)
  - [ ] Add state for dry-run execution data (step traces, state snapshots)
  - [ ] Add state for performance analysis results
  - [ ] Add actions to trigger validation and dry-run
  - [ ] Ensure proper state synchronization with backend

- [x] **Task 16: Write Frontend Unit Tests** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [x] Test WorkflowValidationPanel component in `apps/web/tests/unit/components/workflow/`
  - [x] Test DryRunDebugger component
  - [x] Test TestDataGenerator component
  - [x] Test PerformanceAnalysis component
  - [x] Test ValidationHistory component
  - [x] Test workflowStore validation actions and state updates

- [x] **Task 17: Write Frontend Integration Tests** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [x] Test complete workflow validation flow
  - [x] Test dry-run execution with step-by-step debugging
  - [x] Test test data generation and execution
  - [x] Test performance analysis visualization
  - [x] Test validation history viewing and filtering

---
