# Tasks / Subtasks

- [x] **Task 1: Replace manual fetch with workflowService in WorkflowsPage** (AC: 1, 2, 6)
  - [x] Subtask 1.1: Update queryFn to use `workflowService.getWorkflows` [Source: architecture/frontend-architecture.md#Frontend Services Layer]
  - [x] Subtask 1.2: Remove hardcoded localhost:3000 URL and manual fetch implementation
  - [x] Subtask 1.3: Update response handling from `data.workflows` to `response.data` to match API format
  - [x] Subtask 1.4: Verify React Query loading state is properly connected to UI spinner (AC: 3)
  - [x] Subtask 1.5: Verify React Query error state is properly connected to error message display (AC: 4)

- [x] **Task 2: Verify environment configuration and authentication** (AC: 8, 9)
  - [x] Subtask 2.1: Confirm apiClient uses VITE_API_URL environment variable [Source: architecture/frontend-architecture.md#API Client Setup]
  - [x] Subtask 2.2: Verify request interceptor adds Bearer token from localStorage automatically
  - [x] Subtask 2.3: Test workflow loading works with environment-based API URL

- [ ] **Task 3: Manual testing and verification** (AC: 5, 10, 11, 14)
  - [ ] Subtask 3.1: Navigate to /workflows route and verify workflows display correctly
  - [ ] Subtask 3.2: Navigate to /production route and verify workflows display correctly
  - [ ] Subtask 3.3: Verify workflow card click navigation to edit/kanban views works
  - [ ] Subtask 3.4: Verify all existing WorkflowsPage functionality (menus, chips, navigation) still works
  - [ ] Subtask 3.5: Check browser console for any errors during workflow loading

- [ ] **Task 4: Error handling testing** (AC: 4, 12)
  - [ ] Subtask 4.1: Test with API server down - verify error message displays
  - [ ] Subtask 4.2: Test with invalid auth token - verify error handling
  - [ ] Subtask 4.3: Test with network timeout - verify graceful error display

- [ ] **Task 5: Frontend unit tests (if required)** (AC: 13)
  - [ ] Subtask 5.1: Create unit test for WorkflowsPage data fetching using Vitest [Source: architecture/testing-strategy.md]
  - [ ] Subtask 5.2: Mock workflowService.getWorkflows and verify component behavior
  - [ ] Subtask 5.3: Test loading state display
  - [ ] Subtask 5.4: Test error state display
  - [ ] Subtask 5.5: Test successful data rendering

---
