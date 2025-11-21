# Dev Notes

## Overview

This story consolidates workflow management by removing the duplicate Workflows page, filtering the Production page to show only Published workflows, and adding a Standing Inventory management system with configurable tracking modes and visual status indicators.

## Previous Story Insights

From Story 4.5.3 (Prototype Size System & Manual Kanban Entry):
- Size field was added to Strap model as nullable enum (S/M/L/N/A)
- Strap creation forms now capture size information
- Size data is available for conditional logic in workflow steps
- The size field integration follows established patterns from the Strap completion story (4.5.3)

This story leverages the size field to support per-size standing inventory tracking.

---

## Data Models

### Standing Inventory Model (New)

**Purpose:** Track target and current counts of finished straps to maintain production inventory levels

**Prisma Schema:**
```prisma
model StandingInventory {
  id            String              @id @default(uuid())
  targetCount   Int                 @map("target_count")
  currentCount  Int                 @default(0) @map("current_count")
  trackingMode  TrackingMode        @map("tracking_mode") // TOTAL or PER_SIZE
  size          String?             // Required if trackingMode = PER_SIZE (S/M/L/XL)
  productLine   String              @map("product_line") // Respiration, Blast, Internal
  workflowId    String?             @map("workflow_id") // Optional: link to specific workflow
  isActive      Boolean             @default(true) @map("is_active")

  createdAt     DateTime            @default(now()) @map("created_at")
  updatedAt     DateTime            @updatedAt @map("updated_at")
  createdBy     String?             @map("created_by")
  updatedBy     String?             @map("updated_by")

  creator       User?               @relation("StandingInventoryCreator", fields: [createdBy], references: [id])
  updater       User?               @relation("StandingInventoryUpdater", fields: [updatedBy], references: [id])
  workflow      Workflow?           @relation(fields: [workflowId], references: [id])
  adjustments   StandingInventoryAdjustment[]

  @@index([productLine, isActive])
  @@index([workflowId, size])
  @@map("standing_inventory")
}

enum TrackingMode {
  TOTAL
  PER_SIZE
}

model StandingInventoryAdjustment {
  id              String            @id @default(uuid())
  inventoryId     String            @map("inventory_id")
  previousCount   Int               @map("previous_count")
  newCount        Int               @map("new_count")
  adjustmentType  String            @map("adjustment_type") // MANUAL, AUTO_INCREMENT
  reason          String?
  adjustedBy      String            @map("adjusted_by")
  adjustedAt      DateTime          @default(now()) @map("adjusted_at")

  inventory       StandingInventory @relation(fields: [inventoryId], references: [id], onDelete: Cascade)
  adjuster        User              @relation("StandingInventoryAdjuster", fields: [adjustedBy], references: [id])

  @@index([inventoryId, adjustedAt])
  @@map("standing_inventory_adjustments")
}
```

[Source: docs/architecture/data-models.md - Component, InventoryAdjustment patterns]

### Workflow Model (Existing - Reference)

The `Workflow` model already has a `status` field with enum `WorkflowStatus`:
- Draft
- Published
- Archived

Filter Production page to show only `status: 'Published'` workflows.

[Source: apps/api/src/prisma/schema.prisma:213-245]

---

## API Specifications

### Standing Inventory Endpoints

**Base path:** `/api/v1/standing-inventory`

#### GET /api/v1/standing-inventory
**Auth:** Required (all roles)
**Description:** Fetch all active standing inventory items
**Response:**
```typescript
{
  data: StandingInventory[]
}
```

#### GET /api/v1/standing-inventory/:id
**Auth:** Required (all roles)
**Description:** Fetch specific inventory item by ID
**Response:**
```typescript
{
  data: StandingInventory
}
```

#### POST /api/v1/standing-inventory
**Auth:** Required (Engineer, Admin only)
**Description:** Create new standing inventory target
**Request Body:**
```typescript
{
  targetCount: number;
  trackingMode: 'TOTAL' | 'PER_SIZE';
  size?: string; // Required if trackingMode = PER_SIZE
  productLine: string;
  workflowId?: string;
}
```
**Response:**
```typescript
{
  data: StandingInventory
}
```

#### PUT /api/v1/standing-inventory/:id
**Auth:** Required (Engineer, Admin only)
**Description:** Update current/target counts
**Request Body:**
```typescript
{
  currentCount?: number;
  targetCount?: number;
}
```
**Response:**
```typescript
{
  data: StandingInventory
}
```

#### POST /api/v1/standing-inventory/:id/adjust
**Auth:** Required (Engineer, Admin only)
**Description:** Adjust inventory count by delta amount
**Request Body:**
```typescript
{
  delta: number; // Can be positive or negative
  reason?: string;
}
```
**Response:**
```typescript
{
  data: StandingInventory
}
```

[Source: docs/architecture/backend-architecture.md - Controller Template, REST API patterns]

---

## Component Specifications

### StandingInventoryCard Component

**File:** `apps/web/src/components/production/StandingInventoryCard.tsx`

**Props:**
```typescript
interface StandingInventoryCardProps {
  inventory: StandingInventory;
  onEdit: (inventory: StandingInventory) => void;
}
```

**Features:**
- Display format: "{currentCount} / {targetCount}" (e.g., "8/12")
- 10-color gradient progress bar:
  - Calculate percentage: `(currentCount / targetCount) * 100`
  - Color stops from dark red (#8B0000) to bold green (#00AA00)
  - Use MUI LinearProgress with custom gradient background
- Size label: Show size if trackingMode='PER_SIZE', otherwise "Total"
- Edit button: Only visible for Engineer/Admin roles (check `user.role` from `useAuthStore`)
- Click handler: Calls `onEdit(inventory)` prop

**10-Color Gradient Implementation:**
```typescript
const getGradientColor = (percentage: number): string => {
  const colors = [
    '#8B0000', // Dark red (0-10%)
    '#B22222', // Firebrick (10-20%)
    '#DC143C', // Crimson (20-30%)
    '#FF4500', // Orange red (30-40%)
    '#FF8C00', // Dark orange (40-50%)
    '#FFD700', // Gold (50-60%)
    '#ADFF2F', // Green yellow (60-70%)
    '#7FFF00', // Chartreuse (70-80%)
    '#32CD32', // Lime green (80-90%)
    '#00AA00', // Bold green (90-100%)
  ];

  const index = Math.min(Math.floor(percentage / 10), 9);
  return colors[index];
};

// In component:
const percentage = (inventory.currentCount / inventory.targetCount) * 100;
const barColor = getGradientColor(percentage);

<LinearProgress
  variant="determinate"
  value={percentage}
  sx={{
    height: 12,
    borderRadius: 2,
    backgroundColor: '#E0E0E0',
    '& .MuiLinearProgress-bar': {
      backgroundColor: barColor,
      borderRadius: 2,
    },
  }}
/>
```

[Source: docs/architecture/frontend-architecture.md - Component Template]

### InventoryAdjustmentModal Component

**File:** `apps/web/src/components/production/InventoryAdjustmentModal.tsx`

**Props:**
```typescript
interface InventoryAdjustmentModalProps {
  open: boolean;
  inventory: StandingInventory | null;
  onClose: () => void;
  onSave: (id: string, currentCount: number, targetCount: number, reason?: string) => Promise<void>;
}
```

**Features:**
- Material-UI Dialog component
- React Hook Form for form state management
- Zod validation: currentCount >= 0, targetCount > 0
- Form fields:
  - Current Count (number input, default: inventory.currentCount)
  - Target Count (number input, default: inventory.targetCount)
  - Reason (optional text input)
- Save button: Calls `onSave()` prop with form data, shows loading spinner
- Cancel button: Calls `onClose()` without saving
- Toast notification on success/error (use `useNotificationStore` or similar)

[Source: docs/architecture/frontend-architecture.md - Component patterns, Story 4.5.3 modal patterns]

### StandingInventorySection Component

**File:** `apps/web/src/components/production/StandingInventorySection.tsx`

**Features:**
- TanStack Query hook: `useQuery(['standingInventory'], standingInventoryService.getAll)`
- Grid layout using MUI `Grid` component
- Group inventory items by productLine if multiple exist
- Render `StandingInventoryCard` for each item
- Handle modal state for editing
- Optimistic updates: When saving edit, update local query cache before API response
- Loading skeleton: Show `Skeleton` components while data loads
- Empty state: "No standing inventory targets configured. Engineers can create targets to track production inventory levels."

[Source: docs/architecture/frontend-architecture.md - State Management, TanStack Query patterns]

---

## File Locations

### Backend Files

**New Files:**
- `apps/api/src/schemas/standing-inventory.schema.ts` - Zod validation schemas
- `apps/api/src/services/standing-inventory.service.ts` - Business logic for standing inventory
- `apps/api/src/controllers/standing-inventory.controller.ts` - HTTP request handlers
- `apps/api/src/routes/v1/standing-inventory.routes.ts` - Express route definitions
- `apps/api/src/prisma/migrations/<timestamp>_add_standing_inventory/migration.sql` - Database migration

**Modified Files:**
- `apps/api/src/prisma/schema.prisma` - Add StandingInventory and StandingInventoryAdjustment models
- `apps/api/src/services/strap-completion.service.ts` - Add auto-increment logic in `completeStrap()`
- `apps/api/src/app.ts` - Register standing inventory routes

[Source: docs/architecture/source-tree.md - Backend file organization]

### Frontend Files

**New Files:**
- `packages/shared/src/types/standing-inventory.ts` - TypeScript interfaces
- `packages/shared/src/schemas/standing-inventory.schema.ts` - Zod schemas for frontend validation
- `apps/web/src/services/api/standingInventoryService.ts` - API client methods
- `apps/web/src/components/production/StandingInventoryCard.tsx` - Inventory card component
- `apps/web/src/components/production/InventoryAdjustmentModal.tsx` - Edit modal component
- `apps/web/src/components/production/StandingInventorySection.tsx` - Section container component

**Modified Files:**
- `apps/web/src/pages/Production/ProductionPage.tsx` - Add StandingInventorySection, filter workflows by Published status
- `apps/web/src/routes/layouts/MainLayout.tsx` - Remove "Workflows" navigation item (line 68-72)
- `apps/web/src/routes/index.tsx` - Remove `/workflows` route (line 52)

**Deleted Files:**
- None (WorkflowsPage.tsx remains in codebase but is no longer routed, can be deleted later if desired)

[Source: docs/architecture/source-tree.md - Frontend file organization]

---

## Technical Constraints

### Auto-Increment Logic

When a strap is completed via `strap-completion.service.ts`:

1. Check if strap's workflow has `status: 'Published'`
2. If Published, determine standing inventory item to increment:
   - Query StandingInventory table for matching item
   - Match criteria depends on trackingMode:
     - `TOTAL`: Match by `workflowId` OR `productLine` (if workflowId is null) where `size IS NULL`
     - `PER_SIZE`: Match by `workflowId` + `size` OR `productLine` + `size` (if workflowId is null)
3. If matching item found:
   - Increment `currentCount` by 1
   - Create `StandingInventoryAdjustment` record with `adjustmentType: 'AUTO_INCREMENT'`
4. If no matching item found, skip auto-increment (no error thrown)

**Transaction Safety:**
The auto-increment MUST occur in the same Prisma transaction as the strap completion to ensure atomicity.

[Source: docs/architecture/backend-architecture.md - Database transactions, Service patterns]

### Workflow Filtering

The Production page must filter workflows to show only `status: 'Published'`.

**Implementation:**
- Modify workflow query in `ProductionPage.tsx` or `WorkflowMetrics.tsx` to add filter parameter
- Update `workflowService.getWorkflows()` to accept optional `status` filter
- Backend endpoint: `GET /api/v1/workflows?status=Published`

[Source: apps/web/src/pages/Production/ProductionPage.tsx:1-39, apps/api/src/prisma/schema.prisma:213-245]

### Navigation Removal

**Steps to remove Workflows page:**
1. Remove navigation menu item from `MainLayout.tsx` menuItems array (index 5, lines 68-72)
2. Remove route definition from `routes/index.tsx` (line 52: `<Route path="/workflows" element={<WorkflowsPage />} />`)
3. Attempting to visit `/workflows` will trigger catch-all redirect to `/` (404 behavior)

**Routes to KEEP:**
- `/workflows/library` - Workflow Library page (Engineer/Admin only)
- `/workflows/new` - Create new workflow (Engineer/Admin only)
- `/workflows/:id/edit` - Edit existing workflow (Engineer/Admin only)
- `/workflows/import` - Import workflow from file (Engineer/Admin only)

[Source: apps/web/src/routes/layouts/MainLayout.tsx:42-85, apps/web/src/routes/index.tsx:50-77]

---

## Security Considerations

### Role-Based Access Control

**Read Access (All Roles):**
- GET `/api/v1/standing-inventory`
- GET `/api/v1/standing-inventory/:id`

**Write Access (Engineer, Admin Only):**
- POST `/api/v1/standing-inventory`
- PUT `/api/v1/standing-inventory/:id`
- POST `/api/v1/standing-inventory/:id/adjust`

**Middleware Implementation:**
```typescript
// In standing-inventory.routes.ts
import { authenticate, authorize } from '../middleware/auth.middleware';

router.get('/', authenticate, standingInventoryController.getAll);
router.get('/:id', authenticate, standingInventoryController.getById);
router.post('/', authenticate, authorize(['Engineer', 'Admin']), standingInventoryController.create);
router.put('/:id', authenticate, authorize(['Engineer', 'Admin']), standingInventoryController.update);
router.post('/:id/adjust', authenticate, authorize(['Engineer', 'Admin']), standingInventoryController.adjust);
```

**Frontend Role Check:**
```typescript
// In StandingInventoryCard.tsx
const { user } = useAuthStore();
const canEdit = user && ['Engineer', 'Admin'].includes(user.role);

{canEdit && (
  <Button onClick={() => onEdit(inventory)}>Edit</Button>
)}
```

[Source: docs/architecture/backend-architecture.md - Authentication and Authorization, middleware patterns]

---

## Performance Considerations

### Query Optimization

**Standing Inventory Queries:**
- Add database index on `(productLine, isActive)` for fast filtering
- Add database index on `(workflowId, size)` for auto-increment lookup

**Production Page Workflow Filtering:**
- Add database index on `(status)` in Workflow model (already exists: `idx_workflows_status`)
- Consider caching Published workflows in Redis if query becomes expensive

[Source: apps/api/src/prisma/schema.prisma - Indexing patterns]

### Optimistic Updates

Use TanStack Query optimistic updates for inventory adjustments:

```typescript
const { mutate } = useMutation({
  mutationFn: (data) => standingInventoryService.updateCounts(id, data.currentCount, data.targetCount),
  onMutate: async (newData) => {
    await queryClient.cancelQueries(['standingInventory']);
    const previous = queryClient.getQueryData(['standingInventory']);
    queryClient.setQueryData(['standingInventory'], (old) => {
      // Update optimistically
      return old.map(item => item.id === id ? { ...item, ...newData } : item);
    });
    return { previous };
  },
  onError: (err, newData, context) => {
    queryClient.setQueryData(['standingInventory'], context.previous);
  },
  onSettled: () => {
    queryClient.invalidateQueries(['standingInventory']);
  },
});
```

[Source: docs/architecture/frontend-architecture.md - State Management, Optimistic updates]

---

## Testing Requirements

### Backend Tests

**Unit Tests:**
- `apps/api/tests/unit/services/standing-inventory.service.test.ts`
  - Test all CRUD operations
  - Test auto-increment logic for TOTAL vs PER_SIZE modes
  - Test audit trail creation
  - Test Published workflow filtering

**Integration Tests:**
- `apps/api/tests/integration/api/standing-inventory.test.ts`
  - Test endpoint authorization (Engineer/Admin vs Technician)
  - Test validation errors
  - Test complete request/response cycles

[Source: docs/architecture/coding-standards.md - Testing patterns, docs/architecture/source-tree.md - Test organization]

### Frontend Tests

**Component Tests:**
- `apps/web/tests/unit/components/production/StandingInventoryCard.test.tsx`
  - Test gradient color calculation
  - Test role-based Edit button visibility
  - Test count display format

- `apps/web/tests/unit/components/production/InventoryAdjustmentModal.test.tsx`
  - Test form validation
  - Test save/cancel behavior
  - Test error handling

**E2E Tests:**
- `apps/web/tests/e2e/production-consolidation.spec.ts`
  - Test /workflows route 404 behavior
  - Test Production page shows only Published workflows
  - Test Standing Inventory CRUD operations (Engineer role)
  - Test Standing Inventory read-only for Technician role

**Testing Frameworks:**
- Backend: Jest 29.7+
- Frontend: Vitest 1.2+ with @testing-library/react
- E2E: Playwright 1.41+

[Source: docs/architecture/tech-stack.md - Testing technologies]

---
