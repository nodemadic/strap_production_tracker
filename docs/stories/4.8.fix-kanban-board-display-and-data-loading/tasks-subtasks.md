# Tasks / Subtasks

- [x] **Task 1: Fix workflow data loading in KanbanBoard component** (AC: 1, 2, 4, 5, 6)
  - [x] Subtask 1.1: Replace TODO comment (lines 87-97) with useEffect that calls workflowService.getWorkflowById()
  - [x] Subtask 1.2: Set workflow state with setWorkflow() on successful fetch
  - [x] Subtask 1.3: Add error handling with console.error for failed workflow loads
  - [x] Subtask 1.4: Call loadKanbanData() with workflowId and default filters
  - [x] Subtask 1.5: Verify loading spinner displays during workflow fetch

- [x] **Task 2: Fix WebSocket authentication and connection** (AC: 7, 12)
  - [x] Subtask 2.1: Import useAuthStore at top of KanbanBoard.tsx [Source: architecture/frontend-architecture.md]
  - [x] Subtask 2.2: Extract token from useAuthStore: `const { token } = useAuthStore()`
  - [x] Subtask 2.3: Update useKanbanWebSocket call (line 68) to pass object: `{workflowId, token, enabled}`
  - [x] Subtask 2.4: Set enabled flag based on workflowId and token presence
  - [x] Subtask 2.5: Verify WebSocket connection establishes without auth errors

- [x] **Task 3: Add "View Kanban" button to WorkflowsPage** (AC: 8, 9)
  - [x] Subtask 3.1: Import DashboardIcon from @mui/icons-material
  - [x] Subtask 3.2: Add new Button in CardActions section after Edit button
  - [x] Subtask 3.3: Configure button with "View Kanban" text and DashboardIcon
  - [x] Subtask 3.4: Set onClick to navigate(`/production/kanban/${workflow.id}`)
  - [x] Subtask 3.5: Verify button appears on all workflow cards

- [x] **Task 4: Add status filtering to kanbanStore** (AC: 3, 10)
  - [x] Subtask 4.1: Modify loadKanbanData method in kanbanStore.ts
  - [x] Subtask 4.2: Create filtersWithStatus that adds default status filter ['InProgress', 'Blocked']
  - [x] Subtask 4.3: Pass filtersWithStatus to kanbanService.getKanbanData()
  - [x] Subtask 4.4: Verify Completed and Scrapped straps don't appear on board
  - [x] Subtask 4.5: Test that only active straps (InProgress/Blocked) display

- [ ] **Task 5: Manual testing and verification** (AC: 11, 13, 14, 15)
  - [x] Subtask 5.1: Navigate to /workflows and click "View Kanban" button
  - [x] Subtask 5.2: Verify kanban board displays with workflow name and columns
  - [ ] Subtask 5.3: Check browser console for errors during board loading
  - [ ] Subtask 5.4: Verify WebSocket connection in Network tab (no auth failures)
  - [x] Subtask 5.5: Test drag-and-drop functionality still works
  - [ ] Subtask 5.6: Test PCB assignment dialog opens correctly
  - [ ] Subtask 5.7: Verify step execution actions (complete, block, skip) work
  - [ ] Subtask 5.8: Test empty board message when no active straps exist
  - [ ] Subtask 5.9: Test error handling with non-existent workflow ID

- [ ] **Task 6: Error handling and edge case testing** (AC: 5, 13)
  - [ ] Subtask 6.1: Test with invalid workflow ID - verify error message displays
  - [ ] Subtask 6.2: Test with empty workflow (no straps) - verify empty state message
  - [ ] Subtask 6.3: Test with all straps completed/scrapped - verify empty board message
  - [ ] Subtask 6.4: Test workflow load failure - verify graceful error handling

---
