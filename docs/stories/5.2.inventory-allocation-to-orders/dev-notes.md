# Dev Notes

### Previous Story Insights

From Story 5.1 (Order Entry and Management):
- **Order Data Model**: The Order model already exists with `allocatedStraps` field (String[] array) for tracking allocated strap UIDs. Story 5.1 creates orders but does NOT automatically allocate straps - that's THIS story's responsibility. [Source: docs/stories/5.1.order-entry-and-management/dev-notes.md:16-36]
- **Allocation Pattern from Story 4.5.3**: Story 4.5.3 implemented `allocatedQuantity` field on Component model to prevent over-commitment of components. The same allocation tracking pattern applies here - we need to track allocated vs available finished straps to prevent double-booking. [Source: docs/stories/5.1.order-entry-and-management/dev-notes.md:5-6]
- **Backend Testing Strategy**: Complete all backend automated tests (TDD) BEFORE any frontend work begins. No manual testing of backend. [Source: docs/stories/5.1.order-entry-and-management/dev-notes.md:9]
- **Frontend Testing Strategy**: Manual verification first for UX validation, then automated tests to codify behavior. [Source: docs/stories/5.1.order-entry-and-management/dev-notes.md:10]
- **Role-Based Authorization**: Use authorize middleware for restricting endpoints to specific roles. Only OrderManagement and Admin roles can allocate/de-allocate straps. [Source: docs/stories/5.1.order-entry-and-management/dev-notes.md:11]

### Data Models

**Order Model** (Updated in database for Story 5.2)
[Source: apps/api/src/prisma/schema.prisma:335-365]
```prisma
model Order {
  id                     String      @id @default(uuid())
  orderNumber            String      @unique @map("order_number")
  customer               Json
  items                  Json
  allocatedStraps        String[]    @map("allocated_straps")  # <-- This story populates this field
  status                 OrderStatus @default(Draft)
  requestedDelivery      DateTime?   @map("requested_delivery")
  shippingInfo           Json?       @map("shipping_info")
  changeHistory          Json        @default("[]") @map("change_history")
  notes                  String?

  // Story 5.2: Workflow version constraint for allocation
  workflowVersionDefault String?     @map("workflow_version_default")  # <-- NEW field added

  // Audit fields
  createdAt         DateTime    @default(now()) @map("created_at")
  updatedAt         DateTime    @updatedAt @map("updated_at")
  createdBy         String?     @map("created_by")
  updatedBy         String?     @map("updated_by")

  // Relations
  creator           User?       @relation("OrderCreator", fields: [createdBy], references: [id])
  updater           User?       @relation("OrderUpdater", fields: [updatedBy], references: [id])
  straps            Strap[]
}
```

**Strap Model** (Existing - finished straps available for allocation)
[Source: docs/architecture/data-models.md:199-245, apps/api/src/prisma/schema.prisma:281-332]
```typescript
interface Strap {
  uid: string;  // Primary key
  workflowId: string;
  workflowVersion: number;
  workflowSnapshot: {  // <-- Contains productLine for matching
    productLine: 'Respiration' | 'Blast' | 'Internal';
    // ... other workflow data
  };
  currentStepIndex: number;
  status: 'Queued' | 'InProgress' | 'Blocked' | 'Testing' | 'Complete' | 'Scrapped';
  priority: 'Normal' | 'High' | 'Urgent';
  size: string | null;  // "S", "M", "L", "XL" - for matching against order requirements
  components: StrapComponent[];
  pcbId: string | null;
  startedAt: Date;
  completedAt: Date | null;
  scrappedAt: Date | null;
  scrapReason: string | null;
  orderId: string | null;  // <-- This story sets this field when allocating
  createdBy: string;
  assignedTo: string | null;
  productionNotes: string | null;
  stepHistory: StepHistoryEntry[];
}
```

**Important**: The strap's product type (e.g., "Respiration") is accessed via `workflowSnapshot.productLine`, NOT a direct `type` field.

**OrderItem Structure** (Updated with workflow version constraints)
[Source: docs/architecture/data-models.md:246-251]
```typescript
interface OrderItem {
  productType: string;  // e.g., "Respiration", "Blast", "Internal"
  strapSize: string;    // e.g., "Small", "Medium", "Large", "XL"
  specifications: Record<string, any>;  // Additional component specifications
  quantity: number;  // Total quantity ordered
  allocatedQuantity: number;  // How many have been allocated so far
  workflowVersionMode: 'inherit' | 'specific' | 'any';  // How to resolve workflow version constraint
  workflowVersionRequired: string | null;  // Only used when mode = 'specific'
}
```

**Order Model Updates** (New fields for workflow version constraint)
```typescript
interface Order {
  // ... existing fields ...
  workflowVersionDefault: string | null;  // Optional order-wide workflow version constraint
}
```

**AllocationHistory Structure** (New - to be added to Order model or separate tracking)
```typescript
interface AllocationHistoryEntry {
  timestamp: Date;
  action: 'allocate' | 'deallocate';
  strapUid: string;
  quantity: number;
  performedBy: string;
  reason?: string;
}
```

### Database Schema Considerations

**Schema Changes Required** (Story 5.2):
- **Order.workflowVersionDefault** (String?) - NEW field added to Prisma schema
  - Optional order-wide workflow version constraint for allocation
  - Line items can inherit, override, or ignore this default

**Existing Fields Used**:
- Order.allocatedStraps (String[]) - stores allocated strap UIDs
- Strap.orderId (String?) - references the order this strap is allocated to
- Order.items (JSON) - contains OrderItem[] with `allocatedQuantity` tracking

**Audit Trail**: Use existing AuditLog table for allocation/de-allocation actions
[Source: docs/architecture/database-schema.md:210-224]

### Migration Strategy for Existing Data

**Prisma Migration Required**:
Run `npx prisma migrate dev --name add_workflow_version_default` to add the new field.

**OrderItem JSON Migration**:
Existing orders have `items` JSON that may not include the new fields. The service layer must handle backward compatibility:

```typescript
// Default values for existing OrderItem records missing new fields
function normalizeOrderItem(item: Partial<OrderItem>): OrderItem {
  return {
    productType: item.productType!,
    strapSize: item.strapSize!,
    specifications: item.specifications ?? {},
    quantity: item.quantity!,
    allocatedQuantity: item.allocatedQuantity ?? 0,  // Default: none allocated
    workflowVersionMode: item.workflowVersionMode ?? 'inherit',  // Default: inherit from order
    workflowVersionRequired: item.workflowVersionRequired ?? null,  // Default: no specific requirement
  };
}

// Apply normalization when reading orders
function normalizeOrder(order: Order): Order {
  return {
    ...order,
    workflowVersionDefault: order.workflowVersionDefault ?? null,
    items: (order.items as Partial<OrderItem>[]).map(normalizeOrderItem),
  };
}
```

**Migration Notes**:
1. **No data migration required** - new fields have sensible defaults (null/inherit)
2. **Backward compatible** - existing orders without workflow version constraints work as before
3. **Service layer handles normalization** - missing fields filled with defaults at read time

**Database Queries Needed**:
1. Find available straps: `SELECT * FROM straps WHERE status='Complete' AND order_id IS NULL`
2. Filter by productLine: Use JSON path query on `workflow_snapshot->>'productLine'`
3. Allocation locking: Use database transactions with row-level locks (`FOR UPDATE`)

### API Specifications

**Endpoints to Create** (RESTful API):
[Source: docs/architecture/backend-architecture.md + docs/architecture/api-specification.md:246-257]

1. **POST /api/v1/orders/:id/allocate** - Allocate straps to order
   - Request body: `{ strapUids: string[], allocationMode: 'manual' | 'auto', priority?: string }`
   - Response: Updated order object with allocated straps list
   - Authorization: OrderManagement, Admin
   - Side effects:
     - Update Order.allocatedStraps array
     - Set Strap.orderId for each allocated strap
     - Update OrderItem.allocatedQuantity
     - Create audit log entry
   - Validation:
     - Check straps are status='Complete' and orderId=null
     - Check strap specifications match order requirements
     - Prevent double-booking (allocation lock)

2. **POST /api/v1/orders/:id/deallocate** - Remove strap allocation
   - Request body: `{ strapUids: string[], reason: string }`
   - Response: Updated order object
   - Authorization: OrderManagement, Admin
   - Side effects:
     - Remove UIDs from Order.allocatedStraps
     - Set Strap.orderId to null
     - Decrement OrderItem.allocatedQuantity
     - Create audit log entry

3. **GET /api/v1/orders/:id/available-straps** - Get straps matching order requirements
   - Query params: `orderItemIndex`, `autoAllocate` (boolean), `sortBy` (FIFO, priority)
   - Response: List of available straps with match scores
   - Authorization: OrderManagement, Admin
   - Logic:
     - Filter straps by status='Complete' and orderId=null
     - Match specifications (productLine, size, components)
     - Sort by FIFO (completedAt ASC) or priority
     - Return match percentage for partial matches

4. **GET /api/v1/orders/:id/allocation-history** - Get allocation audit trail
   - Response: List of allocation/de-allocation events with timestamps and users
   - Authorization: OrderManagement, Admin
   - Source: Query AuditLog table filtered by entityType='Order' and entityId=orderId

### File Locations and Project Structure

[Source: docs/architecture/unified-project-structure.md]

**Backend Files**:
- Controllers: `apps/api/src/controllers/order-allocation.controller.ts` (NEW)
- Services: `apps/api/src/services/order-allocation.service.ts` (NEW)
- Routes: Add to existing `apps/api/src/routes/v1/order.routes.ts` (MODIFY)
- Schemas: `apps/api/src/schemas/order-allocation.schema.ts` (NEW)
- Tests: `apps/api/tests/unit/services/order-allocation.service.test.ts` (NEW)
- Tests: `apps/api/tests/integration/api/order-allocation.test.ts` (NEW)

**Frontend Files**:
- Pages: `apps/web/src/pages/Orders/OrderAllocation.tsx` (NEW)
- Components: `apps/web/src/components/orders/AllocationDialog.tsx` (NEW)
- Components: `apps/web/src/components/orders/AvailableStrapsGrid.tsx` (NEW)
- Components: `apps/web/src/components/orders/AllocationHistoryTimeline.tsx` (NEW)
- Components: `apps/web/src/components/orders/AllocationStatusIndicator.tsx` (NEW)
- Services: Extend `apps/web/src/services/api/orderService.ts` (MODIFY)
- Hooks: `apps/web/src/hooks/useStrapAllocation.ts` (NEW)
- Tests: `apps/web/src/components/orders/__tests__/AllocationDialog.test.tsx` (NEW)
- Tests: `apps/web/tests/integration/orders/OrderAllocation.test.tsx` (NEW)

**Shared Files**:
- Types: Extend `packages/shared/src/types/order.ts` (MODIFY)
- Schemas: `packages/shared/src/schemas/order-allocation.schema.ts` (NEW)

### Component Specifications

**AllocationDialog Component**:
[Source: docs/architecture/frontend-architecture.md:47-107]
- Use Material-UI Dialog for modal
- Two modes: Manual selection and Auto-allocation
- Manual mode: DataGrid with multi-select checkboxes for available straps
- Auto mode: Configure FIFO vs priority-based allocation rules
- Display match percentage for each strap (how well it matches order specs)
- Show allocation preview before confirming
- Real-time validation to prevent double-booking

**AvailableStrapsGrid Component**:
[Source: docs/architecture/frontend-architecture.md:47-107]
- Use Material-UI DataGrid component
- Columns: UID, Product Line, Size, Completion Date, Match Score, PCB Serial
- Filtering by product line, size, date range
- Sorting by completion date (FIFO), priority, match score
- Checkbox selection for manual allocation
- Color coding for match quality (green=perfect, yellow=partial, red=incompatible)

**AllocationHistoryTimeline Component**:
[Source: docs/architecture/frontend-architecture.md:47-107]
- Use Material-UI Timeline component
- Display allocation and de-allocation events chronologically
- Show user who performed action, timestamp, and reason
- Link to allocated strap details on click
- Filter by action type (allocate/deallocate)

**AllocationStatusIndicator Component**:
- Visual progress indicator showing allocated vs requested quantities
- Color-coded: Green (fully allocated), Yellow (partial), Red (none)
- Tooltip shows exact numbers: "15 / 20 allocated (75%)"
- Used in OrderList and OrderDetail pages

### Testing Requirements

[Source: docs/architecture/testing-strategy.md]

**Backend Tests Location**: `apps/api/tests/`
- Unit tests: `apps/api/tests/unit/services/order-allocation.service.test.ts`
- Integration tests: `apps/api/tests/integration/api/order-allocation.test.ts`
- Use Jest 29.7+ for backend testing

**Frontend Tests Location**: `apps/web/tests/`
- Component tests: `apps/web/src/components/orders/__tests__/`
- Integration tests: `apps/web/tests/integration/orders/`
- Use Vitest 1.2+ for frontend testing

**Testing Approach for This Story**:
1. **Backend Development (TDD)**:
   - Write backend tests first
   - Implement backend features to pass tests
   - Verify all backend tests pass BEFORE frontend work
2. **Frontend Development (Manual-First)**:
   - Implement frontend features
   - Perform manual testing checkpoints
   - After manual verification, implement frontend automated tests
   - Verify all frontend tests pass

### Technology Stack

[Source: docs/architecture/tech-stack.md]

**Backend**:
- TypeScript 5.3+
- Express 4.18+
- Prisma 5.7+ ORM
- PostgreSQL 15+
- Zod 3.22+ for validation
- JWT (jsonwebtoken 9.0+) for authentication

**Frontend**:
- TypeScript 5.3+
- React 18.2+
- Material-UI 5.15+ for UI components
- React Hook Form 7.48+ for form handling
- TanStack Query 5.17+ for data fetching
- Zustand 4.4+ for state management
- Zod 3.22+ for validation

### Allocation Eligibility Logic

**Core Eligibility Rules**:
A strap is eligible for allocation to an order line item if ALL conditions are met:
1. `strap.status === 'Complete'` (passed all QC checks)
2. `strap.workflowSnapshot.productLine === lineItem.productType` (type match via workflow snapshot)
3. `strap.size === lineItem.strapSize` (size match)
4. `strap.orderId === null` (not already allocated)
5. Workflow version matches (if constrained) - see resolution logic below

**Important**: The strap's product type is derived from `workflowSnapshot.productLine`, NOT a direct `type` field.

**Workflow Version Resolution**:
```typescript
function getRequiredWorkflowVersion(order: Order, lineItem: OrderItem): string | null {
  // Priority 1: Line item explicitly says "any version"
  if (lineItem.workflowVersionMode === 'any') {
    return null;  // No constraint
  }

  // Priority 2: Line item specifies a specific version
  if (lineItem.workflowVersionMode === 'specific') {
    return lineItem.workflowVersionRequired;
  }

  // Priority 3: Inherit from order default (may be null)
  // mode === 'inherit'
  return order.workflowVersionDefault;
}

function isStrapEligibleForAllocation(
  strap: Strap,
  order: Order,
  lineItem: OrderItem
): boolean {
  // Rule 1: Must be Complete
  if (strap.status !== 'Complete') return false;

  // Rule 2: Type must match (via workflow snapshot)
  // Product type is stored in workflowSnapshot.productLine, NOT as a direct field
  const strapProductType = (strap.workflowSnapshot as { productLine: string }).productLine;
  if (strapProductType !== lineItem.productType) return false;

  // Rule 3: Size must match
  if (strap.size !== lineItem.strapSize) return false;

  // Rule 4: Must not be already allocated
  if (strap.orderId !== null) return false;

  // Rule 5: Workflow version (if constrained)
  const requiredVersion = getRequiredWorkflowVersion(order, lineItem);
  if (requiredVersion !== null) {
    // Get workflow identifier - could be workflow ID or workflow name+version
    if (strap.workflowId !== requiredVersion) return false;
  }

  return true;
}
```

**Database Query for Eligible Straps**:
```sql
-- Base query: Get all eligible straps for an order line item
-- Note: Product type is extracted from workflow_snapshot JSON field
SELECT s.*
FROM straps s
WHERE s.status = 'Complete'
  AND s.order_id IS NULL
  AND s.workflow_snapshot->>'productLine' = :productType
  AND s.size = :strapSize
  -- Workflow version constraint (conditional)
  AND (
    :requiredWorkflowVersion IS NULL
    OR s.workflow_id = :requiredWorkflowVersion
  )
ORDER BY s.completed_at ASC;  -- FIFO ordering
```

**Prisma Query Equivalent**:
```typescript
const eligibleStraps = await prisma.strap.findMany({
  where: {
    status: 'Complete',
    orderId: null,
    size: strapSize,
    // Filter by productLine from workflowSnapshot JSON
    workflowSnapshot: {
      path: ['productLine'],
      equals: productType,
    },
    // Workflow version constraint (if applicable)
    ...(requiredWorkflowVersion && { workflowId: requiredWorkflowVersion }),
  },
  orderBy: { completedAt: 'asc' }, // FIFO
});
```

**Key Business Rules**:
1. **Archived workflows**: Straps from archived workflows remain allocatable. Archiving only prevents new production runs.
2. **Workflow version is provenance**: It tracks "how it was made" not "what it is". Default behavior is to match on type+size only.
3. **Version constraint is order-driven**: The order/line item specifies constraints, not the strap.

### Allocation Business Logic

**FIFO (First-In-First-Out) Allocation**:
- Sort available straps by `completedAt` ASC
- Allocate oldest completed straps first
- Ensures fair rotation of inventory

**Priority-Based Allocation**:
- Consider order priority (if orders have priority field)
- Consider strap priority field
- High-priority orders get preference for allocation

**Match Scoring Algorithm**:
```typescript
function calculateMatchScore(strap: Strap, orderItem: OrderItem): number {
  let score = 0;
  const maxScore = 100;

  // Product line match (50 points)
  if (strap.workflowSnapshot.productLine === orderItem.productType) {
    score += 50;
  }

  // Size match (30 points) - if size is specified
  if (orderItem.specifications.size) {
    if (strap.size === orderItem.specifications.size) {
      score += 30;
    }
  } else {
    score += 30; // No size requirement = automatic match
  }

  // Component specifications match (20 points)
  const specMatch = matchComponentSpecs(strap.components, orderItem.specifications);
  score += specMatch * 20;

  return score;
}
```

**Allocation Lock (Prevent Double-Booking)**:
Use Prisma transactions with row-level locking:
```typescript
await prisma.$transaction(async (tx) => {
  // Lock straps for update
  const straps = await tx.$queryRaw`
    SELECT * FROM straps
    WHERE uid IN (${strapUids})
    AND status = 'Complete'
    AND order_id IS NULL
    FOR UPDATE
  `;

  if (straps.length !== strapUids.length) {
    throw new Error('Some straps are no longer available');
  }

  // Perform allocation
  await tx.strap.updateMany({
    where: { uid: { in: strapUids } },
    data: { orderId: orderId }
  });

  // Update order
  await tx.order.update({
    where: { id: orderId },
    data: {
      allocatedStraps: { push: strapUids },
      status: determineNewOrderStatus(order, strapUids.length)
    }
  });
});
```

**Partial Allocation**:
- Orders can have partial allocation (some items allocated, some not)
- Track per-item allocation in OrderItem.allocatedQuantity
- Update order status based on allocation:
  - Draft → Confirmed (when first allocation happens)
  - Confirmed → InProduction (if allocated straps < requested)
  - InProduction → ReadyToShip (when fully allocated)

### Important Considerations

- **Idempotency**: Allocation API should be idempotent - allocating same strap twice should not create duplicate entries
- **Concurrency**: Multiple users allocating simultaneously must be handled with proper locking
- **Validation**:
  - Only straps with status='Complete' can be allocated
  - Straps with orderId != null are already allocated
  - Order must be in status 'Confirmed' or 'Draft' to receive allocations
- **WebSocket Updates**: Broadcast allocation changes to all connected OrderManagement users for real-time updates
- **Optimistic Updates**: Use optimistic UI updates for allocation actions with rollback on error
- **Audit Trail**: All allocations and de-allocations must be logged in AuditLog table
- **De-allocation Rules**:
  - Can only de-allocate if order status is not 'Shipped' or 'Delivered'
  - Require reason for de-allocation
  - Immediately make straps available for other orders

### Allocation Workflow

**Manual Allocation Flow**:
1. User opens Order Detail page
2. Clicks "Allocate Straps" button
3. AllocationDialog opens showing available straps grid
4. User filters/sorts straps, selects desired straps via checkboxes
5. Clicks "Allocate Selected" button
6. Backend validates and allocates with transaction
7. UI updates optimistically, shows success notification
8. Allocation history timeline refreshes

**Auto Allocation Flow**:
1. User opens Order Detail page
2. Clicks "Auto Allocate" button
3. AllocationDialog opens in auto mode
4. User selects allocation strategy (FIFO or Priority)
5. System calculates best matches for each order item
6. Shows preview of proposed allocations
7. User confirms allocation
8. Backend performs allocation with transaction
9. UI updates with results

**De-allocation Flow**:
1. From Order Detail page, user views allocated straps
2. Selects strap(s) to de-allocate
3. Clicks "Remove Allocation" button
4. Dialog prompts for reason
5. Backend validates and de-allocates
6. Strap.orderId set to null, removed from Order.allocatedStraps
7. Strap becomes available for other orders
8. Audit log entry created

### Order Status Transitions

When allocation happens, order status should update:
```typescript
function determineNewOrderStatus(order: Order, newAllocationCount: number): OrderStatus {
  const totalRequested = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAllocated = order.allocatedStraps.length + newAllocationCount;

  if (order.status === 'Draft' && totalAllocated > 0) {
    return 'Confirmed';
  }

  if (totalAllocated >= totalRequested) {
    return 'ReadyToShip';
  }

  if (totalAllocated > 0 && totalAllocated < totalRequested) {
    return 'InProduction';
  }

  return order.status;
}
```

### Error Handling

**Common Error Scenarios**:
- Strap already allocated to another order → 409 Conflict
- Strap status is not 'Complete' → 400 Bad Request
- Order is already shipped → 400 Bad Request
- Insufficient permissions → 403 Forbidden
- Concurrent allocation conflict → 409 Conflict (retry with exponential backoff)
- Match score too low (< 50%) → Warning, allow user to override

All errors should be user-friendly and actionable.
