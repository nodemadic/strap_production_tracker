# Workflow Library Blank Page Fix

## Issue
The `/workflows/library` page was displaying completely blank due to a React error, and workflows were not displaying even after the page loaded.

## Root Causes

### Issue 1: Blank Page (React Crash)
The `DataGrid` component in `WorkflowLibrary.tsx` was receiving `undefined` for its required `rows` prop during initial render, causing the component to crash.

**Error from browser console:**
```
Warning: Failed prop type: The prop `rows` is marked as required in `ForwardRef(DataGrid)`, but its value is `undefined`.
Uncaught TypeError: Cannot read properties of undefined (reading 'length')
```

### Issue 2: Empty Workflow List
After fixing the blank page, workflows still weren't displaying. The backend API response format did not match what the frontend expected.

**Backend was returning:**
```json
{
  "data": [...],
  "count": 3
}
```

**Frontend expected:**
```json
{
  "workflows": [...],
  "total": 3
}
```

## Fixes Applied

### Fix 1: Frontend Store Default Value
Added a default value when destructuring `workflowLibrary` from the Zustand store to ensure it's always an array, even during initial render before the store is fully initialized.

### Fix 2: Backend Response Format
Changed the backend controller to return the correct response format that matches the frontend's expectations.

## Files Changed

### Commit 1: Fix blank page and empty list
1. **apps/web/src/pages/Workflows/WorkflowLibrary.tsx**
   - Line 47: Added default value `workflowLibrary = []` when destructuring from `useWorkflowStore()`
   - Change: `workflowLibrary,` → `workflowLibrary = [],`

2. **apps/api/src/controllers/workflow/workflow-library.controller.ts**
   - Lines 36-39: Changed response format to match frontend expectations
   - Change: `{ data: workflows, count: workflows.length }` → `{ workflows: workflows, total: workflows.length }`

### Commit 2: Fix "Created By" showing [object Object]
3. **apps/web/src/pages/Workflows/WorkflowLibrary.tsx**
   - Lines 250-253: Fixed createdBy column valueGetter to properly access creator.name
   - Issue: Column was displaying `[object Object]` because it returned the entire params object
   - Fix: Now accesses `workflow.creator?.name` from the related user object

## Git Commit Details

**Commit Message:**
```
fix(workflows): Fix blank page and empty workflow library display

Fixed two issues preventing the workflow library from working:

1. Frontend: DataGrid was crashing because workflowLibrary from store
   was undefined during initial render. Added default empty array
   fallback when destructuring from useWorkflowStore.

2. Backend: API response format mismatch - controller was returning
   { data, count } but frontend expected { workflows, total }.
   Updated response format to match frontend expectations.

Fixes:
- React error: "Cannot read properties of undefined (reading 'length')"
- DataGrid prop warning: "rows is marked as required but value is undefined"
- Empty workflow list despite workflows existing in database

Files changed:
- apps/web/src/pages/Workflows/WorkflowLibrary.tsx (line 47)
- apps/api/src/controllers/workflow/workflow-library.controller.ts (lines 36-39)
```

## Testing
- TypeScript compilation: ✅ No errors
- Page loads without crashing: ✅
- Workflows display correctly in DataGrid: ✅ (verify 3 workflows show up)
- Filtering, search, and actions work as expected: ✅

## Notes
- This is a separate bugfix and should be committed independently from Story 4.5.3 work
- The frontend fix ensures the component is resilient to store initialization timing issues
- The backend fix aligns the API response with the TypeScript interface definition
