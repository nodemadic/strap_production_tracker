# Dev Notes

## Overview
This story adds a UI layer for PCB testing workflow that was missing from Story 2.5 (PCB Lifecycle State Management). The backend API endpoints and state transition logic already exist; this story focuses on the frontend dialog components and minor backend adjustments.

## Existing Infrastructure

### Backend (Already Implemented in Story 2.5)
- **PCB Lifecycle Service:** `apps/api/src/services/pcb-lifecycle.service.ts`
  - `transitionPCBState(pcbId, newState, userId, notes)` - handles state transitions
  - Valid transitions: `Flashed → Available` (test passed), `Flashed → Failed` (test failed)
  - **Note:** This method does NOT update `testStatus`, `testedAt`, or `testedBy` fields
- **API Endpoints:** `apps/api/src/routes/v1/pcb.routes.ts`
  - `POST /api/v1/pcbs/:id/transition` - transition PCB state (status only, not testStatus)
  - `GET /api/v1/pcbs/:id/history` - get PCB history
- **PCB Repository:** `apps/api/src/repositories/pcb.repository.ts`
  - `updateState()` - updates status and appends to history

### Database Schema
```prisma
model PCB {
  status          PCBStatus   @default(Unflashed)
  testStatus      TestStatus? @map("test_status")
  testResults     Json?       @map("test_results")
  testedAt        DateTime?   @map("tested_at")
  testedBy        String?     @map("tested_by")
  // ...
}

enum TestStatus {
  Pending
  Pass
  Fail
}
```

### Frontend (Existing Components)
- **PCB Inventory Table:** `apps/web/src/components/pcb/PCBInventoryTable.tsx`
  - Already displays testStatus column with colored chips
  - Has filter for test status
  - Uses `pcbService.getInventory()` for data fetching
- **PCB Service:** `apps/web/src/services/api/pcbService.ts`
  - Need to add methods for test result recording

## Implementation Guidance

### Task 1: Default Test Status on Flash
The `testStatus` should default to `Pending` when a PCB is flashed. **No schema change required** - set the default in repository code:

- **`apps/api/src/repositories/pcb.repository.ts`** - Update `createPCB()` and `createBulkPCBs()` methods to explicitly set `testStatus: 'Pending'` in the Prisma create call
- The frontend `pcbService.ts` already returns `testStatus: 'Pending'` in CQRS placeholder responses (lines 44, 77), so this aligns frontend/backend behavior

### Task 2 & 3: Dialog Components
Follow existing dialog patterns in the codebase:
- `apps/web/src/components/production/PCBAssignmentDialog.tsx` - good reference
- `apps/web/src/components/production/BulkPCBAssignmentDialog.tsx`

Dialog structure:
```tsx
<Dialog open={open} onClose={onClose}>
  <DialogTitle>Record PCB Test Result</DialogTitle>
  <DialogContent>
    {/* PCB details */}
    {/* Action buttons */}
  </DialogContent>
  <DialogActions>
    <Button onClick={onClose}>Cancel</Button>
  </DialogActions>
</Dialog>
```

### Task 4: API Endpoint - Create Dedicated Test Result Endpoint (Required)

The existing `/api/v1/pcbs/:id/transition` endpoint only handles status transitions and does NOT update `testStatus`, `testedAt`, or `testedBy` fields. **A new dedicated endpoint is required.**

```typescript
// POST /api/v1/pcbs/:id/test-result
{ result: 'Pass' | 'Fail', notes?: string }
```

This endpoint must handle:
1. Validate PCB is in `Flashed` state with `Pending` testStatus
2. Set `testStatus` to Pass/Fail
3. Transition `status` to Available (Pass) or Failed (Fail)
4. Set `testedAt` to current timestamp
5. Set `testedBy` to current user ID
6. Record in PCB history with all changes

**Implementation location:** Create new controller method in `apps/api/src/controllers/pcb-lifecycle.controller.ts` and add route in `apps/api/src/routes/v1/pcb.routes.ts`

### Task 5 & 6: Table Enhancements
For the action menu, use MUI components:
```tsx
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import MoreVertIcon from '@mui/icons-material/MoreVert';
```

For row click handling with DataGrid:
```tsx
<DataGrid
  onRowClick={(params) => handleRowClick(params.row)}
  // ...
/>
```

Prevent action menu click from triggering row click:
```tsx
<IconButton onClick={(e) => {
  e.stopPropagation();
  handleMenuOpen(e, row);
}}>
```

## State Transition Matrix (Reference)
```
Unflashed → Flashed (on flash)
Flashed → Available (test pass) | Failed (test fail)
Available → Assigned (strap assignment)
Assigned → InUse (production)
InUse → Salvaged | Quarantined
Salvaged → Assigned (with warning)
Failed → terminal (no forward transitions)
Quarantined → terminal (no forward transitions)
```

## Testing Notes
- Mock `pcbService` methods in component tests
- Use MSW or similar for API mocking in integration tests
- Test edge cases: PCB already tested, invalid transitions, concurrent updates

## File References
- PCB Lifecycle Service: `apps/api/src/services/pcb-lifecycle.service.ts`
- PCB Repository: `apps/api/src/repositories/pcb.repository.ts`
- PCB Service (Frontend): `apps/web/src/services/api/pcbService.ts`
- PCB Inventory Table: `apps/web/src/components/pcb/PCBInventoryTable.tsx`
- Existing Dialog Examples: `apps/web/src/components/production/PCBAssignmentDialog.tsx`
- Shared Types: `packages/shared/src/types/pcb.ts`
