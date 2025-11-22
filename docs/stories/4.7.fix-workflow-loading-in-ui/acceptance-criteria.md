# Acceptance Criteria

## Functional Requirements

1. WorkflowsPage displays workflows fetched from API when navigating to /workflows route
2. WorkflowsPage displays workflows fetched from API when navigating to /production route
3. Loading spinner is shown while workflows are being fetched
4. Clear error message displays if workflow fetching fails
5. Users can click on workflows to edit or view kanban boards

## Integration Requirements

6. Existing workflowService.getWorkflows() API service is used instead of manual fetch
7. API responses follow existing pattern: `{data: Workflow[], count: number}`
8. apiClient handles authentication tokens automatically via interceptors
9. Environment-based API URL configuration (VITE_API_URL) is respected
10. All other WorkflowsPage functionality (navigation, menus, chips) continues to work unchanged

## Quality Requirements

11. No console errors during workflow loading
12. Error states are properly handled and displayed to users
13. Loading states provide visual feedback
14. No regression in existing workflow list functionality

---
