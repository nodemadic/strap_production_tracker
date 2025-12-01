# Dev Notes - Story 5.6: Kanban Enhancements

## Previous Story Insights

- Story 4.1 (Kanban Board Interface) established the existing kanban board with StrapCard components
- Story 4.4 (Production Step Execution) implemented component consumption tracking via StrapComponent relation
- Existing drag-drop functionality uses @dnd-kit library
- Current StrapCard has basic color coding but lacks consistent palette and Testing status

---

## Data Models

### Strap Model
[Source: docs/architecture/data-models.md#Strap]

```typescript
// Existing Strap model has all required data:
interface Strap {
  uid: string;
  workflowId: string;
  workflowSnapshot: Workflow; // Contains workflow name
  currentStepIndex: number;
  status: StrapStatus; // Queued | InProgress | Blocked | Testing | Complete | Scrapped
  priority: StrapPriority; // Low | Normal | High | Urgent
  components: StrapComponent[]; // Component consumption tracking
  pcbId: string | null;
  stepHistory: StepHistoryEntry[];
}

interface StrapComponent {
  componentId: string;
  quantity: number;
  consumedAt: Date | null; // null means pre-allocated, not yet consumed
}
```

**Key Insight:** The `consumedAt` field distinguishes consumed (has timestamp) from pre-allocated (null) components.

---

## API Specifications

[Source: Verified via apps/api/src/routes/v1/strap.routes.ts - NOT FOUND]

### ⚠️ CRITICAL: Endpoint Does NOT Exist - Must Be Implemented

**IMPORTANT:** The endpoint `GET /api/v1/straps/:uid/components` **DOES NOT CURRENTLY EXIST** in the codebase and must be created as part of this story.

**New Endpoint to Implement:**
```
GET /api/v1/straps/:uid/components
```

**Required Response Format:**
```json
{
  "strapUid": "RESP-2024-0001",
  "workflowName": "Respiration Workflow v2",
  "currentStep": "Enclosure Integration",
  "pcb": {
    "serialNumber": "000123",
    "status": "InUse",
    "assignedAt": "2024-01-15T10:30:00Z"
  },
  "consumed": [
    {
      "componentName": "R5.05 Enc V2.02",
      "quantity": 1,
      "consumedAt": "2024-01-15T09:00:00Z",
      "stepName": "Enclosure Integration"
    }
  ],
  "preAllocated": [
    {
      "componentName": "USB-C port cover",
      "quantity": 1,
      "stepName": "Final Assembly"
    }
  ]
}
```

**Authorization:** All roles (Technician, Engineer, OrderManagement, Admin)

**Error Responses:**
- `404 STRAP_NOT_FOUND` - When strap UID doesn't exist
- `401 UNAUTHORIZED` - When user is not authenticated

---

## Component Specifications

[Source: docs/architecture/frontend-architecture.md#Component Organization]

### New Components to Create

**1. StrapComponentPopup** (`apps/web/src/components/kanban/StrapComponentPopup.tsx`)
- MUI Dialog component for displaying component details
- Receives strap UID as prop
- Fetches component data using TanStack Query
- Implements keyboard event handling for Escape key
- Manages focus trap (MUI Dialog built-in)

**2. StatusColorConfig** (`apps/web/src/theme/statusColors.ts`)
- Centralized color definitions for status indicators
- Exports functions: `getStatusColors()`, `getPriorityColors()`
- Used across kanban cards, status badges, and filters

### Existing Components to Modify

**1. StrapCard** (`apps/web/src/components/kanban/StrapCard.tsx`)
- Add onClick handler to open component popup
- Update `getStatusColor()` function to use new color scheme
- Separate status coloring from priority coloring
- Add Testing status (currently missing)
- PCB indicator already exists but may need styling updates
- Must distinguish click from drag events to preserve drag-drop functionality

**2. KanbanFilters** (`apps/web/src/components/kanban/KanbanFilters.tsx`)
- Update status badges/chips to use StatusColorConfig
- Ensure consistency with kanban card colors

---

## File Locations

[Source: docs/architecture/source-tree.md]

### Frontend Files

| File Path | Action | Description |
|-----------|--------|-------------|
| `apps/web/src/theme/statusColors.ts` | Create | Status color configuration utility |
| `apps/web/src/components/kanban/StrapComponentPopup.tsx` | Create | Component details popup |
| `apps/web/src/components/kanban/StrapCard.tsx` | Modify | Add popup trigger, update colors |
| `apps/web/src/components/kanban/KanbanFilters.tsx` | Modify | Apply consistent status colors |
| `apps/web/src/services/api/strapService.ts` | Modify | Add `getComponents(uid)` method |

### Shared Types

| File Path | Action | Description |
|-----------|--------|-------------|
| `packages/shared/src/types/strap.ts` | Modify | Add component response types |

### Backend Files (REQUIRED - Endpoint Does Not Exist)

| File Path | Action | Description |
|-----------|--------|-------------|
| `apps/api/src/services/strap.service.ts` | Modify | Add `getStrapComponents(uid)` service method |
| `apps/api/src/controllers/strap.controller.ts` | Modify | Add `getStrapComponentsHandler()` controller method |
| `apps/api/src/routes/v1/strap.routes.ts` | Modify | Add GET /:uid/components route |
| `apps/api/tests/integration/api/strap.test.ts` | Modify | Add integration tests for new endpoint |

---

## Backend Implementation Specification

### Service Layer Method

**File:** `apps/api/src/services/strap.service.ts`

**Method Signature:**
```typescript
async getStrapComponents(uid: string): Promise<StrapComponentsResponse>
```

**Prisma Query Pattern:**
```typescript
const strap = await prisma.strap.findUnique({
  where: { uid },
  include: {
    workflow: {
      select: {
        name: true,
        steps: true
      }
    },
    components: {
      include: {
        component: {
          select: {
            name: true,
            sku: true
          }
        }
      }
    },
    pcb: {
      select: {
        serialNumber: true,
        status: true
      }
    }
  }
});
```

**Business Logic:**
1. Fetch strap with workflow, components, and PCB data
2. Throw `STRAP_NOT_FOUND` if strap doesn't exist
3. Get current step name from `workflow.steps[strap.currentStepIndex]`
4. Separate components into consumed and pre-allocated:
   - Consumed: `component.consumedAt !== null`
   - Pre-allocated: `component.consumedAt === null`
5. For consumed components, derive step name from workflow steps by matching the step where component was consumed
6. For pre-allocated components, use the step where it will be consumed (based on workflow definition)
7. Format PCB data (only include if `strap.pcb !== null`)
8. Return formatted StrapComponentsResponse

**Step Name Derivation:**
- For consumed components: Find the workflow step that contains this component in its `requiredComponents`
- For pre-allocated components: Same logic, but these haven't been consumed yet
- This requires iterating through `workflow.steps` and matching `componentId`

**Error Handling:**
```typescript
if (!strap) {
  throw new NotFoundError('STRAP_NOT_FOUND', `Strap with UID ${uid} not found`);
}
```

### Controller Method

**File:** `apps/api/src/controllers/strap.controller.ts`

**Handler Signature:**
```typescript
export const getStrapComponentsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void>
```

**Implementation Pattern:**
```typescript
try {
  const { uid } = req.params;
  const componentData = await strapService.getStrapComponents(uid);
  res.status(200).json(componentData);
} catch (error) {
  next(error);
}
```

### Route Definition

**File:** `apps/api/src/routes/v1/strap.routes.ts`

**Route Placement:** Add BEFORE the `/:uid/move` route to avoid path conflicts

**Route Definition:**
```typescript
/**
 * GET /v1/straps/:uid/components
 * Get component consumption details for a strap
 * Story 5.6: Kanban Enhancements - AC #4
 * Authorization: All authenticated users can view
 */
router.get(
  '/:uid/components',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  getStrapComponentsHandler
);
```

---

## Color Scheme Design

### New Status Color Palette

| Status | Background | Border | Rationale |
|--------|-----------|--------|-----------|
| Queued | `#f1f5f9` (slate-100) | `#94a3b8` (slate-400) | Neutral, waiting state |
| InProgress | `#e0e7ff` (indigo-100) | `#6366f1` (indigo-500) | Active work in progress |
| Blocked | `#fef3c7` (amber-100) | `#f59e0b` (amber-500) | Warning, needs attention |
| Testing | `#ede9fe` (violet-100) | `#8b5cf6` (violet-500) | Quality check phase |
| Urgent | `#fee2e2` (red-100) | `#ef4444` (red-500) | High visibility priority |
| Complete | `#d1fae5` (emerald-100) | `#10b981` (emerald-500) | Success state |
| Scrapped | `#fee2e2` (red-100) | `#ef4444` (red-500) | Removed from production |

### Color Implementation Strategy

**RECOMMENDED APPROACH:** Use TypeScript utility file (`statusColors.ts`) with hex color constants

**Rationale:**
1. Type safety - TypeScript can validate color usage
2. Centralized - Single source of truth for status colors
3. Reusable - Can be imported by any component
4. MUI Compatible - Can be used directly in MUI `sx` props

**Alternative Considered (NOT Recommended):**
- CSS Variables - Harder to type check, less discoverable in IDE
- MUI Theme Extension - Overkill for component-specific colors
- Inline hex codes - Not reusable, hard to maintain consistency

**Color Palette Source:**
These colors are based on the Tailwind CSS color palette (slate, indigo, amber, violet, red, emerald) but implemented as raw hex codes for framework independence.

**Usage Pattern:**
```typescript
import { getStatusColors } from '@/theme/statusColors';

const colors = getStatusColors(strap.status);
// Returns: { background: '#f1f5f9', border: '#94a3b8' }
```

**DO NOT:**
- Use MUI theme color tokens (e.g., `theme.palette.info.light`) - these are generic
- Define colors inline in components - breaks consistency
- Mix hex codes and color names - maintain uniform format

---

## Existing StrapCard Implementation Notes

[Source: apps/web/src/components/kanban/StrapCard.tsx]

The current `getStatusColor()` function prioritizes coloring by:
1. Priority (Urgent, High) - takes precedence
2. Status (Blocked, Complete, Queued)
3. Duration warnings (for InProgress straps)

**Refactoring Requirements:**
1. Apply colors based on **status first** (AC #1)
2. Use new consistent color palette from StatusColorConfig
3. Keep **priority as badge/chip** indicator, not card background color
4. Add **Testing status** styling (currently missing)
5. Maintain existing PCB indicator, update styling if needed

**Drag-Drop Interaction Concern:**
- StrapCard is used in @dnd-kit drag-drop context
- Adding onClick must not interfere with drag gestures

**Solution - Click vs Drag Detection:**

The StrapCard component already uses the `useDraggable` hook from @dnd-kit:
```typescript
const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
  id: strap.uid,
  data: { strap, sourceColumn: workflowStep.id }
});
```

**Implementation Pattern:**
1. Use the `isDragging` boolean from the `useDraggable` hook
2. Add onClick handler to card wrapper
3. Check `!isDragging` before opening popup
4. Alternatively: Track pointer down time and only trigger click if < 200ms (prevents drag-then-release from triggering popup)

**Recommended Approach:**
```typescript
const handleCardClick = (e: React.MouseEvent) => {
  // Don't open popup if user is dragging
  if (isDragging) return;

  // Don't open popup if clicking action menu or other interactive elements
  if ((e.target as HTMLElement).closest('[role="button"]')) return;

  setPopupOpen(true);
};
```

**Key Points:**
- The `isDragging` state is already available from the existing `useDraggable` hook
- No need to implement custom drag detection logic
- Apply click handler to the card's root element, not individual child elements
- Ensure action menu clicks don't trigger popup (check event target)

---

## Shared Types to Add

[Source: packages/shared/src/types/strap.ts]

Add these types for the component popup API response:

```typescript
/** Response from GET /api/v1/straps/:uid/components */
export interface StrapComponentsResponse {
  strapUid: string;
  workflowName: string;
  currentStep: string;
  pcb?: {
    serialNumber: string;
    status: PCBStatus;
    assignedAt: Date;
  };
  consumed: ConsumedComponent[];
  preAllocated: PreAllocatedComponent[];
}

export interface ConsumedComponent {
  componentName: string;
  quantity: number;
  consumedAt: Date;
  stepName: string;
}

export interface PreAllocatedComponent {
  componentName: string;
  quantity: number;
  stepName: string; // Step where it will be consumed
}
```

**CRITICAL - Type Export Requirements:**

1. **Export from index.ts:**
   After adding these types to `packages/shared/src/types/strap.ts`, you MUST also export them from `packages/shared/src/types/index.ts`:

   ```typescript
   export type {
     StrapComponentsResponse,
     ConsumedComponent,
     PreAllocatedComponent
   } from './strap';
   ```

2. **Rebuild shared package:**
   After adding and exporting types, rebuild the shared package so frontend and backend can import them:

   ```bash
   pnpm --filter @strap-tracker/shared build
   ```

3. **Import in frontend/backend:**
   Once built, import using the shared package alias:

   ```typescript
   import type { StrapComponentsResponse } from '@shared/types';
   ```

**Why this is critical:**
- Types added to strap.ts but not exported from index.ts will cause import errors
- Without rebuilding the shared package, the new types won't be available to apps
- This is a common source of "Cannot find module" errors in monorepo setups

---

## Technical Constraints

[Source: docs/architecture/tech-stack.md]

- **MUI v5.15+** for Dialog component
- **TanStack Query** for data fetching (caching, loading states)
- **date-fns** for timestamp formatting in popup
- **Focus management:** Use MUI Dialog's built-in focus trap feature
- **Must work with @dnd-kit:** Existing drag-drop library for kanban board
- **Keyboard accessibility:** Escape key must close popup (standard Dialog behavior)

---

## Testing

### Testing Standards

[Source: docs/architecture/testing-strategy.md]

**Frontend:**
- Manual testing only (no automated frontend tests)
- Use QA checklist approach for validation

**Backend (REQUIRED - New Endpoint Must Be Tested):**
- Test file: `apps/api/tests/integration/api/strap.test.ts`
- Framework: Jest + Supertest
- **MANDATORY:** Backend integration tests are required for the new endpoint
- Must test before story can be marked complete

**Required Test Cases for GET /straps/:uid/components:**

1. **Happy Path Test:**
   - Create test strap with consumed and pre-allocated components
   - Assign PCB to strap
   - Call endpoint with valid UID
   - Assert response matches expected format
   - Verify consumed components have `consumedAt` timestamps
   - Verify pre-allocated components do not have `consumedAt`
   - Verify PCB data is included when assigned

2. **Not Found Test:**
   - Call endpoint with non-existent strap UID
   - Assert 404 status code
   - Assert error code is `STRAP_NOT_FOUND`

3. **Authorization Test:**
   - Test with each role: Technician, Engineer, OrderManagement, Admin
   - All roles should have access (200 OK)
   - Test with unauthenticated request (401 UNAUTHORIZED)

4. **No PCB Test:**
   - Create test strap without PCB assigned
   - Call endpoint
   - Assert PCB field is null or undefined in response

**Test Data Setup:**
- Use existing test fixtures for creating straps
- Use existing component and workflow fixtures
- Ensure test database is seeded with required data

### Key Test Scenarios

**Color Scheme Testing:**
1. Verify all status colors display correctly on kanban board
2. Verify color consistency across kanban cards, badges, and filters
3. Verify Testing status has proper styling

**Component Popup Testing:**
1. Click strap card → popup opens with correct data
2. Popup shows consumed components with timestamps
3. Popup shows pre-allocated components without timestamps
4. PCB section appears only when PCB is assigned
5. Escape key closes popup
6. Focus returns to card when popup closes

**Drag-Drop Compatibility:**
1. Verify drag-drop still works after adding click handler
2. Verify click vs drag gestures are properly distinguished

**Backend API Testing (If Endpoint Needs Implementation):**
1. Test `GET /straps/:uid/components` returns correct consumed/pre-allocated data
2. Test unauthorized access returns 401 (all roles should have access)
3. Test non-existent strap returns 404

---

## Authorization

[Source: docs/architecture/api-specification.md#Authorization Matrix]

| Endpoint | Technician | Engineer | OrderManagement | Admin |
|----------|------------|----------|-----------------|-------|
| GET /straps/:uid/components | Yes | Yes | Yes | Yes |

All roles can view strap component details.

---

## Error Handling

### Error Codes for This Story

- `STRAP_NOT_FOUND` - 404 error when strap UID doesn't exist
- Network errors handled by TanStack Query error states in popup
- Focus management edge cases (popup close/reopen)

---

## AC 8: Workflow Display on Cards

### Implementation Details

**Data Source:**
The workflow name is available from the strap's `workflowSnapshot` field which contains a frozen copy of the workflow at the time the strap was created.

```typescript
// Access pattern in StrapCard.tsx
const workflowName = (strap.workflowSnapshot as { name: string }).name;
```

**UI Specification:**
- Display workflow name below the strap UID
- Use smaller font size (0.75rem / 12px) with muted color (gray-500)
- Truncate with ellipsis if > 20 characters
- Add MUI Tooltip for full name on hover

**Example Card Layout:**
```
┌─────────────────────────────┐
│ RESP-2024-0042         [⋮] │
│ Respiration v2.1           │  ← Workflow name (new)
│ Size: M                    │
│ ┌─────┐ [PCB: 000123]     │
│ │ ◉ │ InProgress          │
│ └─────┘                    │
└─────────────────────────────┘
```

---

## AC 9: Add All to Meet Orders Button

### Business Logic Specification

**Demand Calculation Formula:**

For each unique combination of (productLine, size, workflowId):

```
unmetDemand = totalOrderedQuantity - totalAllocatedQuantity - unallocatedCompletedStraps
```

Where:
- `totalOrderedQuantity` = Sum of `quantity` from all OrderItems matching this combination across Confirmed/InProduction orders
- `totalAllocatedQuantity` = Sum of `allocatedQuantity` from those same OrderItems
- `unallocatedCompletedStraps` = Count of straps WHERE status='Complete' AND orderId IS NULL AND matches (productLine, size, workflowId)

**Order Status Filter:**
Only consider orders with status IN ('Confirmed', 'InProduction'). Exclude:
- Draft (not yet confirmed)
- Fulfilled/ReadyToShip/Shipped/Delivered (already handled)
- Cancelled

**Workflow Version Resolution:**
When calculating demand, the workflow to queue straps for is determined by:
1. If OrderItem.workflowVersionMode = 'specific' → Use OrderItem.workflowVersionRequired
2. If OrderItem.workflowVersionMode = 'inherit' → Use Order.workflowVersionDefault
3. If OrderItem.workflowVersionMode = 'any' OR no constraint → Use the default Published workflow for that productLine

**Example Calculation:**

```
Given:
- Order A (Confirmed): 10x M Respiration straps (workflowId: wf-123)
  - 5 already allocated (allocatedQuantity = 5)

- Order B (InProduction): 8x M Respiration straps (workflowId: wf-123)
  - 3 already allocated (allocatedQuantity = 3)

- Completed unallocated straps matching (Respiration, M, wf-123): 7

Calculation:
  totalOrdered = 10 + 8 = 18
  totalAllocated = 5 + 3 = 8
  unallocatedComplete = 7

  unmetDemand = 18 - 8 - 7 = 3 straps to queue
```

---

### API Specifications for AC 9

#### GET /api/v1/orders/unmet-demand

**Purpose:** Calculate unmet order demand for strap production

**Authorization:** All authenticated users (Technician, Engineer, OrderManagement, Admin)

**Response Format:**
```json
{
  "items": [
    {
      "productLineId": "pl-uuid-1",
      "productLineName": "Respiration",
      "productLineCode": "RESP",
      "size": "M",
      "workflowId": "wf-uuid-1",
      "workflowName": "Respiration Workflow v2",
      "demandCount": 5
    },
    {
      "productLineId": "pl-uuid-1",
      "productLineName": "Respiration",
      "productLineCode": "RESP",
      "size": "L",
      "workflowId": "wf-uuid-1",
      "workflowName": "Respiration Workflow v2",
      "demandCount": 3
    }
  ],
  "totalDemand": 8
}
```

**Service Implementation:**
```typescript
// apps/api/src/services/order.service.ts

interface UnmetDemandItem {
  productLineId: string;
  productLineName: string;
  productLineCode: string;
  size: string;
  workflowId: string;
  workflowName: string;
  demandCount: number;
}

async getUnmetOrderDemand(): Promise<{ items: UnmetDemandItem[]; totalDemand: number }> {
  // Step 1: Get all active orders with their items
  const orders = await prisma.order.findMany({
    where: {
      status: { in: ['Confirmed', 'InProduction'] }
    },
    select: {
      id: true,
      items: true,
      workflowVersionDefault: true
    }
  });

  // Step 2: Aggregate demand by (productLine, size, workflowId)
  const demandMap = new Map<string, {
    productLineId: string;
    productLineName: string;
    productLineCode: string;
    size: string;
    workflowId: string;
    workflowName: string;
    neededCount: number;
  }>();

  for (const order of orders) {
    const items = order.items as OrderItem[];
    for (const item of items) {
      const needed = item.quantity - (item.allocatedQuantity || 0);
      if (needed <= 0) continue;

      // Resolve workflow
      const workflowId = resolveWorkflowId(order, item);
      const workflow = await getWorkflowWithProductLine(workflowId);

      const key = `${workflow.productLineId}:${item.strapSize}:${workflowId}`;
      const existing = demandMap.get(key);

      if (existing) {
        existing.neededCount += needed;
      } else {
        demandMap.set(key, {
          productLineId: workflow.productLineId,
          productLineName: workflow.productLine.name,
          productLineCode: workflow.productLine.code,
          size: item.strapSize,
          workflowId: workflowId,
          workflowName: workflow.name,
          neededCount: needed
        });
      }
    }
  }

  // Step 3: Subtract unallocated completed straps
  const items: UnmetDemandItem[] = [];

  for (const [key, demand] of demandMap) {
    const unallocatedComplete = await prisma.strap.count({
      where: {
        status: 'Complete',
        orderId: null,
        workflowId: demand.workflowId,
        size: demand.size,
        workflowSnapshot: {
          path: ['productLine'],
          equals: demand.productLineName
        }
      }
    });

    const demandCount = demand.neededCount - unallocatedComplete;
    if (demandCount > 0) {
      items.push({
        productLineId: demand.productLineId,
        productLineName: demand.productLineName,
        productLineCode: demand.productLineCode,
        size: demand.size,
        workflowId: demand.workflowId,
        workflowName: demand.workflowName,
        demandCount
      });
    }
  }

  return {
    items,
    totalDemand: items.reduce((sum, item) => sum + item.demandCount, 0)
  };
}
```

---

#### POST /api/v1/straps/batch-queue

**Purpose:** Create multiple straps in Queued status based on demand

**Authorization:** Technician, Engineer, Admin (NOT OrderManagement - they manage orders, not production)

**Request Body:**
```json
{
  "items": [
    {
      "productLineId": "pl-uuid-1",
      "size": "M",
      "workflowId": "wf-uuid-1",
      "count": 5
    },
    {
      "productLineId": "pl-uuid-1",
      "size": "L",
      "workflowId": "wf-uuid-1",
      "count": 3
    }
  ]
}
```

**Validation Rules:**
- `count` must be > 0 and <= 100 per item
- `workflowId` must reference a Published workflow
- `productLineId` must reference an active ProductLine
- `size` must be valid for the ProductLine's sizeOption

**Response Format:**
```json
{
  "createdCount": 8,
  "strapUids": [
    "RESP-2024-0043",
    "RESP-2024-0044",
    "RESP-2024-0045",
    "RESP-2024-0046",
    "RESP-2024-0047",
    "RESP-2024-0048",
    "RESP-2024-0049",
    "RESP-2024-0050"
  ]
}
```

**Error Responses:**
- `400 VALIDATION_ERROR` - Invalid request body
- `400 WORKFLOW_NOT_PUBLISHED` - Workflow is not in Published status
- `400 PRODUCT_LINE_NOT_ACTIVE` - ProductLine is not active
- `400 INVALID_SIZE` - Size not valid for ProductLine
- `403 FORBIDDEN` - User lacks permission

**Service Implementation Pattern:**
```typescript
// apps/api/src/services/strap.service.ts

interface QueueStrapItem {
  productLineId: string;
  size: string;
  workflowId: string;
  count: number;
}

async batchQueueStraps(
  items: QueueStrapItem[],
  userId: string
): Promise<{ createdCount: number; strapUids: string[] }> {
  const strapUids: string[] = [];

  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      // Validate workflow
      const workflow = await tx.workflow.findUnique({
        where: { id: item.workflowId },
        include: { productLine: true }
      });

      if (!workflow || workflow.status !== 'Published') {
        throw new BadRequestError('WORKFLOW_NOT_PUBLISHED',
          `Workflow ${item.workflowId} is not published`);
      }

      if (!workflow.productLine.isActive) {
        throw new BadRequestError('PRODUCT_LINE_NOT_ACTIVE',
          `Product line ${workflow.productLine.name} is not active`);
      }

      // Create straps
      for (let i = 0; i < item.count; i++) {
        const uid = await generateStrapUid(tx, workflow.productLine.code);

        const strap = await tx.strap.create({
          data: {
            uid,
            workflowId: item.workflowId,
            workflowVersion: workflow.version,
            workflowSnapshot: workflow, // Freeze workflow state
            size: item.size,
            status: 'Queued',
            priority: 'Normal',
            currentStepIndex: 0,
            createdBy: userId,
            startedAt: new Date(),
            components: [],
            stepHistory: []
          }
        });

        strapUids.push(strap.uid);
      }
    }
  });

  return {
    createdCount: strapUids.length,
    strapUids
  };
}
```

---

### Frontend Component Specifications for AC 9

#### AddToMeetOrdersDialog Component

**File:** `apps/web/src/components/kanban/AddToMeetOrdersDialog.tsx`

**Props:**
```typescript
interface AddToMeetOrdersDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void; // Callback to refresh kanban
}
```

**UI Layout:**
```
┌─────────────────────────────────────────────────────────────┐
│ Add Straps to Meet Orders                              [X]  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│ The following straps are needed to fulfill confirmed orders:│
│                                                             │
│ ┌─────────────┬──────┬─────────────────────┬───────────┐   │
│ │ Product Line│ Size │ Workflow            │ To Queue  │   │
│ ├─────────────┼──────┼─────────────────────┼───────────┤   │
│ │ Respiration │ M    │ Respiration v2.1    │ 5         │   │
│ │ Respiration │ L    │ Respiration v2.1    │ 3         │   │
│ │ Blast       │ M    │ Blast Standard v1   │ 2         │   │
│ └─────────────┴──────┴─────────────────────┴───────────┘   │
│                                                             │
│                                    Total: 10 straps         │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                              [Cancel]  [Queue 10 Straps]    │
└─────────────────────────────────────────────────────────────┘
```

**Empty State:**
```
┌─────────────────────────────────────────────────────────────┐
│ Add Straps to Meet Orders                              [X]  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│         ✓ All confirmed orders are fulfilled!               │
│                                                             │
│    There are no additional straps needed at this time.      │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                                                    [Close]  │
└─────────────────────────────────────────────────────────────┘
```

**State Management:**
- Use TanStack Query to fetch unmet demand on dialog open
- Use mutation for batch queue action
- Invalidate `['straps']` and `['kanban']` queries on success

---

### File Locations for AC 8-9

| File Path | Action | Description |
|-----------|--------|-------------|
| `apps/web/src/components/kanban/StrapCard.tsx` | Modify | Add workflow name display (AC 8) |
| `apps/api/src/services/order.service.ts` | Modify | Add `getUnmetOrderDemand()` method |
| `apps/api/src/controllers/order.controller.ts` | Modify | Add handler for unmet demand endpoint |
| `apps/api/src/routes/v1/order.routes.ts` | Modify | Add GET /orders/unmet-demand route |
| `apps/api/src/services/strap.service.ts` | Modify | Add `batchQueueStraps()` method |
| `apps/api/src/controllers/strap.controller.ts` | Modify | Add handler for batch queue endpoint |
| `apps/api/src/routes/v1/strap.routes.ts` | Modify | Add POST /straps/batch-queue route |
| `apps/api/src/schemas/strap.schema.ts` | Modify | Add BatchQueueStrapsRequest schema |
| `packages/shared/src/types/order.ts` | Modify | Add UnmetDemandItem, BatchQueueRequest/Response types |
| `apps/web/src/services/api/orderService.ts` | Modify | Add getUnmetOrderDemand() method |
| `apps/web/src/services/api/strapService.ts` | Modify | Add batchQueueStraps() method |
| `apps/web/src/components/kanban/AddToMeetOrdersDialog.tsx` | Create | Dialog for demand review and confirmation |
| `apps/web/src/pages/Kanban/KanbanPage.tsx` | Modify | Add "Add All to Meet Orders" button |
| `apps/api/tests/integration/api/order.test.ts` | Modify | Add tests for unmet demand endpoint |
| `apps/api/tests/integration/api/strap.test.ts` | Modify | Add tests for batch queue endpoint |

---

### Authorization Matrix for AC 9

| Endpoint | Technician | Engineer | OrderManagement | Admin |
|----------|------------|----------|-----------------|-------|
| GET /orders/unmet-demand | Yes | Yes | Yes | Yes |
| POST /straps/batch-queue | Yes | Yes | No | Yes |

**Rationale:** OrderManagement role manages orders and allocations but does not create production items. Technicians and Engineers who work on production can queue straps.
