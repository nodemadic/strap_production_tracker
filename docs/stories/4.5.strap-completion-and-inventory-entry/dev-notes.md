# Dev Notes

## Previous Story Insights

**From Story 4.4 (Production Step Execution):**
- Step execution uses atomic transactions with inventory consumption
- WebSocket broadcasting pattern established for real-time updates
- StepHistory JSON field stores execution metadata including duration, notes, and completion information
- Material-UI dialog components require proper ARIA labels and keyboard navigation
- Zustand store uses immer middleware for optimistic updates
- Service methods accept transaction client for atomic multi-step operations

**From Story 4.2 (Strap Creation and Initialization):**
- Strap UID format: STR-{YYYY}-{###} with unique generation logic
- Component allocation validated with inventory checks inside transactions
- Shared validation schemas provide type safety across frontend and backend
- WebSocket events broadcast to workflow-specific rooms: `workflow-${workflowId}`

**From Story 4.3 (PCB Assignment at Production Stage):**
- PCB lifecycle tracking through status changes (Available → Assigned → InUse)
- PCB history records all assignments and state changes
- Conflict resolution dialogs provide inline workflows

**Key Learnings:**
- Always use transactions for multi-table operations (strap completion + finished inventory creation)
- WebSocket events should include rich metadata for client-side updates without refetch
- Quality gates require explicit confirmation, not implicit acceptance
- Completion metrics calculation should be efficient and cached where possible

## Data Models

### Strap Model
[Source: architecture/data-models.md#strap, database-schema.md lines 116-137]

```typescript
interface Strap {
  uid: string; // STR-{YYYY}-{###} format
  workflowId: string;
  workflowVersion: number;
  currentStepIndex: number;
  status: 'Queued' | 'InProgress' | 'Blocked' | 'Testing' | 'Complete' | 'Scrapped';
  priority: 'Normal' | 'High' | 'Urgent';
  components: StrapComponent[];
  pcbId: string | null;
  startedAt: Date;
  completedAt: Date | null; // Set when status becomes 'Complete' (AC: 1)
  scrappedAt: Date | null;
  scrapReason: string | null;
  orderId: string | null;
  createdBy: string;
  assignedTo: string | null;
  productionNotes: string | null;
  stepHistory: StepHistoryEntry[];
}

interface StepHistoryEntry {
  stepIndex: number;
  startedAt: Date;
  completedAt: Date | null;
  completedBy: string | null;
  notes: string | null;
  duration?: number; // milliseconds, calculated from startedAt to completedAt
}
```

### New: FinishedStrap Model (AC: 3, 4)
[New model for this story - will be created in Prisma migration]

```typescript
// New table: finished_straps
interface FinishedStrap {
  id: string; // UUID
  strapUid: string; // FK to straps.uid (AC: 4)
  completedAt: Date; // Timestamp of completion (AC: 1)
  qualityVerifiedBy: string; // User who confirmed quality check (AC: 2)
  completionMetrics: CompletionMetrics; // JSON field (AC: 6)
  componentSnapshot: StrapComponent[]; // Copy of components at completion (AC: 4)
  isAvailableForOrders: boolean; // Default: true (AC: 5)
  quarantineReason: string | null; // If quarantined (AC: 7)
  quarantinedAt: Date | null; // Timestamp of quarantine (AC: 7)
  createdAt: Date;
}

interface CompletionMetrics {
  totalDurationMs: number; // Total production time (AC: 6)
  stepDurations: {
    stepIndex: number;
    stepName: string;
    durationMs: number;
  }[]; // Per-step durations (AC: 6)
  resourcesConsumed: {
    componentId: string;
    componentName: string;
    quantity: number;
  }[]; // Resource consumption summary (AC: 6)
  bottleneckSteps: number[]; // Step indices with longest durations (AC: 6)
}
```

**Database Migration Requirements:**
- Create `finished_straps` table with proper indexes
- Add FK constraint to `straps.uid` with ON DELETE RESTRICT
- Add FK constraint to `users.id` for `quality_verified_by`
- Create index on `completed_at` for date range queries
- Create index on `is_available_for_orders` for order allocation queries

### PCB Model Update
[Source: architecture/data-models.md#pcb]

When strap completes:
- PCB status transitions: `Assigned` → `InUse` (AC: 1)
- If quarantined: PCB status → `Quarantined` (AC: 7)

```typescript
interface PCB {
  // ... existing fields
  status: 'Unflashed' | 'Flashed' | 'Available' | 'Assigned' | 'InUse' | 'Failed' | 'Salvaged' | 'Quarantined';
  currentStrapId: string | null; // Remains set even after completion (history tracking)
}
```

## API Specifications

### Existing Strap Endpoints
[Source: architecture/api-specification.md#strap-production]

- `GET /straps` - List straps (kanban board data)
- `POST /straps` - Create new strap
- `POST /straps/:uid/advance` - Advance strap to next workflow step
- `POST /straps/:uid/complete-step` - Complete current step (from Story 4.4)

### New Endpoints for Story 4.5

**Complete Strap Production:**
```yaml
POST /straps/:uid/complete
  Summary: Complete strap production and add to finished inventory (AC: 1, 2, 3)
  Request Body:
    - qualityCheckConfirmed: boolean (required, must be true) (AC: 2)
    - verifiedBy: string (user ID)
    - notes?: string (optional completion notes)
  Response:
    - 200: Strap completed successfully with metrics
    - 400: Not on final workflow step or quality check not confirmed
    - 404: Strap not found
  Side Effects:
    - Updates strap.status to 'Complete' and sets completedAt (AC: 1)
    - Creates finished_straps record (AC: 3)
    - Calculates and stores completion metrics (AC: 6)
    - Sets isAvailableForOrders to true (AC: 5)
    - Updates PCB status to 'InUse'
    - Broadcasts WebSocket event 'strap.completed' with metrics
```

**Quarantine Strap:**
```yaml
POST /straps/:uid/quarantine
  Summary: Quarantine strap due to quality issues (AC: 7)
  Request Body:
    - reason: string (required: 'Quality Issue' | 'Component Defect' | 'PCB Failure' | 'Other')
    - issueDescription: string (required, detailed description)
    - quarantinedBy: string (user ID)
  Response:
    - 200: Strap quarantined successfully
    - 404: Strap not found
  Side Effects:
    - Updates strap.status to 'Complete' with quarantine_reason (AC: 7)
    - Creates finished_straps record with isAvailableForOrders = false
    - Updates PCB status to 'Quarantined' if assigned
    - Broadcasts WebSocket event 'strap.quarantined'
```

**Get Finished Inventory:**
```yaml
GET /straps/finished
  Summary: Retrieve finished straps inventory (AC: 3, 5)
  Query Parameters:
    - startDate?: string (ISO date)
    - endDate?: string (ISO date)
    - productLine?: string
    - availableForOrders?: boolean (filter by availability) (AC: 5)
    - page?: number (pagination)
    - limit?: number (pagination)
  Response:
    - 200: Paginated list of finished straps with metrics
    - Items include: strapUid, completedAt, metrics, isAvailableForOrders
```

### WebSocket Events

**New Event Type Definitions for Story 4.5:** (Add to packages/shared/src/types/kanban.ts)

```typescript
// Strap completion notification (AC: 1, 6)
interface StrapCompletedEvent {
  type: 'strap.completed';
  strapUid: string;
  workflowId: string;
  completedBy: string;
  completionMetrics: CompletionMetrics; // Include metrics in event (AC: 6)
  isAvailableForOrders: boolean; // (AC: 5)
  timestamp: Date;
}

// Strap quarantine notification (AC: 7)
interface StrapQuarantinedEvent {
  type: 'strap.quarantined';
  strapUid: string;
  workflowId: string;
  reason: string;
  issueDescription: string;
  quarantinedBy: string;
  timestamp: Date;
}
```

**Broadcasting Pattern:**
- Broadcast to workflow room: `workflow:${workflowId}` (use `getWorkflowRoom()` helper)
- Include full completion metrics in event to avoid additional API calls
- Clients remove completed/quarantined straps from kanban view
- Finished inventory view updates in real-time with new completions

## Component Specifications

### Backend Components

**Service Layer**
[Source: architecture/backend-architecture.md#service-architecture]

**Location:** `apps/api/src/services/strap.service.ts`

Extend with new methods:
- `completeStrap(uid, qualityCheckConfirmed, verifiedBy)` - Atomic completion with metrics (AC: 1, 2, 3, 4, 6)
- `quarantineStrap(uid, reason, issueDescription, quarantinedBy)` - Quarantine handling (AC: 7)
- `getFinishedInventory(filters)` - Query finished_straps table (AC: 3, 5)

**New Service:** `apps/api/src/services/metrics.service.ts`

Create new service for metrics calculation:
- `calculateCompletionMetrics(strap: Strap): CompletionMetrics` - Calculate all metrics (AC: 6)
  - Total duration from startedAt to completedAt
  - Per-step durations from stepHistory
  - Resource consumption from inventory adjustments (linked via relatedStrapId)
  - Identify bottleneck steps (top 3 longest durations)

**Controller Layer**
[Source: architecture/backend-architecture.md#controllerroute-organization]

**Location:** `apps/api/src/controllers/strap.controller.ts`

Add new endpoint handlers:
- `completeStrap(req, res, next)` - Handle completion request (AC: 1, 2, 3)
- `quarantineStrap(req, res, next)` - Handle quarantine request (AC: 7)
- `getFinishedInventory(req, res, next)` - Return finished inventory (AC: 3, 5)

**Pattern:** Extract user from `req.user` (set by auth middleware), use transactions for atomic operations, broadcast WebSocket events after success

**Repository Layer**
[Source: architecture/backend-architecture.md#data-access-layer]

**Location:** `apps/api/src/repositories/strap.repository.ts`

Extend with new methods:
- `createFinishedStrap(data, tx)` - Create finished_straps record (AC: 3)
- `getFinishedStraps(filters, tx)` - Query finished inventory (AC: 3, 5)
- Transaction support via optional `tx` parameter

### Frontend Components

**Kanban Components**
[Source: architecture/frontend-architecture.md#component-organization]

**Location:** `apps/web/src/components/kanban/`

**New Components:**
- `QualityCheckDialog.tsx` - Quality confirmation dialog (AC: 2)
  - Props: strap, open, onClose, onConfirm, onQuarantine
  - Uses Material-UI Dialog, Checkbox, Button
  - Renders quality checklist from workflow requirements
  - Validates all checks complete before enabling confirm button

- `QuarantineDialog.tsx` - Quarantine handling dialog (AC: 7)
  - Props: strap, open, onClose, onSubmit
  - Uses Material-UI Dialog, Select, TextField
  - Reason dropdown and detailed description field
  - Option to salvage PCB

- `CompletionMetricsDialog.tsx` - Metrics display (AC: 6)
  - Props: metrics, open, onClose
  - Uses Material-UI Dialog, Typography, Table, Chip
  - Visualizes completion metrics with charts/tables
  - Export button for reporting

**Updated Components:**
- `StepActionMenu.tsx` - Add completion actions (AC: 1, 7)
  - Add "Complete Production" action (final step only)
  - Add "Quarantine" action (any step)

- `KanbanCard.tsx` - Visual indicator for final step (AC: 1)
  - Show "Ready for Completion" badge on final step
  - Highlight card border

**Inventory Components**

**New Page:** `apps/web/src/pages/Inventory/FinishedInventory.tsx` (AC: 3, 5)
- Material-UI DataGrid for finished straps list
- Columns: Strap UID, Product Type, Completed At, Duration, Available for Orders
- Filters: Date range, Product line, Availability
- Row actions: View Details, View Metrics, Allocate to Order
- Real-time updates via WebSocket

**State Management**
[Source: architecture/frontend-architecture.md#state-management-architecture]

**Location:** `apps/web/src/stores/kanbanStore.ts`

Extend with new actions:
- `completeStrap(uid, qualityCheckConfirmed)` - Call completion API (AC: 1, 2)
- `quarantineStrap(uid, reason, issueDescription)` - Call quarantine API (AC: 7)
- Handle `strap.completed` and `strap.quarantined` WebSocket events
- Remove completed/quarantined straps from kanban columns

**API Service**
[Source: architecture/frontend-architecture.md#service-example]

**Location:** `apps/web/src/services/api/strapService.ts`

Add new methods:
- `completeStrap(uid, qualityCheckConfirmed): Promise<Strap>` (AC: 1, 2)
- `quarantineStrap(uid, reason, issueDescription): Promise<Strap>` (AC: 7)
- `getFinishedInventory(filters): Promise<FinishedStrap[]>` (AC: 3, 5)

## File Locations

### Backend Files to Modify/Create

**Schemas:**
- `apps/api/src/schemas/strap.schema.ts` - Add completion and quarantine validation schemas

**Prisma Migration:**
- `apps/api/src/prisma/migrations/` - Create finished_straps table migration (AC: 3)
- Migration name: `add-finished-inventory-tracking`

**Services:**
- `apps/api/src/services/strap.service.ts` - Add completion and quarantine methods
- `apps/api/src/services/metrics.service.ts` (new) - Metrics calculation service (AC: 6)

**Controllers:**
- `apps/api/src/controllers/strap.controller.ts` - Add completion endpoints

**Routes:**
- `apps/api/src/routes/v1/strap.routes.ts` - Add completion routes

**WebSocket:**
- `apps/api/src/websocket/handlers.ts` - Add completion event broadcasting

### Frontend Files to Modify/Create

**Shared Types:**
- `packages/shared/src/types/strap.ts` - Add completion types and FinishedStrap interface
- `packages/shared/src/types/kanban.ts` - Add completion WebSocket event types
- `packages/shared/src/schemas/strap.schema.ts` - Add completion validation schemas

**API Service:**
- `apps/web/src/services/api/strapService.ts` - Add completion API methods

**Store:**
- `apps/web/src/stores/kanbanStore.ts` - Add completion actions and event handlers

**Components:**
- `apps/web/src/components/kanban/QualityCheckDialog.tsx` (new) (AC: 2)
- `apps/web/src/components/kanban/QuarantineDialog.tsx` (new) (AC: 7)
- `apps/web/src/components/kanban/CompletionMetricsDialog.tsx` (new) (AC: 6)
- `apps/web/src/components/kanban/StepActionMenu.tsx` - Add completion actions
- `apps/web/src/components/kanban/KanbanCard.tsx` - Add final step indicator (AC: 1)

**Pages:**
- `apps/web/src/pages/Inventory/FinishedInventory.tsx` (new) - Finished inventory view (AC: 3, 5)

**Hooks:**
- `apps/web/src/hooks/useWebSocket.ts` - Add completion event handlers (if not already present)

## Testing Requirements

[Source: architecture/testing-strategy.md]

### Test Organization

**Backend Tests:**
```
apps/api/tests/
├── unit/
│   └── services/
│       ├── strap.service.test.ts (extend)
│       └── metrics.service.test.ts (new)
└── integration/
    └── api/
        └── strap.test.ts (extend)
```

**Frontend Tests:**
```
apps/web/tests/
├── unit/
│   ├── components/
│   │   └── kanban/
│   │       ├── QualityCheckDialog.test.tsx (new)
│   │       ├── QuarantineDialog.test.tsx (new)
│   │       └── CompletionMetricsDialog.test.tsx (new)
│   ├── pages/
│   │   └── Inventory/
│   │       └── FinishedInventory.test.tsx (new)
│   └── stores/
│       └── kanbanStore.test.ts (extend)
```

### Testing Standards

- Backend: Use Jest with Prisma test database
- Frontend: Use Vitest with React Testing Library
- Coverage: Maintain 30% unit test coverage per testing pyramid
- Mocking: Mock external dependencies (API calls, WebSocket, database)
- Integration: Use Docker containers for API integration tests
- Accessibility: Test Material-UI components with proper ARIA labels using jest-axe

### Test Data Fixtures

Create the following test fixtures for comprehensive testing:
- **Straps on final workflow step:** Ready for completion
- **Straps mid-workflow:** Should fail completion
- **Completed straps:** For finished inventory queries
- **Quarantined straps:** For filtering tests
- **Straps with various durations:** For metrics calculation tests
- **Quality check configurations:** Different workflow quality requirements

## Technical Constraints

### Authentication & Authorization
[Source: architecture/backend-architecture.md#authentication-and-authorization]

- All endpoints require JWT authentication via `authenticate` middleware
- Quality check verification requires user context from `req.user` (AC: 2)
- Completion operations recorded with user ID for audit trail

### Database Transactions
[Source: architecture/backend-architecture.md#data-access-layer]

- Strap completion must use Prisma transactions for atomicity (AC: 1, 3, 4)
- Transaction includes:
  1. Update strap.status to 'Complete' and set completedAt
  2. Create finished_straps record
  3. Update PCB status to 'InUse' (if assigned)
  4. Calculate and store completion metrics
- Rollback entire transaction on any failure
- Use `SELECT FOR UPDATE` if concurrent completion attempts possible (edge case)

### WebSocket Broadcasting
[Source: architecture/tech-stack.md#additional-key-libraries]

- Use Socket.io 4.6+ for real-time communication
- Broadcast to workflow-specific rooms: `workflow-${workflowId}`
- Event payloads must include:
  - Event type ('strap.completed' or 'strap.quarantined')
  - Full completion metrics (avoid additional API calls) (AC: 6)
  - User who performed action
  - Timestamp
- Broadcast immediately after successful database commit

### Quality Check Requirements
(AC: 2)

- Quality check confirmation MUST be explicit boolean (not implicit)
- Backend validates `qualityCheckConfirmed === true` before allowing completion
- Quality checklist items defined in workflow configuration
- Frontend enforces all checklist items confirmed before enabling completion button

### Metrics Calculation Performance
(AC: 6)

- Metrics calculation should complete in <200ms for typical straps (10-20 steps)
- Use efficient queries for resource consumption (single query with JOIN)
- Cache workflow step names to avoid repeated lookups
- Metrics stored in JSON field for fast retrieval without recalculation

### Finished Inventory Table Design
(AC: 3)

- Separate `finished_straps` table for efficient order allocation queries
- Denormalize key data (component snapshot, metrics) to avoid JOINs
- Index on `is_available_for_orders` for fast filtering (AC: 5)
- Index on `completed_at` for date range queries
- FK to straps.uid with ON DELETE RESTRICT (preserve history)

### Error Messages and HTTP Status Codes

Standard error messages and status codes for common failure scenarios:

| Scenario | HTTP Status | Error Code | Message Template |
|----------|-------------|------------|------------------|
| Not on Final Step | 400 Bad Request | `NOT_ON_FINAL_STEP` | "Cannot complete strap: Not on final workflow step. Current step: {currentStepIndex}, Final step: {finalStepIndex}" |
| Quality Check Not Confirmed | 400 Bad Request | `QUALITY_CHECK_REQUIRED` | "Cannot complete strap: Quality check confirmation required" |
| Strap Already Complete | 409 Conflict | `STRAP_ALREADY_COMPLETE` | "Strap {uid} is already completed" |
| Strap Not Found | 404 Not Found | `STRAP_NOT_FOUND` | "Strap with UID {uid} not found" |
| Metrics Calculation Failed | 500 Internal Server Error | `METRICS_CALCULATION_ERROR` | "Failed to calculate completion metrics: {error}" |
| Database Transaction Failed | 500 Internal Server Error | `COMPLETION_TRANSACTION_FAILED` | "Failed to complete strap due to database error: {error}" |

**Error Response Format:**
```typescript
{
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
    timestamp: string;
    requestId: string;
  }
}
```

**Logging Requirements:**
- All 4xx errors: Log as `logger.warn()` with user context and strap UID
- All 5xx errors: Log as `logger.error()` with full stack trace
- Completion success: Log as `logger.info()` with metrics summary
- Quarantine events: Log as `logger.warn()` with reason and user

### Validation Schema Strategy
[Source: architecture/coding-standards.md#critical-fullstack-rules]

**Two-Location Schema Pattern:**

1. **Backend Validation Schemas** (`apps/api/src/schemas/strap.schema.ts`)
   - Purpose: Server-side validation via validation middleware
   - Used by: Express route handlers through `validate()` middleware
   - Example: `completeStrapSchema` used in `validate(completeStrapSchema)` middleware

2. **Shared Validation Schemas** (`packages/shared/src/schemas/strap.schema.ts`)
   - Purpose: Frontend form validation and type safety
   - Used by: React components for real-time validation feedback
   - Pattern: Mirror backend schemas but may have different error messages for UX

**Synchronization:**
- Keep schema structures identical between backend and shared
- Backend schemas are source of truth for validation rules
- Shared schemas can have more user-friendly error messages

---
