# Dev Notes

## Previous Story Insights

**From Story 4.2 (Strap Creation and Initialization):**
- Strap creation uses unique UID generation with retry logic for race condition handling (STR-{YYYY}-{###} format)
- Component pre-allocation implemented at workflow step 0 (excluding PCBs)
- Inventory validation uses `SELECT FOR UPDATE` locking inside transaction boundaries to prevent overselling
- Shared Zod validation schemas provide type safety across frontend and backend (`packages/shared/src/schemas/strap.schema.ts`)
- Material-UI Select component label associations require `id` and `labelId` props for proper accessibility
- WebSocket broadcasting already implemented for strap creation events
- Kanban store uses Zustand with optimistic updates and real-time event reconciliation

**Key Learnings:**
- Always move inventory checks inside transaction boundaries with proper locking
- Use retry logic with exponential backoff for operations with potential race conditions
- Material-UI components need proper accessibility attributes for testing
- WebSocket events must include relevant user and timestamp information

## Data Models

### Strap Model
[Source: architecture/data-models.md#strap, Prisma schema line 268-281]

**Database Storage:**
- `stepHistory` is stored as JSON field in Prisma (schema.prisma:281)
- No Prisma migration required - JSON field accommodates any structure
- TypeScript interfaces define the structure for type safety

```typescript
interface Strap {
  uid: string;
  workflowId: string;
  workflowVersion: number;
  currentStepIndex: number;
  status: 'Queued' | 'InProgress' | 'Blocked' | 'Testing' | 'Complete' | 'Scrapped';
  priority: 'Normal' | 'High' | 'Urgent';
  components: StrapComponent[];
  pcbId: string | null;
  startedAt: Date;
  completedAt: Date | null;
  scrappedAt: Date | null;
  scrapReason: string | null;
  orderId: string | null;
  createdBy: string;
  assignedTo: string | null;
  productionNotes: string | null;
  stepHistory: StepHistoryEntry[];
}

// Base interface from architecture/data-models.md
interface StepHistoryEntry {
  stepIndex: number;
  startedAt: Date;
  completedAt: Date | null;
  completedBy: string | null;
  notes: string | null;
  // Extended fields for this story (stored in same JSON structure):
  duration?: number; // milliseconds (AC: 2)
  skipped?: boolean; // (AC: 5)
  blockReason?: string; // (AC: 4)
}
```

**Implementation Notes:**
- Update `StepHistoryEntry` type definition in `packages/shared/src/types/strap.ts`
- When reading/writing stepHistory, parse/stringify JSON with extended fields
- Existing stepHistory entries without new fields remain valid (optional fields)

### Workflow Step Model
[Source: architecture/data-models.md#workflow]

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
  estimatedDuration: number; // seconds
  instructions?: string;
  validationRules?: Record<string, any>;
}
```

### Inventory Adjustment Model
[Source: architecture/data-models.md#inventoryadjustment]

```typescript
interface InventoryAdjustment {
  id: string;
  componentId: string;
  adjustmentType: 'Increment' | 'Decrement' | 'Recount' | 'Consumption';
  previousQuantity: number;
  newQuantity: number;
  quantity: number;
  reason: string;
  relatedStrapId?: string; // Link to strap for automatic consumption (AC: 1)
  performedAt: Date;
  performedBy: string;
}
```

## API Specifications

### Existing Strap Endpoints
[Source: architecture/api-specification.md#strap-production]

- `GET /straps` - List straps (kanban board data)
- `POST /straps` - Create new strap (implemented in Story 4.2)
- `POST /straps/:uid/advance` - Advance strap to next workflow step (existing, may need enhancement)

### New Endpoints for Story 4.4

- `POST /straps/:uid/complete-step` - Complete current step with automatic resource consumption (AC: 1, 2, 3)
- `POST /straps/:uid/block` - Block strap with reason (AC: 4)
- `POST /straps/:uid/unblock` - Unblock strap (AC: 4)
- `POST /straps/:uid/skip-step` - Skip step (Engineer/Admin only) (AC: 5)
- `POST /straps/:uid/undo-step` - Undo last step within time window (AC: 6)

### WebSocket Events
[Source: architecture/api-specification.md#real-time-websocket-events, packages/shared/src/types/kanban.ts]

**Pattern Reference:** Follow existing event structure from Story 4.1 (StrapMovedEvent, StrapUpdatedEvent, etc.)

**New Event Type Definitions for Story 4.4:** (Add to packages/shared/src/types/kanban.ts)

```typescript
// Step completion notification (AC: 7)
interface StrapStepCompletedEvent {
  type: 'strap.step.completed';
  strapUid: string;
  stepIndex: number;
  duration: number; // milliseconds
  notes?: string;
  completedBy: string;
  timestamp: Date;
}

// Strap blocked notification (AC: 7)
interface StrapBlockedEvent {
  type: 'strap.blocked';
  strapUid: string;
  reason: string;
  blockedBy: string;
  timestamp: Date;
}

// Strap unblocked notification (AC: 7)
interface StrapUnblockedEvent {
  type: 'strap.unblocked';
  strapUid: string;
  notes: string;
  unblockedBy: string;
  timestamp: Date;
}

// Step skipped notification (AC: 7)
interface StrapStepSkippedEvent {
  type: 'strap.step.skipped';
  strapUid: string;
  stepIndex: number;
  reason: string;
  skippedBy: string;
  timestamp: Date;
}

// Step undone notification (AC: 7)
interface StrapStepUndoneEvent {
  type: 'strap.step.undone';
  strapUid: string;
  fromStepIndex: number;
  toStepIndex: number;
  reason: string;
  undoneBy: string;
  timestamp: Date;
}
```

**Broadcasting Pattern:**
- Broadcast to workflow room: `workflow:${workflowId}` (use `getWorkflowRoom()` helper)
- Include full event payload (no need to optimize for deltas - events are small)
- Add debug logging for each broadcast (follow pattern in handlers.ts:115-122)
- Import broadcast functions in controllers and call after successful service operations

## Component Specifications

### Backend Components

**Service Layer**
[Source: architecture/backend-architecture.md#service-architecture]

- Location: `apps/api/src/services/strap.service.ts`
- Pattern: Use Prisma transactions for atomic operations
- Error Handling: Use `AppError` class with appropriate status codes
- Dependencies: `InventoryService`, `WorkflowService`, `PrismaClient`, `WebSocketManager`

**Controller Layer**
[Source: architecture/backend-architecture.md#controllerroute-organization]

- Location: `apps/api/src/controllers/strap.controller.ts`
- Pattern: Extract user from `req.user` (set by auth middleware)
- Validation: Use Zod schemas via `validation.middleware.ts`
- WebSocket: Broadcast events via `WebSocketManager` to workflow room

**Repository Layer**
[Source: architecture/backend-architecture.md#data-access-layer]

- Location: `apps/api/src/repositories/strap.repository.ts`
- Pattern: Extend `BaseRepository<Strap>`
- Transactions: Accept optional `Prisma.TransactionClient` parameter
- Locking: Use Prisma's native row-level locking for concurrent updates
  - Pattern: `prisma.strap.update({ where: { uid }, data: { ... } })` with optimistic locking
  - Handle `PrismaClientKnownRequestError` with code 'P2034' for concurrent update detection
  - Note: Verify if `findByIdForUpdate()` method exists in BaseRepository, or use Prisma transactions directly

### Frontend Components

**Kanban Components**
[Source: architecture/frontend-architecture.md#component-organization]

- Location: `apps/web/src/components/kanban/`
- Components: `StepActionMenu.tsx`, `StepNotesDialog.tsx`, `BlockStrapDialog.tsx`, `SkipStepDialog.tsx`, `UndoStepDialog.tsx`
- Pattern: Use Material-UI components (Dialog, TextField, IconButton, Menu)
- State: Use Zustand store via `useKanbanStore` hook
- Styling: Use Tailwind CSS utility classes

**State Management**
[Source: architecture/frontend-architecture.md#state-management-architecture]

- Location: `apps/web/src/stores/kanbanStore.ts`
- Pattern: Zustand with `immer` middleware for immutable updates
- Optimistic Updates: Update UI immediately, reconcile on API response
- WebSocket: Subscribe to events and apply real-time updates

**API Service**
[Source: architecture/frontend-architecture.md#service-example]

- Location: `apps/web/src/services/api/strapService.ts`
- Pattern: Use `apiClient` (axios instance) for all API calls
- Authentication: Token automatically added via interceptor
- Error Handling: Errors automatically show notifications via interceptor

## File Locations

### Backend Files to Modify/Create

**Schemas:**
- `apps/api/src/schemas/strap.schema.ts` - Add new validation schemas for step execution

**Services:**
- `apps/api/src/services/strap.service.ts` - Add step execution methods
- `apps/api/src/services/inventory.service.ts` - Add `consumeStepResources()` method

**Controllers:**
- `apps/api/src/controllers/strap.controller.ts` - Add step execution endpoints

**Routes:**
- `apps/api/src/routes/v1/strap.routes.ts` - Add new routes

**WebSocket:**
- `apps/api/src/websocket/index.ts` - Add step execution event types

### Frontend Files to Modify/Create

**Shared Types:**
- `packages/shared/src/types/strap.ts` - Add step execution request types
- `packages/shared/src/schemas/strap.schema.ts` - Add Zod schemas

**API Service:**
- `apps/web/src/services/api/strapService.ts` - Add step execution API methods

**Store:**
- `apps/web/src/stores/kanbanStore.ts` - Add step execution actions and WebSocket handlers

**Components:**
- `apps/web/src/components/kanban/StepActionMenu.tsx` (new)
- `apps/web/src/components/kanban/StepNotesDialog.tsx` (new)
- `apps/web/src/components/kanban/BlockStrapDialog.tsx` (new)
- `apps/web/src/components/kanban/SkipStepDialog.tsx` (new)
- `apps/web/src/components/kanban/UndoStepDialog.tsx` (new)
- `apps/web/src/components/kanban/KanbanCard.tsx` - Add step duration display and action menu

**Hooks:**
- `apps/web/src/hooks/useWebSocket.ts` - Add step execution event handlers (if not already present)

## Testing Requirements

[Source: architecture/testing-strategy.md]

### Test Organization

**Backend Tests:**
```
apps/api/tests/
├── unit/
│   └── services/
│       └── strap.service.test.ts
└── integration/
    └── api/
        ├── strap.test.ts
        └── inventory.test.ts
```

**Frontend Tests:**
```
apps/web/tests/
├── unit/
│   ├── components/
│   │   └── kanban/
│   │       ├── StepActionMenu.test.tsx
│   │       ├── StepNotesDialog.test.tsx
│   │       ├── BlockStrapDialog.test.tsx
│   │       ├── SkipStepDialog.test.tsx
│   │       └── UndoStepDialog.test.tsx
│   └── stores/
│       └── kanbanStore.test.ts
```

### Testing Standards

- Backend: Use Jest with Prisma test database
- Frontend: Use Vitest with React Testing Library
- Coverage: Maintain 30% unit test coverage per testing pyramid
- Mocking: Mock external dependencies (API calls, WebSocket, timers)
- Integration: Use Docker containers for API integration tests
- Accessibility: Test Material-UI components with proper ARIA labels

### Test Data Fixtures

Create the following test fixtures for comprehensive testing:
- **Strap at various workflow steps:** Straps at step 0, mid-workflow, and final step
- **Blocked straps:** Straps in 'Blocked' status with blockReason
- **Straps near undo time window expiration:** Straps with last step completed 25-35 minutes ago to test time window boundary conditions
- **Straps with step history:** Complete stepHistory arrays with duration, notes, skipped flags
- **Workflows with different step configurations:** Workflows with ResourceConsumption steps, Manual steps, and QualityGate steps
- **Component inventory states:** Sufficient inventory, insufficient inventory, and zero inventory scenarios

## Technical Constraints

### Authentication & Authorization
[Source: architecture/backend-architecture.md#authentication-and-authorization]

- All endpoints require JWT authentication via `authenticate` middleware
- Skip step operation requires Engineer or Admin role via `authorize(['Engineer', 'Admin'])` middleware
- User context available in `req.user` (id, email, role)

### Database Transactions
[Source: architecture/backend-architecture.md#data-access-layer]

- Step completion must use Prisma transactions for atomicity
- Inventory consumption must use `SELECT FOR UPDATE` for row-level locking
- Rollback entire transaction on any failure

### WebSocket Broadcasting
[Source: architecture/tech-stack.md#additional-key-libraries]

- Use Socket.io 4.6+ for real-time communication
- Broadcast to workflow-specific rooms: `workflow-${workflowId}`
- Event payloads must include: type, data, user, timestamp

### Time Window Configuration
- Undo step time window configured via environment variable: `UNDO_TIME_WINDOW_MINUTES` (default: 30)
- Time window enforcement must be server-side, not client-side
- Configuration location: Add to `apps/api/.env` and `apps/api/.env.example`
- Example: `UNDO_TIME_WINDOW_MINUTES=30`

### Error Handling
[Source: architecture/error-handling-strategy.md]

```typescript
interface ApiError {
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
    timestamp: string;
    requestId: string;
  };
}
```

- Use standard error response format
- Throw `AppError` with appropriate HTTP status codes (400, 401, 403, 404)
- Log errors with winston logger

### Validation Schema Strategy
[Source: architecture/coding-standards.md#critical-fullstack-rules]

**Two-Location Schema Pattern:**

1. **Backend Validation Schemas** (`apps/api/src/schemas/strap.schema.ts`)
   - Purpose: Server-side validation via validation middleware
   - Used by: Express route handlers through `validate()` middleware
   - Location: Backend only - never imported by frontend
   - Example: `blockStrapSchema` used in `validate(blockStrapSchema)` middleware

2. **Shared Validation Schemas** (`packages/shared/src/schemas/strap.schema.ts`)
   - Purpose: Frontend form validation and type safety
   - Used by: React components for real-time validation feedback
   - Location: Shared package - accessible to both frontend and backend
   - Pattern: Mirror backend schemas but may have different error messages for UX

**Synchronization:**
- Keep schema structures identical between backend and shared
- Backend schemas are source of truth for validation rules
- Shared schemas can have more user-friendly error messages
- Update both locations when changing validation rules

### Performance
- Step duration calculation should be efficient (use in-memory date arithmetic)
- Inventory consumption should batch component updates when possible
- WebSocket events should not include full strap object (send deltas where possible)
- **Performance Targets:**
  - Step completion operations should complete in <500ms under normal load
  - WebSocket broadcast should reach clients within 100ms
  - Database queries should use appropriate indexes (strap UID, workflowId)

### Error Messages and HTTP Status Codes

Standard error messages and status codes for common failure scenarios:

| Scenario | HTTP Status | Error Code | Message Template |
|----------|-------------|------------|------------------|
| Insufficient Inventory | 422 Unprocessable Entity | `INSUFFICIENT_INVENTORY` | "Cannot complete step: Insufficient inventory for component {componentName}. Required: {required}, Available: {available}" |
| Authorization Denied | 403 Forbidden | `AUTHORIZATION_DENIED` | "Skip step operation requires Engineer or Admin role" |
| Outside Time Window | 422 Unprocessable Entity | `UNDO_WINDOW_EXPIRED` | "Cannot undo step: Time window expired. Undo must be performed within {timeWindow} minutes of step completion" |
| Blocked Strap | 409 Conflict | `STRAP_BLOCKED` | "Cannot complete step: Strap is currently blocked. Reason: {blockReason}" |
| Concurrent Operation | 409 Conflict | `CONCURRENT_UPDATE` | "Step operation failed due to concurrent update. Please refresh and try again" |
| Strap Not Found | 404 Not Found | `STRAP_NOT_FOUND` | "Strap with UID {uid} not found" |
| Invalid Step State | 400 Bad Request | `INVALID_STEP_STATE` | "Cannot perform operation: Invalid step state. Current step: {currentStep}" |
| Validation Error | 400 Bad Request | `VALIDATION_ERROR` | Specific validation error from Zod schema |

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
- All 4xx errors: Log as `logger.warn()` with user context
- All 5xx errors: Log as `logger.error()` with full stack trace
- Concurrent update errors: Log with both user IDs involved (if available)
- Authorization failures: Log with attempted action and user role

---
