# Dev Notes

## Story Context

**Existing System Integration:**
- Integrates with: KanbanBoard component (apps/web/src/pages/Production/KanbanBoard.tsx), WorkflowsPage component (apps/web/src/pages/Workflows/WorkflowsPage.tsx)
- Technology: React, React Router, Zustand, Socket.io, TypeScript, MUI
- Follows pattern: Existing workflowService API pattern and WebSocket authentication pattern
- Touch points:
  - workflowService.getWorkflowById() API service
  - useKanbanWebSocket hook for real-time updates
  - useAuthStore for authentication token
  - React Router for navigation with workflowId parameter
  - kanbanStore for state management with status filtering

**Current Issue:**
The KanbanBoard component currently shows "No workflow found" because:
1. The workflow state is never populated (lines 87-97 contain TODO comment)
2. useKanbanWebSocket is called incorrectly without required token parameter (line 68)
3. No navigation button exists from WorkflowsPage to access kanban boards
4. Completed and Scrapped straps should be filtered out but aren't

## Root Cause Analysis

1. **Missing workflow fetch**: KanbanBoard never calls workflowService.getWorkflowById(workflowId)
2. **Incorrect WebSocket hook usage**: useKanbanWebSocket expects {workflowId, token, enabled} object but receives workflowId directly
3. **Missing navigation**: WorkflowsPage has Edit and Test buttons but no "View Kanban" button
4. **No status filtering**: kanbanStore.loadKanbanData should filter for InProgress and Blocked status only

## Integration Approach

### 1. Fetch workflow data in KanbanBoard (lines 87-97)

```typescript
useEffect(() => {
  if (!workflowId) return;

  // Fetch workflow data
  workflowService.getWorkflowById(workflowId)
    .then(setWorkflow)
    .catch(err => console.error('Failed to load workflow:', err));

  // Load kanban data with status filter
  loadKanbanData(workflowId, preferences.defaultFilters);
}, [workflowId, loadKanbanData]);
```

### 2. Fix WebSocket hook usage (line 68)

```typescript
// Current (BROKEN):
useKanbanWebSocket(workflowId || null);

// Correct (SOLUTION):
const { token } = useAuthStore();
useKanbanWebSocket({
  workflowId: workflowId || null,
  token,
  enabled: !!workflowId && !!token
});
```

### 3. Add "View Kanban" button to WorkflowsPage (CardActions section)

```typescript
<CardActions sx={{ justifyContent: 'space-between', px: 2, pb: 2 }}>
  <Button
    size="small"
    startIcon={<EditIcon />}
    onClick={() => navigate(`/workflows/${workflow.id}/edit`)}
  >
    Edit
  </Button>
  <Button
    size="small"
    startIcon={<DashboardIcon />}
    onClick={() => navigate(`/production/kanban/${workflow.id}`)}
  >
    View Kanban
  </Button>
</CardActions>
```

### 4. Add status filter to kanbanStore (loadKanbanData method)

```typescript
// Add to default filters
const filtersWithStatus: KanbanFilters = {
  ...filters,
  status: filters?.status || ['InProgress', 'Blocked']
};
const data = await kanbanService.getKanbanData(workflowId, filtersWithStatus);
```

## Existing Pattern Reference

- **Workflow fetching**: Used in WorkflowBuilder.tsx with workflowService.getWorkflowById()
- **WebSocket authentication**: Defined in useKanbanWebSocket.ts (line 25) expecting object with workflowId, token, enabled
- **Auth token access**: useAuthStore() provides {user, token, isAuthenticated}
- **Navigation**: WorkflowsPage already uses navigate() from react-router-dom

## File Locations

- **KanbanBoard**: `/Users/nodemadic/Desktop/Coding/strap_production_tracker/apps/web/src/pages/Production/KanbanBoard.tsx`
- **WorkflowsPage**: `/Users/nodemadic/Desktop/Coding/strap_production_tracker/apps/web/src/pages/Workflows/WorkflowsPage.tsx`
- **useKanbanWebSocket**: `/Users/nodemadic/Desktop/Coding/strap_production_tracker/apps/web/src/hooks/useKanbanWebSocket.ts`
- **kanbanStore**: `/Users/nodemadic/Desktop/Coding/strap_production_tracker/apps/web/src/stores/kanbanStore.ts`
- **authStore**: `/Users/nodemadic/Desktop/Coding/strap_production_tracker/apps/web/src/stores/authStore.ts`
- **workflowService**: `/Users/nodemadic/Desktop/Coding/strap_production_tracker/apps/web/src/services/api/workflowService.ts`

## Technical Constraints

- Must not change WebSocket hook signature - it's used correctly in other contexts
- Must not modify kanbanStore state structure - other components depend on it
- Must maintain existing drag-and-drop, PCB assignment, and completion functionality
- Status filter should default to InProgress and Blocked to hide completed/scrapped straps
- Must handle case where workflow doesn't exist (404) gracefully

---
