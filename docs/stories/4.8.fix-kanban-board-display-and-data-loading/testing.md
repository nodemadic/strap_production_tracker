# Testing

## Manual Testing Strategy

### Prerequisites
1. Verify Story 4.7 is completed (workflows load in WorkflowsPage)
2. Ensure development environment is running (Docker containers up)
3. Confirm user is authenticated with valid token

### Test Scenarios

#### Scenario 1: Navigation to Kanban Board
1. Navigate to /workflows page
2. Locate any workflow card
3. Click "View Kanban" button
4. **Expected**: Browser navigates to /production/kanban/:workflowId
5. **Expected**: Kanban board displays with workflow name and description
6. **Expected**: Workflow steps appear as columns

#### Scenario 2: Workflow Data Loading
1. Navigate to /production/kanban/:workflowId for a known workflow
2. **Expected**: Loading spinner displays briefly
3. **Expected**: Workflow name appears in board header
4. **Expected**: All workflow steps appear as columns with correct names
5. **Expected**: No console errors in browser dev tools

#### Scenario 3: WebSocket Connection
1. Open browser dev tools Network tab
2. Navigate to a kanban board
3. Filter for WebSocket connections
4. **Expected**: WebSocket connection establishes successfully
5. **Expected**: No authentication errors in console
6. **Expected**: Connection shows "connected" status

#### Scenario 4: Status Filtering (Active Straps Only)
1. Create test straps in various states:
   - InProgress straps
   - Blocked straps
   - Completed straps
   - Scrapped straps
2. Navigate to kanban board
3. **Expected**: Only InProgress and Blocked straps appear
4. **Expected**: Completed straps do NOT appear
5. **Expected**: Scrapped straps do NOT appear

#### Scenario 5: Empty Board State
1. Navigate to kanban board for workflow with no active straps
2. **Expected**: Helpful message displays (e.g., "No active straps")
3. **Expected**: No errors in console
4. **Expected**: Workflow columns still display

#### Scenario 6: Error Handling
1. Navigate to /production/kanban/invalid-workflow-id
2. **Expected**: Error message displays
3. **Expected**: No application crash
4. **Expected**: User can navigate away

#### Scenario 7: Existing Functionality Regression Testing
1. Drag a strap from one column to another
2. **Expected**: Drag-and-drop works correctly
3. Drag a strap to PCBAssignment step
4. **Expected**: PCB assignment dialog opens
5. Complete/Block/Skip a step
6. **Expected**: Step execution actions work unchanged

## Browser Console Validation

Check for:
- ❌ No errors during board loading
- ❌ No WebSocket authentication failures
- ❌ No 404 errors for workflow fetching
- ✅ Successful API responses logged (if debug enabled)
- ✅ WebSocket "connected" messages

## Success Metrics

- Kanban board loads successfully for all active workflows
- WebSocket connection establishes without authentication errors
- Operators can navigate from workflow list to kanban boards in 1 click
- Board shows only relevant straps (excludes completed/scrapped)
- No console errors or warnings during normal operation
- All existing kanban functionality works unchanged

---
