# Dev Notes

## Previous Story Insights
No previous stories found - this is the first story being drafted for this project.

## Data Models and Database Schema

**Strap Entity** [Source: architecture/data-models.md#strap]
- uid: string (PRIMARY KEY) - Format: "STR-{YYYY}-{###}"
- workflowId: string (UUID, FOREIGN KEY to workflows.id)
- workflowVersion: number
- workflowSnapshot: JSONB - Immutable copy of workflow at creation time
- currentStepIndex: number (default: 0)
- status: strap_status enum ('Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped')
- priority: strap_priority enum ('Normal', 'High', 'Urgent')
- components: JSONB array of StrapComponent objects
- pcbId: UUID | null (FOREIGN KEY to pcbs.id)
- orderId: UUID | null (FOREIGN KEY to orders.id)
- productionNotes: TEXT | null
- stepHistory: JSONB array of StepHistoryEntry objects
- startedAt: TIMESTAMPTZ (default: CURRENT_TIMESTAMP)
- completedAt: TIMESTAMPTZ | null
- scrappedAt: TIMESTAMPTZ | null
- scrapReason: TEXT | null
- createdBy: UUID (FOREIGN KEY to users.id)
- assignedTo: UUID | null (FOREIGN KEY to users.id)
- updatedAt: TIMESTAMPTZ (auto-updated via trigger)

**StrapComponent Interface** [Source: architecture/data-models.md#strap]
```typescript
interface StrapComponent {
  componentId: string;
  quantity: number;
  consumedAt: Date | null;
}
```

**Workflow Entity** [Source: architecture/data-models.md#workflow]
- id: UUID
- name: string
- version: number
- productLine: string ('Respiration' | 'Blast' | 'Internal')
- steps: JSONB array of WorkflowStep objects
- isActive: boolean - Must be true for new strap creation
- isDefault: boolean

**WorkflowStep Interface** [Source: architecture/data-models.md#workflow]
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

**Database Indexes** [Source: architecture/database-schema.md]
- idx_straps_status ON straps(status)
- idx_straps_workflow ON straps(workflow_id)
- idx_straps_priority ON straps(priority, started_at) WHERE status IN ('Queued', 'InProgress')

## API Specifications

**POST /straps** [Source: architecture/api-specification.md#paths]
- Endpoint: /api/v1/straps
- Method: POST
- Auth: Required (Bearer JWT token)
- Request Body:
```typescript
{
  workflowId: string;        // Required
  priority?: 'Normal' | 'High' | 'Urgent';  // Default: 'Normal'
  orderId?: string;          // Optional
  notes?: string;            // Optional
}
```
- Response: 201 Created with Strap object
- Errors:
  - 400: Invalid workflow, insufficient inventory
  - 401: Unauthorized
  - 404: Workflow not found

**POST /straps/batch** (New endpoint to be created)
- Endpoint: /api/v1/straps/batch
- Method: POST
- Request Body:
```typescript
{
  workflowId: string;
  quantity: number;          // 1-100
  priority?: 'Normal' | 'High' | 'Urgent';
  orderId?: string;
  notes?: string;
}
```
- Response: 201 Created with BatchResult
```typescript
interface BatchResult {
  successful: string[];      // Array of created UIDs
  failed: { reason: string }[];
  totalCreated: number;
}
```

## Backend Architecture

**Controller Pattern** [Source: architecture/backend-architecture.md#controller-template]
- Location: apps/api/src/controllers/strap.controller.ts
- Must inject: StrapService, WorkflowService, InventoryService, WebSocketManager
- Error handling: All errors passed to next(error) for centralized error handler
- WebSocket broadcasting: Use wsManager.broadcastToRoom() for real-time updates

**Service Layer** [Source: architecture/backend-architecture.md#service-architecture]
- Location: apps/api/src/services/strap.service.ts
- Business logic container
- Uses repositories for data access
- Transaction management for atomic operations
- Validation and business rule enforcement

**InventoryService Interface** [Source: inferred from coding standards]
```typescript
checkAvailability(components: {componentId: string, quantity: number}[]): Promise<{
  available: boolean;
  missing?: {componentId: string, shortfall: number}[];
}>
```

**Repository Pattern** [Source: architecture/backend-architecture.md#data-access-layer]
- Location: apps/api/src/repositories/strap.repository.ts
- Extends BaseRepository<Strap>
- All database operations use Prisma client
- Support for transaction client parameter: (tx?: Prisma.TransactionClient)
- Row-level locking for updates: findByIdForUpdate(id, tx)

**Transaction Usage** [Source: architecture/backend-architecture.md#controller-template]
```typescript
const result = await prisma.$transaction(async (trx) => {
  // All operations use trx instead of prisma
  const strap = await strapRepository.create(data, trx);
  await inventoryService.reserveComponents(components, trx);
  return strap;
});
```

**Authentication Middleware** [Source: architecture/backend-architecture.md#middlewareguards]
- All strap endpoints require authenticate middleware
- User context available in req.user with id, email, role
- JWT token extracted from Authorization: Bearer header

## Frontend Architecture

**Component Structure** [Source: architecture/frontend-architecture.md#component-organization]
- Strap creation form location: apps/web/src/components/production/StrapCreateForm.tsx
- Use Material-UI components for consistent styling
- Component naming: PascalCase
- Import path alias: @/ maps to src/

**State Management** [Source: architecture/frontend-architecture.md#state-management-architecture]
- Zustand store: apps/web/src/stores/kanbanStore.ts
- Store structure uses Map for O(1) lookups
- Optimistic updates for better UX
- Server reconciliation on errors
- WebSocket subscriptions for real-time sync

**Form Management** [Source: architecture/tech-stack.md#additional-key-libraries]
- Library: React Hook Form 7.48+
- Validation: Zod schemas shared with backend
- Minimal re-renders for performance
- Built-in error handling

**API Client** [Source: architecture/frontend-architecture.md#api-client-setup]
- Location: apps/web/src/services/api/client.ts
- Base URL: process.env.VITE_API_URL or 'http://localhost:3000/api/v1'
- Automatic JWT token injection via request interceptor
- Response interceptor handles 401 with token refresh
- Error notifications via interceptor

**WebSocket Integration** [Source: architecture/frontend-architecture.md#component-template]
- Library: Socket.io-client 4.6+
- Room subscription pattern for workflow-specific updates
- Event types: 'strap.created', 'strap.updated', 'kanban.update'
- Connection managed by useWebSocket hook

## Project Structure Alignment

**Backend File Locations** [Source: architecture/unified-project-structure.md]
- Controllers: apps/api/src/controllers/strap.controller.ts
- Services: apps/api/src/services/strap.service.ts
- Repositories: apps/api/src/repositories/strap.repository.ts
- Routes: apps/api/src/routes/v1/strap.routes.ts (NEW - registers endpoints with auth middleware)
- Routes Registration: apps/api/src/routes/v1/index.ts (import and mount strap router)

**Frontend File Locations** [Source: architecture/unified-project-structure.md]
- Components: apps/web/src/components/production/StrapCreateForm.tsx
- Components: apps/web/src/components/production/BatchStrapCreateDialog.tsx
- Services: apps/web/src/services/api/strapService.ts
- Stores: apps/web/src/stores/kanbanStore.ts
- Hooks: apps/web/src/hooks/useWebSocket.ts

**Shared Package** [Source: architecture/unified-project-structure.md]
- Types: packages/shared/src/types/strap.ts (StrapCreate, StrapCreateBatch, StrapComponent interfaces)
- Validation: packages/shared/src/schemas/strap.schema.ts (StrapCreateSchema, StrapCreateBatchSchema - shared by frontend and backend)
- Constants: packages/shared/src/constants/ (if needed)

## Coding Standards

**Critical Rules** [Source: architecture/coding-standards.md#critical-fullstack-rules]
- Type Sharing: All types defined in packages/shared/src/types and imported
- Validation Sharing: All Zod schemas defined in packages/shared/src/schemas and used by both frontend and backend
- No Direct HTTP Calls: Always use service layer (strapService)
- Environment Variables: Access through config objects, never process.env directly
- Error Handling: All API routes use standard error handler (pass to next())
- State Updates: Never mutate state - use Zustand set() with immer middleware
- Database Transactions: Complex operations MUST use transactions
- Component Imports: Use path aliases (@/) not relative imports
- WebSocket Events: All events typed in shared package
- Validation: Zod schemas for ALL user input (import from packages/shared)
- Async Operations: Always handle loading and error states with explicit state variables

**Naming Conventions** [Source: architecture/coding-standards.md#naming-conventions]
- Frontend Components: PascalCase (StrapCreateForm.tsx)
- Hooks: camelCase with 'use' prefix (useWebSocket.ts)
- API Routes: kebab-case (/api/straps/batch)
- Database Tables: snake_case (straps, workflow_steps)

## Testing Standards

**Test Organization** [Source: architecture/testing-strategy.md#test-organization]

**Backend Unit Tests:**
- Location: apps/api/tests/unit/services/strap.service.test.ts
- Framework: Jest 29.7+
- Mock all dependencies (repositories, services)
- Test file naming: {filename}.test.ts

**Frontend Unit Tests:**
- Location: apps/web/tests/unit/components/StrapCreateForm.test.tsx
- Framework: Vitest 1.2+ with React Testing Library
- Test component behavior, not implementation
- Test file naming: {filename}.test.tsx

**Backend Integration Tests:**
- Location: apps/api/tests/integration/api/strap-creation.test.ts
- Use test database with fixtures
- Test actual API endpoints with real database
- Clean database between tests

**Testing Pyramid** [Source: architecture/testing-strategy.md#testing-pyramid]
- Backend Unit: 30%
- Frontend Unit: 30%
- Integration Tests: 30%
- E2E Tests: 10%

## Technical Constraints

**Validation Requirements** [Source: architecture/coding-standards.md]
- All user input validated with Zod schemas from packages/shared/src/schemas/strap.schema.ts
- StrapCreateSchema used for single strap creation (both frontend form and backend controller)
- StrapCreateBatchSchema used for batch creation (both frontend dialog and backend controller)
- Validation errors return standardized format

**Inventory Validation** [Source: architecture/backend-architecture.md#controller-template]
- Check inventory availability BEFORE creating strap
- Use InventoryService.checkAvailability(components)
- Return clear error message with missing component names if insufficient
- Do NOT reserve/consume inventory during creation - only pre-allocate in strap.components

**Batch Creation Rollback Strategy** [Source: inferred from task requirements]
- STEP 1: Validate total inventory availability FIRST (before any transaction)
- If inventory insufficient, return 400 error immediately (no transaction needed)
- STEP 2: Begin database transaction
- STEP 3: Create all straps within single transaction
- If ANY strap creation fails during transaction, entire batch automatically rolls back
- Return 500 error if transaction fails
- STEP 4: After successful transaction commit, broadcast WebSocket events

**Workflow Validation**
- Workflow must exist (404 if not found)
- Workflow must be active (isActive = true) (400 if inactive)
- Store workflow snapshot for immutability - changes to workflow definition don't affect existing straps

**UID Generation**
- Format: "STR-{YYYY}-{###}" (e.g., "STR-2025-001")
- Use current year from startedAt timestamp
- Query max UID for current year and increment counter
- Handle race conditions with database unique constraint
- Retry on conflict with new UID

**Performance Considerations**
- Use database indexes for efficient queries (idx_straps_workflow, idx_straps_priority)
- Map-based state storage for O(1) lookups in frontend
- Optimistic UI updates for immediate feedback
- WebSocket broadcasting for real-time updates without polling

## WebSocket Real-Time Updates

**WebSocketManager Interface** [Source: architecture/backend-architecture.md#controller-template]
```typescript
// Methods available
broadcastToRoom(room: string, event: {type: string, data: any}): void

// Room naming convention
Room format: 'workflow-{workflowId}' for workflow-specific updates

// Event types (defined in packages/shared/src/types/websocket.ts)
Event structure: {type: 'strap.created' | 'strap.updated' | 'kanban.update', data: Strap | any}
```

**Event Broadcasting** [Source: architecture/backend-architecture.md#controller-template]
```typescript
// After strap creation
wsManager.broadcastToRoom(`workflow-${workflowId}`, {
  type: 'strap.created',
  data: strap
});
```

**Frontend Subscription** [Source: architecture/frontend-architecture.md#state-management-architecture]
- Subscribe to workflow room on kanban board mount
- Handle 'strap.created' events in kanbanStore
- Update kanbanStore.columns Map and kanbanStore.straps Map
- Auto-sort new straps by priority and startedAt

**Optimistic Update Reconciliation** [Source: task requirements]
- On API error after optimistic update, remove strap from kanbanStore.straps Map and column
- Display error notification with retry option
- On retry success, re-add strap with server-returned UID

**Notification Service** [Source: inferred from frontend standards]
- Location: apps/web/src/services/notificationService.ts (or use Material-UI Snackbar directly)
- Methods: showError(message), showSuccess(message)
- Uses Material-UI Snackbar component
- Import and use in error handlers and success scenarios

## Security Considerations

**Audit Trail Implementation** [Source: data-models.md]
- Audit trail refers to built-in strap table fields: createdBy, startedAt, updatedAt
- createdBy field populated from req.user.id (authenticated user)
- startedAt field automatically set to CURRENT_TIMESTAMP on creation
- updatedAt field auto-updated via database trigger
- NO separate audit_logs table entry needed for strap creation

**Authentication** [Source: architecture/backend-architecture.md#authentication-and-authorization]
- All endpoints require JWT authentication via authenticate middleware
- User ID from req.user.id used for createdBy field
- No authorization roles required for strap creation (all authenticated users can create)

**Input Sanitization**
- Zod validation sanitizes and validates all input
- No SQL injection risk with Prisma ORM
- JSONB fields (workflowSnapshot, components) validated against schemas

## Error Handling

**Backend Error Format** [Source: architecture/api-specification.md#components]
```typescript
{
  error: {
    code: string;
    message: string;
    details?: object;
    timestamp: string;
    requestId: string;
  }
}
```

**Common Error Scenarios:**
- Workflow not found: 404 with message "Workflow {id} not found"
- Workflow inactive: 400 with message "Workflow is not active"
- Insufficient inventory: 400 with message "Insufficient inventory: {component names}"
- Duplicate UID: 409 with message "Strap UID already exists" (retry with new UID)
- Database errors: 500 with generic message (log detailed error server-side)
