# Dev Notes

## Previous Story Insights

**From Story 4.2: Strap Creation and Initialization**
- Straps are created with workflow snapshots stored in workflowSnapshot JSONB field
- UIDs follow format "STR-{YYYY}-{###}" with automatic generation
- Workflow steps include type field that can be 'PCBAssignment' to trigger PCB assignment
- Components are pre-allocated during strap creation (stored in components JSONB array)
- PCBs are NOT pre-allocated - they remain null until assigned at PCBAssignment step
- WebSocket broadcasting uses room pattern: 'workflow-{workflowId}'
- Strap creation uses database transactions for atomic operations
- Inventory availability must be checked before operations

**From Story 4.1: Kanban Board Interface**
- Kanban board uses drag-and-drop to advance straps through workflow steps
- Step advancement triggers different operations based on step type
- PCBAssignment step type blocks advancement until PCB is assigned
- Real-time updates use Socket.io WebSocket connections
- Zustand store manages kanban state with Map-based storage for O(1) lookups

## Data Models and Database Schema

### PCB Entity [Source: architecture/data-models.md#pcb]

```typescript
interface PCB {
  id: string;                    // UUID database identifier
  serialNumber: string;          // 6-digit unique serial (e.g., "000001")
  status: 'Unflashed' | 'Flashed' | 'Available' | 'Assigned' | 'InUse' | 'Failed' | 'Salvaged' | 'Quarantined';
  firmwareVersion: string | null;
  componentId: string;           // Foreign key to components.id
  flashedAt: Date | null;
  flashedBy: string | null;      // User ID
  testStatus: 'Pending' | 'Pass' | 'Fail' | null;
  testedAt: Date | null;
  currentStrapId: string | null; // Foreign key to straps.uid (nullable)
  quarantineReason: string | null;
  history: PCBHistoryEntry[];    // JSONB array
}

interface PCBHistoryEntry {
  timestamp: Date;
  action: string;                // "assigned", "salvaged", "failed", etc.
  strapId?: string;              // strap UID if relevant
  userId: string;
  notes?: string;
}
```

**Database Table: pcbs** [Source: architecture/database-schema.md]
- serial_number: CHAR(6) UNIQUE NOT NULL with CHECK constraint `^[0-9]{6}$`
- component_id: UUID NOT NULL REFERENCES components(id)
- status: pcb_status enum
- current_strap_id: UUID REFERENCES straps.uid (can be null)
- history: JSONB DEFAULT '[]'
- Indexes:
  - idx_pcbs_serial ON serial_number
  - idx_pcbs_status ON status
  - idx_pcbs_available ON status WHERE status IN ('Available', 'Salvaged')
  - idx_pcbs_strap ON current_strap_id WHERE current_strap_id IS NOT NULL

**View: available_pcbs** [Source: architecture/database-schema.md]
```sql
CREATE VIEW available_pcbs AS
SELECT
    p.*,
    c.name as component_name,
    c.sku as component_sku
FROM pcbs p
JOIN components c ON p.component_id = c.id
WHERE p.status IN ('Available', 'Salvaged')
    AND p.test_status = 'Pass'
ORDER BY p.serial_number;
```

### Strap Entity - PCB Assignment Fields [Source: architecture/data-models.md#strap]

```typescript
interface Strap {
  uid: string;                   // PRIMARY KEY
  workflowId: string;
  workflowSnapshot: Workflow;    // JSONB - immutable workflow definition
  currentStepIndex: number;      // Current position in workflow
  pcbId: string | null;          // Foreign key to pcbs.id (nullable until assigned)
  status: 'Queued' | 'InProgress' | 'Blocked' | 'Testing' | 'Complete' | 'Scrapped';
  // ... other fields
}
```

**Database Table: straps**
- pcb_id: UUID REFERENCES pcbs(id) (nullable)
- Index: idx_straps_pcb ON pcb_id WHERE pcb_id IS NOT NULL

### WorkflowStep - PCBAssignment Type [Source: architecture/data-models.md#workflow]

```typescript
interface WorkflowStep {
  id: string;
  order: number;
  name: string;
  type: 'Manual' | 'ResourceConsumption' | 'QualityGate' | 'PCBAssignment';
  requiredComponents: {
    componentId: string;
    quantity: number;
    consumeOnComplete: boolean;
  }[];
  estimatedDuration: number;
  instructions?: string;
  validationRules?: Record<string, any>;
}
```

**PCBAssignment Step Type**
- When step.type === 'PCBAssignment', strap advancement requires PCB assignment
- Step advancement blocked until strap.pcbId is not null
- Triggers PCB assignment dialog in frontend

### Component Compatibility [Source: architecture/database-schema.md]

**Table: component_compatibility**
- component_a_id: UUID REFERENCES components(id)
- component_b_id: UUID REFERENCES components(id)
- is_compatible: BOOLEAN (default false)
- Index: idx_compatibility_lookup ON (component_a_id, component_b_id)

**Component Entity compatibility_rules** [Source: architecture/data-models.md#component]
- compatibility_rules: JSONB - Record<string, boolean>
- Stores compatibility matrix for component relationships
- Used to filter available PCBs based on strap's existing components

## API Specifications

### POST /straps/{uid}/assign-pcb [Source: architecture/api-specification.md + Core Workflow 1]

**Endpoint:** `/api/v1/straps/{uid}/assign-pcb`
**Method:** POST
**Auth:** Required (Bearer JWT)

**Request Body:**
```typescript
{
  pcbSerialNumber: string;       // 6-digit serial number
  notes?: string;                // Optional assignment notes
  forceScrap?: boolean;          // If true, auto-scrap conflicting strap
  scrapReason?: string;          // Required if forceScrap is true
}
```

**Response: 200 OK**
```typescript
{
  strap: Strap;                  // Updated strap with pcbId populated
  pcb: PCB;                      // Updated PCB with status "Assigned"
}
```

**Response: 409 Conflict (PCB already assigned)**
```typescript
{
  error: {
    code: "PCB_CONFLICT",
    message: "PCB {serial} is already assigned to strap {uid}",
    details: {
      pcbSerialNumber: string;
      conflictingStrapUid: string;
      conflictingStrapStatus: string;
    }
  }
}
```

**Response: 400 Bad Request**
- Workflow step is not PCBAssignment type
- PCB not found
- PCB not available (status not 'Available' or 'Salvaged')
- PCB test status not 'Pass'
- PCB incompatible with strap components

**Response: 404 Not Found**
- Strap not found

### GET /pcbs/available [Source: architecture/api-specification.md + inferred]

**Endpoint:** `/api/v1/pcbs/available`
**Method:** GET
**Auth:** Required (Bearer JWT)

**Query Parameters:**
```typescript
{
  componentIds?: string[];       // Filter by compatibility with these components
  limit?: number;                // Default: 100
  offset?: number;               // For pagination
}
```

**Response: 200 OK**
```typescript
{
  data: PCB[];                   // Available PCBs filtered by criteria
  total: number;
  hasMore: boolean;
}
```

### POST /straps/batch/assign-pcbs [Source: inferred from AC 7]

**Endpoint:** `/api/v1/straps/batch/assign-pcbs`
**Method:** POST
**Auth:** Required (Bearer JWT)

**Request Body:**
```typescript
{
  assignments: Array<{
    strapUid: string;
    pcbSerialNumber: string;
  }>;
}
```

**Response: 200 OK**
```typescript
{
  successful: Array<{
    strapUid: string;
    pcbSerialNumber: string;
  }>;
  failed: Array<{
    strapUid: string;
    pcbSerialNumber: string;
    reason: string;
  }>;
  totalProcessed: number;
}
```

## Backend Architecture

### Controller Implementation [Source: architecture/backend-architecture.md#controller-template]

**File:** apps/api/src/controllers/strap.controller.ts

**Method: assignPCB**
```typescript
async assignPCB(req: Request, res: Response, next: NextFunction) {
  try {
    const { uid } = req.params;
    const { pcbSerialNumber, notes, forceScrap, scrapReason } = req.body;
    const userId = req.user!.id;

    // Use transaction for atomic operation
    const result = await prisma.$transaction(async (trx) => {
      // Get strap with lock
      const strap = await strapService.getByIdForUpdate(uid, trx);

      // Validate strap is at PCBAssignment step
      const currentStep = strap.workflowSnapshot.steps[strap.currentStepIndex];
      if (currentStep.type !== 'PCBAssignment') {
        throw new AppError('Current step does not require PCB assignment', 400);
      }

      // Get PCB and check availability
      const pcb = await pcbService.findBySerial(pcbSerialNumber, trx);
      if (!pcb) {
        throw new AppError(`PCB ${pcbSerialNumber} not found`, 404);
      }

      // Check conflict
      if (pcb.currentStrapId && pcb.status === 'Assigned') {
        if (!forceScrap) {
          // Return conflict for frontend to handle
          const conflict = await strapService.getById(pcb.currentStrapId, trx);
          throw new AppError('PCB_CONFLICT', 409, {
            pcbSerialNumber,
            conflictingStrapUid: conflict.uid,
            conflictingStrapStatus: conflict.status
          });
        } else {
          // Auto-scrap conflicting strap
          await strapService.scrap(pcb.currentStrapId, scrapReason, true, userId, trx);
        }
      }

      // Check compatibility
      const compatible = await pcbService.checkCompatibility(
        pcb.componentId,
        strap.components.map(c => c.componentId),
        trx
      );
      if (!compatible) {
        throw new AppError('PCB incompatible with strap components', 400);
      }

      // Assign PCB
      const updatedStrap = await strapService.assignPCB(uid, pcb.id, userId, notes, trx);
      const updatedPCB = await pcbService.updateStatus(
        pcb.id,
        'Assigned',
        uid,
        userId,
        trx
      );

      return { strap: updatedStrap, pcb: updatedPCB };
    });

    // Broadcast WebSocket event
    this.wsManager.broadcastToRoom(`workflow-${result.strap.workflowId}`, {
      type: 'strap.pcb_assigned',
      data: {
        strapUid: result.strap.uid,
        pcbSerialNumber: result.pcb.serialNumber,
        userId
      }
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
}
```

### Service Layer [Source: architecture/backend-architecture.md#service-architecture]

**File:** apps/api/src/services/strap.service.ts

**Key Methods:**
- `assignPCB(uid: string, pcbId: string, userId: string, notes: string, trx)`: Assigns PCB to strap
- `scrap(uid: string, reason: string, salvagePCB: boolean, userId: string, trx)`: Scraps strap and optionally salvages PCB

**File:** apps/api/src/services/pcb.service.ts

**Key Methods:**
- `findBySerial(serialNumber: string, trx)`: Finds PCB by serial number
- `checkCompatibility(pcbComponentId: string, strapComponentIds: string[], trx)`: Checks component compatibility
- `getAvailable(componentIds: string[], limit, offset, trx)`: Returns available PCBs filtered by compatibility
- `updateStatus(id: string, status: string, strapId: string, userId: string, trx)`: Updates PCB status and history

### Repository Layer [Source: architecture/backend-architecture.md#data-access-layer]

**File:** apps/api/src/repositories/pcb.repository.ts

**Base Class:** Extends BaseRepository<PCB>

**Custom Methods:**
- `findBySerial(serialNumber: string, trx)`: Query by serial_number with unique constraint
- `findAvailableWithCompatibility(componentIds: string[], trx)`: Joins with component_compatibility
- `updateHistory(id: string, entry: PCBHistoryEntry, trx)`: Appends to history JSONB array

### Database Transaction Pattern [Source: architecture/backend-architecture.md#controller-template]

```typescript
await prisma.$transaction(async (trx) => {
  // All operations must pass trx parameter
  const strap = await strapRepository.findByIdForUpdate(uid, trx);  // Row lock
  const pcb = await pcbRepository.findBySerial(serial, trx);

  // If any operation throws, entire transaction rolls back
  await strapRepository.update(uid, { pcbId: pcb.id }, trx);
  await pcbRepository.update(pcb.id, { currentStrapId: uid, status: 'Assigned' }, trx);

  return { strap, pcb };
});
```

**Critical Rules:**
- ALL database operations in transaction MUST use trx parameter
- Use findByIdForUpdate() for row-level locking on updates
- Transaction auto-rolls back on any error
- Return values from transaction callback

## Frontend Architecture

### Component Structure [Source: architecture/frontend-architecture.md#component-organization]

**PCB Assignment Dialog**
- **File:** apps/web/src/components/production/PCBAssignmentDialog.tsx
- **Props:**
```typescript
interface PCBAssignmentDialogProps {
  open: boolean;
  strapUid: string;
  strapComponents: StrapComponent[];  // For compatibility filtering
  onClose: () => void;
  onAssigned: (strap: Strap) => void;
}
```
- **Features:**
  - Material-UI Dialog component
  - Autocomplete for PCB serial number with live filtering
  - Displays PCB details: firmware version, test status
  - Calls GET /pcbs/available with componentIds from strap
  - Submits to POST /straps/{uid}/assign-pcb
  - Handles 409 conflict by opening PCBConflictDialog

**PCB Conflict Resolution Dialog**
- **File:** apps/web/src/components/production/PCBConflictDialog.tsx
- **Props:**
```typescript
interface PCBConflictDialogProps {
  open: boolean;
  pcbSerialNumber: string;
  conflictingStrapUid: string;
  conflictingStrapStatus: string;
  onScrapAndReassign: (scrapReason: string) => void;
  onCancel: () => void;
}
```
- **Features:**
  - Shows conflict details
  - Input field for scrap reason
  - "Scrap and Assign" button calls onScrapAndReassign
  - "Cancel" button returns to serial selection

**Kanban Integration** [Source: architecture/frontend-architecture.md#component-template]
- Detect PCBAssignment step: `strap.workflowSnapshot.steps[strap.currentStepIndex].type === 'PCBAssignment'`
- Show PCB indicator icon on strap card if at PCBAssignment step and pcbId is null
- On drag-to-advance, check if next step is PCBAssignment:
  - If yes, open PCBAssignmentDialog
  - Block advancement until PCB assigned
- Display assigned PCB serial on strap card after assignment

### State Management [Source: architecture/frontend-architecture.md#state-management-architecture]

**File:** apps/web/src/stores/kanbanStore.ts

**New Actions:**
```typescript
interface KanbanState {
  // ... existing state

  updateStrapPCB: (strapUid: string, pcb: PCB) => void;
  handlePCBAssignedEvent: (data: { strapUid: string, pcbSerialNumber: string }) => void;
}

// Implementation with Zustand + Immer
updateStrapPCB: (strapUid, pcb) => {
  set(state => {
    const strap = state.straps.get(strapUid);
    if (strap) {
      strap.pcbId = pcb.id;
      strap.pcbSerialNumber = pcb.serialNumber;  // Derived field for display
    }
  });
}
```

### API Service Layer [Source: architecture/frontend-architecture.md#service-example]

**File:** apps/web/src/services/api/strapService.ts

```typescript
async assignPCB(uid: string, assignment: PCBAssignment): Promise<{strap: Strap, pcb: PCB}> {
  const { data } = await apiClient.post(`/straps/${uid}/assign-pcb`, assignment);
  return data;
}

async scrapWithReason(uid: string, reason: string, salvagePCB: boolean): Promise<void> {
  await apiClient.post(`/straps/${uid}/scrap`, { reason, salvagePCB });
}
```

**File:** apps/web/src/services/api/pcbService.ts

```typescript
async getAvailable(componentIds: string[]): Promise<PCB[]> {
  const { data } = await apiClient.get('/pcbs/available', {
    params: { componentIds }
  });
  return data.data;
}
```

### Form Management [Source: architecture/tech-stack.md#additional-key-libraries]

**React Hook Form Usage:**
```typescript
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

const { register, handleSubmit, formState: { errors } } = useForm({
  resolver: zodResolver(PCBAssignmentSchema),  // From packages/shared
  defaultValues: {
    pcbSerialNumber: '',
    notes: ''
  }
});
```

## Project Structure Alignment

### Shared Package [Source: architecture/unified-project-structure.md]

**Types File:** packages/shared/src/types/strap.ts
```typescript
export interface PCBAssignment {
  pcbSerialNumber: string;
  notes?: string;
  forceScrap?: boolean;
  scrapReason?: string;
}

export interface PCBConflict {
  pcbSerialNumber: string;
  conflictingStrapUid: string;
  conflictingStrapStatus: string;
}
```

**Types File:** packages/shared/src/types/pcb.ts
```typescript
// Use existing PCB interface from data models
export type { PCB, PCBHistoryEntry } from './generated';  // Prisma generated types
```

**Validation Schema:** packages/shared/src/schemas/strap.schema.ts
```typescript
import { z } from 'zod';

export const PCBAssignmentSchema = z.object({
  pcbSerialNumber: z.string().regex(/^[0-9]{6}$/, 'Serial must be 6 digits'),
  notes: z.string().optional(),
  forceScrap: z.boolean().optional(),
  scrapReason: z.string().min(1).optional()
}).refine(
  (data) => !data.forceScrap || data.scrapReason,
  { message: 'Scrap reason required when force scrap is true', path: ['scrapReason'] }
);

export const BulkPCBAssignmentSchema = z.object({
  assignments: z.array(z.object({
    strapUid: z.string(),
    pcbSerialNumber: z.string().regex(/^[0-9]{6}$/)
  })).min(1).max(100)
});
```

**WebSocket Events:** packages/shared/src/types/websocket.ts
```typescript
export type WebSocketEvent =
  | { type: 'strap.created', data: Strap }
  | { type: 'strap.updated', data: Strap }
  | { type: 'strap.pcb_assigned', data: { strapUid: string, pcbSerialNumber: string, userId: string } }
  | { type: 'kanban.update', data: any };
```

### Backend File Locations [Source: architecture/unified-project-structure.md]
- Controllers: apps/api/src/controllers/strap.controller.ts (add assignPCB, bulkAssignPCBs methods)
- Services: apps/api/src/services/strap.service.ts, apps/api/src/services/pcb.service.ts
- Repositories: apps/api/src/repositories/pcb.repository.ts (may need new methods)
- Routes: apps/api/src/routes/v1/strap.routes.ts (add new endpoints)
- Schemas: Use from packages/shared/src/schemas/strap.schema.ts

### Frontend File Locations [Source: architecture/unified-project-structure.md]
- Components: apps/web/src/components/production/PCBAssignmentDialog.tsx
- Components: apps/web/src/components/production/PCBConflictDialog.tsx
- Components: apps/web/src/components/production/BulkPCBAssignmentDialog.tsx
- Components: apps/web/src/components/pcb/PCBAssignmentHistory.tsx
- Services: apps/web/src/services/api/strapService.ts, apps/web/src/services/api/pcbService.ts
- Stores: apps/web/src/stores/kanbanStore.ts (add PCB assignment actions)

## Coding Standards

### Critical Fullstack Rules [Source: architecture/coding-standards.md]

1. **Type Sharing:** Define PCBAssignment, PCBConflict in packages/shared/src/types/strap.ts
2. **Validation Sharing:** Define PCBAssignmentSchema in packages/shared/src/schemas/strap.schema.ts, import in both frontend and backend
3. **No Direct HTTP Calls:** Use strapService.assignPCB(), pcbService.getAvailable()
4. **Error Handling:** Pass all errors to next(error) in controllers
5. **State Updates:** Use Zustand set() with Immer for state updates
6. **Database Transactions:** PCB assignment MUST use transaction (atomic strap + PCB update)
7. **Component Imports:** Use @/ path alias (e.g., `import { Strap } from '@/types'`)
8. **WebSocket Events:** Define all events in packages/shared/src/types/websocket.ts
9. **Validation:** Use Zod schemas for all user input validation
10. **Async Operations:** Handle loading, error, and success states in frontend

### Naming Conventions [Source: architecture/coding-standards.md]
- Components: PascalCase (PCBAssignmentDialog.tsx)
- Hooks: camelCase with 'use' (usePCBAssignment.ts if needed)
- API Routes: kebab-case (/straps/{uid}/assign-pcb)
- Database Tables: snake_case (pcbs, straps)

## Testing Standards

### Backend Tests [Source: architecture/testing-strategy.md]

**Unit Tests:** apps/api/tests/unit/services/
- strap.service.test.ts: Test assignPCB method
- pcb.service.test.ts: Test conflict detection, compatibility filtering, getAvailable
- Mock all dependencies (repositories, Prisma)
- Test error scenarios: PCB not found, incompatible, conflict without forceScrap

**Integration Tests:** apps/api/tests/integration/api/
- pcb-assignment.test.ts: Test full API endpoints with test database
- Test scenarios:
  1. Successful assignment
  2. Conflict detection (409 response)
  3. Conflict resolution with forceScrap
  4. Compatibility filtering
  5. Bulk assignment with partial failures
  6. WebSocket event broadcasting
- Use test fixtures for PCBs and straps
- Clean database between tests

### Frontend Tests [Source: architecture/testing-strategy.md]

**Unit Tests:** apps/web/tests/unit/components/
- PCBAssignmentDialog.test.tsx: Test dialog rendering, autocomplete, submission
- PCBConflictDialog.test.tsx: Test conflict display, scrap action
- Test React Hook Form validation
- Mock API calls with MSW or vitest.mock
- Framework: Vitest + React Testing Library

**Integration Tests:** apps/web/tests/integration/
- Test complete PCB assignment flow with mocked API
- Test WebSocket event handling
- Test optimistic updates and rollback

### Testing Pyramid [Source: architecture/testing-strategy.md]
- Backend Unit: 30% (service layer methods)
- Frontend Unit: 30% (component behavior)
- Integration: 30% (API + database, UI flows)
- E2E: 10% (complete workflow with PCB assignment)

## Technical Constraints

### Workflow Step Validation
- Only allow PCB assignment when currentStep.type === 'PCBAssignment'
- Return 400 error if attempting to assign at wrong step
- Block step advancement if PCBAssignment step and pcbId is null

### PCB Availability Rules [Source: architecture/database-schema.md]
- PCB must have status 'Available' or 'Salvaged'
- PCB must have test_status 'Pass'
- Use available_pcbs view for filtering

### Component Compatibility [Source: architecture/data-models.md]
- Check compatibility_rules JSONB in components table
- Query component_compatibility table for is_compatible = true
- Filter available PCBs by compatibility with ALL strap components
- Return 400 error if PCB incompatible

### Conflict Resolution Strategy
1. Detect conflict: pcb.current_strap_id NOT NULL AND pcb.status = 'Assigned'
2. If forceScrap = false: Return 409 with conflict details
3. If forceScrap = true:
   - Scrap old strap (update status to 'Scrapped', set scrapped_at, scrap_reason)
   - Update PCB status to 'Salvaged'
   - Add history entry to PCB: {action: 'salvaged', strapId: old_uid}
   - Proceed with new assignment
4. ALL operations in single transaction

### PCB History Tracking [Source: architecture/data-models.md#pcb]
- Append to pcbs.history JSONB array (do NOT overwrite)
- Entry format:
```typescript
{
  timestamp: new Date(),
  action: 'assigned',  // or 'salvaged', 'failed', etc.
  strapId: strap.uid,
  userId: req.user.id,
  notes: 'Optional notes'
}
```
- Use Prisma array push: `history: { push: historyEntry }`

### Bulk Assignment Transaction Strategy
1. Validate ALL PCBs exist and available BEFORE transaction
2. If any validation fails, return 400 immediately
3. Begin transaction
4. Loop through assignments, try each one:
   - If assignment succeeds, add to successful array
   - If assignment fails, add to failed array with reason
   - Do NOT throw error - continue processing
5. Commit transaction
6. Return batch result with successful/failed counts
7. Broadcast WebSocket event for each successful assignment

## WebSocket Real-Time Updates

### Event Broadcasting [Source: architecture/backend-architecture.md#controller-template]

**After successful PCB assignment:**
```typescript
wsManager.broadcastToRoom(`workflow-${strap.workflowId}`, {
  type: 'strap.pcb_assigned',
  data: {
    strapUid: strap.uid,
    pcbSerialNumber: pcb.serialNumber,
    userId: req.user.id
  }
});
```

### Frontend Subscription [Source: architecture/frontend-architecture.md#state-management-architecture]

**In kanbanStore:**
```typescript
// Subscribe to room on mount
socket.on('strap.pcb_assigned', (event) => {
  get().handlePCBAssignedEvent(event.data);
});

handlePCBAssignedEvent: (data) => {
  set(state => {
    const strap = state.straps.get(data.strapUid);
    if (strap) {
      strap.pcbSerialNumber = data.pcbSerialNumber;  // Update for display
    }
  });

  // Show notification if update from other user
  if (data.userId !== currentUserId) {
    showNotification(`PCB ${data.pcbSerialNumber} assigned to ${data.strapUid}`);
  }
}
```

### Optimistic Update Pattern

1. User submits PCB assignment
2. Immediately update kanbanStore (optimistic):
   ```typescript
   updateStrapPCB(strapUid, { serialNumber: pcbSerialNumber });
   ```
3. Make API call
4. On success: Server WebSocket event confirms update
5. On error: Rollback optimistic update, show error notification with retry

## Security Considerations

### Authentication & Authorization [Source: architecture/backend-architecture.md#authentication-and-authorization]
- All PCB assignment endpoints require JWT authentication
- Use authenticate middleware on all routes
- User ID from req.user.id for audit trail (createdBy, userId in history)
- No specific role requirements (all authenticated users can assign PCBs)

### Audit Trail [Source: architecture/data-models.md]
- PCB history array tracks all assignments with userId and timestamp
- Strap updatedAt automatically updated via database trigger
- PCB updatedAt automatically updated via database trigger
- No separate audit_logs entry needed for PCB assignment

### Input Validation
- Zod schema validates serial number format (6 digits)
- Prisma prevents SQL injection
- JSONB fields validated against TypeScript interfaces
- Scrap reason required if forceScrap is true

## Error Handling

### Backend Error Format [Source: architecture/api-specification.md#components]
```typescript
{
  error: {
    code: string;           // 'PCB_CONFLICT', 'PCB_NOT_FOUND', etc.
    message: string;
    details?: object;       // Conflict details, missing fields, etc.
    timestamp: string;
    requestId: string;
  }
}
```

### Common Error Scenarios

**PCB Not Found (404):**
```typescript
throw new AppError(`PCB ${serialNumber} not found`, 404);
```

**PCB Conflict (409):**
```typescript
throw new AppError('PCB_CONFLICT', 409, {
  pcbSerialNumber,
  conflictingStrapUid,
  conflictingStrapStatus
});
```

**Incompatible PCB (400):**
```typescript
throw new AppError(`PCB ${serialNumber} incompatible with strap components`, 400);
```

**Wrong Workflow Step (400):**
```typescript
throw new AppError('Current step does not require PCB assignment', 400);
```

**PCB Not Available (400):**
```typescript
throw new AppError(`PCB ${serialNumber} not available (status: ${pcb.status})`, 400);
```

### Frontend Error Handling
- Use Material-UI Snackbar for error notifications
- Display user-friendly messages extracted from error.message
- For 409 conflicts, open PCBConflictDialog automatically
- Provide retry option on transient errors
- Log detailed errors to console for debugging

## Core Workflow Reference

### Workflow 1: Strap Production with PCB Assignment [Source: architecture/core-workflows.md#workflow-1]

This story implements the PCB assignment portion of the core workflow:

1. Technician drags strap to "PCB Assembly" step (or any step with type='PCBAssignment')
2. Frontend detects step type, opens PCBAssignmentDialog
3. Dialog fetches available PCBs filtered by compatibility
4. Technician selects PCB serial number (autocomplete)
5. Frontend calls POST /straps/{uid}/assign-pcb
6. Backend validates PCB availability and compatibility
7. If conflict detected, return 409 error
8. Frontend shows PCBConflictDialog with option to scrap old strap
9. If user confirms scrap, resubmit with forceScrap=true
10. Backend scraps old strap and assigns PCB in transaction
11. Update strap.pcbId and pcb.currentStrapId, pcb.status to 'Assigned'
12. Add PCB history entry
13. Broadcast 'strap.pcb_assigned' WebSocket event
14. All connected clients update their kanban boards
15. Display PCB serial on strap card

**Transaction guarantees:**
- Atomic operation: strap update + PCB update + history entry
- If any step fails, entire operation rolls back
- No partial state (e.g., PCB assigned but strap not updated)
