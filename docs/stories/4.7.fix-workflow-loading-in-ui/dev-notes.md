# Dev Notes

## Previous Story Insights

Story 4.6 completed scrap and salvage operations for the kanban board. This story (4.7) is a **brownfield bug fix** addressing a critical blocker that prevents users from accessing workflow management and kanban board functionality. The issue was introduced when WorkflowsPage was initially created with a manual fetch implementation instead of using the established workflowService pattern.

## Root Cause Analysis

The WorkflowsPage component currently uses a manual fetch implementation with several critical issues:

**Current Broken Implementation (lines 47-58 in WorkflowsPage.tsx):**
1. Manual fetch bypasses the apiClient configuration
2. Hardcoded URL `http://localhost:3000/api/v1/workflows` doesn't respect VITE_API_URL environment variable
3. Response parsing expects `data.workflows` but API returns `{data: Workflow[], count: number}`
4. No error handling - errors are silently swallowed and return empty array
5. workflowService is imported but not used

**The Fix:**
Replace the manual fetch queryFn (lines 43-58) with a single line: `queryFn: workflowService.getWorkflows`

## Frontend Service Architecture

**Service Layer Pattern** [Source: architecture/frontend-architecture.md#Frontend Services Layer]

The project follows a strict service layer pattern where all API calls must go through dedicated service modules, never direct fetch/axios calls in components.

**workflowService Location and Implementation:**
- File: `apps/web/src/services/api/workflowService.ts`
- The service is already implemented and tested (lines 37-43 in workflowService.ts)
- Other components successfully use this service
- Pattern used throughout the codebase

**Service Method Signature:**
```typescript
async getWorkflows(): Promise<{data: Workflow[], count: number}> {
  const response = await apiClient.get('/workflows');
  return response.data;
}
```

## API Client Configuration

**apiClient Setup** [Source: architecture/frontend-architecture.md#API Client Setup]

The apiClient is configured with automatic authentication and environment-based URL configuration:

**Location:** `apps/web/src/services/api/client.ts`

**Key Features:**
1. **Base URL Configuration:**
   ```typescript
   const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';
   ```
   - Respects VITE_API_URL environment variable
   - Falls back to localhost:3000 for development

2. **Request Interceptor (Authentication):**
   ```typescript
   apiClient.interceptors.request.use((config) => {
     const token = useAuthStore.getState().token;
     if (token) {
       config.headers.Authorization = `Bearer ${token}`;
     }
     return config;
   });
   ```
   - Automatically adds Bearer token from auth store
   - No manual token management needed in components

3. **Response Interceptor (Error Handling):**
   ```typescript
   apiClient.interceptors.response.use(
     (response) => response,
     async (error) => {
       if (error.response?.status === 401) {
         // Handle token refresh or logout
       }
       showErrorNotification(error.response?.data?.error?.message);
       return Promise.reject(error);
     }
   );
   ```
   - Handles 401 errors with token refresh
   - Shows user-friendly error notifications
   - Properly propagates errors to React Query

## React Query Pattern

**TanStack Query (React Query) v5.17+** [Source: architecture/tech-stack.md]

The project uses React Query for server state management with the following patterns:

**Current Broken Pattern:**
```typescript
const { data: workflows = [], isLoading, error } = useQuery({
  queryKey: ['workflows'],
  queryFn: async () => {
    try {
      const response = await fetch('http://localhost:3000/api/v1/workflows', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });
      if (!response.ok) return [];
      const data = await response.json();
      return data.workflows || [];  // WRONG: API returns {data: [], count: number}
    } catch {
      return [];  // Errors are swallowed
    }
  },
});
```

**Correct Pattern:**
```typescript
const { data: workflows = [], isLoading, error } = useQuery({
  queryKey: ['workflows'],
  queryFn: workflowService.getWorkflows,
});
```

**Why This Works:**
- workflowService.getWorkflows already returns `Promise<{data: Workflow[], count: number}>`
- React Query automatically handles loading and error states
- apiClient interceptors handle authentication and error display
- Environment-based URL configuration is respected
- Errors are properly propagated to React Query's error state

**Response Handling:**
The API returns:
```typescript
{
  data: Workflow[],
  count: number
}
```

Since workflowService.getWorkflows returns `response.data`, React Query receives the entire response object. The component destructures `data.data` as `workflows`:
```typescript
const { data, isLoading, error } = useQuery({...});
const workflows = data?.data || [];
```

OR use query transformation:
```typescript
const { data: workflows = [], isLoading, error } = useQuery({
  queryKey: ['workflows'],
  queryFn: async () => {
    const response = await workflowService.getWorkflows();
    return response.data; // Extract just the workflow array
  },
});
```

## Environment Configuration

**Environment Variables** [Source: architecture/coding-standards.md#Critical Fullstack Rules]

**VITE_API_URL:**
- Set in `.env` file at project root or `apps/web/.env`
- Format: `VITE_API_URL=http://localhost:3000/api/v1` (development)
- Format: `VITE_API_URL=https://api.production.com/api/v1` (production)
- Accessed via `import.meta.env.VITE_API_URL` in Vite projects
- NEVER access environment variables directly via `process.env` in frontend code

**Routes:**
- `/workflows` - Workflow management page
- `/production` - Production kanban page (also uses WorkflowsPage component)
- Both routes use the same WorkflowsPage component [Source: architecture/unified-project-structure.md]

## File Locations

**Frontend Files** [Source: architecture/unified-project-structure.md]

**Component to Fix:**
- Path: `apps/web/src/pages/Workflows/WorkflowsPage.tsx`
- Lines to modify: 43-58 (queryFn implementation)
- Lines to remove: 47-58 (manual fetch logic)

**Service (Already Implemented):**
- Path: `apps/web/src/services/api/workflowService.ts`
- Lines 37-43: getWorkflows() implementation
- No changes needed to this file

**API Client Configuration:**
- Path: `apps/web/src/services/api/client.ts`
- No changes needed - already properly configured

**Routes Configuration:**
- Path: `apps/web/src/routes/index.tsx`
- No changes needed - routes already use WorkflowsPage

## Testing Requirements

**Frontend Testing Framework** [Source: architecture/tech-stack.md, architecture/testing-strategy.md]

- **Framework:** Vitest v1.2+ (Jest-compatible, ESM-native)
- **Testing Library:** React Testing Library
- **Test Location:** `apps/web/tests/unit/pages/Workflows/WorkflowsPage.test.tsx`

**Unit Test Requirements:**
1. Mock workflowService.getWorkflows method
2. Test loading state displays spinner
3. Test error state displays error message
4. Test successful data rendering
5. Test navigation to /workflows route
6. Test navigation to /production route

**Manual Testing Requirements:**
1. Start development environment
2. Navigate to http://localhost:5173/workflows (or configured dev port)
3. Verify workflows load and display
4. Navigate to http://localhost:5173/production
5. Verify workflows load and display
6. Click on workflow cards to verify navigation works
7. Check browser console for errors (should be none)
8. Test with API server stopped to verify error handling
9. Verify loading spinner appears during fetch

**Integration Testing:**
- Optional for this bug fix since it's a single-line change
- If added, test location: `apps/web/tests/integration/workflow-loading.test.ts`

## Technical Constraints

**Must NOT Change:**
- workflowService API - it's used by other components
- Routing configuration - both /workflows and /production routes already use WorkflowsPage
- UI/UX for workflow cards, menus, and navigation
- API response format - backend returns `{data: Workflow[], count: number}`

**Must Maintain:**
- Existing React Query configuration
- Loading state UI (spinner)
- Error state UI (error message display)
- Workflow card click navigation
- All WorkflowsPage props and component interface

**Risk Assessment:**
- **Primary Risk:** Breaking workflow loading if query transformation is incorrect
- **Mitigation:** workflowService.getWorkflows() is already tested and used successfully by other components
- **Rollback:** Simply revert the single line change in WorkflowsPage.tsx queryFn
- **Impact:** No database changes, no API changes, no routing changes

**Estimated Effort:**
- Implementation: 15 minutes (single line change + verification)
- Testing: 45 minutes (manual testing + optional unit tests)
- Total: 1 hour

## Project Structure Alignment

All file paths align with the defined project structure in `docs/architecture/unified-project-structure.md`:
- Component: `apps/web/src/pages/Workflows/WorkflowsPage.tsx` ✓
- Services: `apps/web/src/services/api/workflowService.ts` ✓
- API Client: `apps/web/src/services/api/client.ts` ✓
- Tests: `apps/web/tests/unit/pages/Workflows/` ✓

No structural conflicts detected. This is a minimal-impact bug fix within existing architecture.

---
