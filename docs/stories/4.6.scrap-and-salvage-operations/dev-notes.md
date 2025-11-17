# Dev Notes

## Previous Story Insights
Story 4.5 completed strap production and inventory entry. Story 4.6 builds on this by handling the opposite scenario - removing defective straps from production while intelligently salvaging reusable components, particularly PCBs.

## Data Models

**Strap Model** [Source: architecture/data-models.md#Strap]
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
  createdBy: string;
  stepHistory: StepHistoryEntry[];
}
```

**Scrap Reason Enum** [Decision: Story 4.6]
```typescript
enum ScrapReason {
  DEFECTIVE_COMPONENT = 'DefectiveComponent',
  ASSEMBLY_ERROR = 'AssemblyError',
  QUALITY_FAILURE = 'QualityFailure',
  DAMAGED = 'Damaged',
  INCORRECT_PARTS = 'IncorrectParts',
  FIBER_ISSUE = 'FiberIssue',
  PCB_FAILURE = 'PCBFailure',
  OTHER = 'Other'
}
```

**PCB Model** [Source: architecture/data-models.md#PCB]
```typescript
interface PCB {
  id: string;
  serialNumber: string;
  status: 'Unflashed' | 'Flashed' | 'Available' | 'Assigned' | 'InUse' | 'Failed' | 'Salvaged' | 'Quarantined';
  firmwareVersion: string | null;
  componentId: string;
  currentStrapId: string | null;
  history: PCBHistoryEntry[];
  flashedAt: Date | null;
  testedAt: Date | null;
}

interface PCBHistoryEntry {
  timestamp: Date;
  action: string;
  strapId?: string;
  userId: string;
  notes?: string;
}
```

**InventoryAdjustment Model** [Source: architecture/data-models.md#InventoryAdjustment]
```typescript
interface InventoryAdjustment {
  id: string;
  componentId: string;
  adjustmentType: 'Increment' | 'Decrement' | 'Recount' | 'Consumption';
  previousQuantity: number;
  newQuantity: number;
  quantity: number;
  reason: string;
  relatedStrapId?: string;
  performedAt: Date;
  performedBy: string;
}
```

**Component Model (Extended)** [Source: architecture/data-models.md#Component]
```typescript
interface Component {
  id: string;
  sku: string;
  name: string;
  category: {
    type: 'Enclosure' | 'PCB' | 'Fiber' | 'Material' | 'Other';
    subCategory?: string;
  };
  unitOfMeasure: string;
  currentStock: number;
  reorderThreshold: number;
  compatibilityRules: Record<string, boolean>;
  metadata: {
    isSalvageable?: boolean; // Decision: Story 4.6 - determines if component can be recovered during scrap
    isReusable?: boolean; // Existing field that can indicate salvageability
  };
  isActive: boolean;
}
```

## Database Schema

**Straps Table** [Source: architecture/database-schema.md]
- `status` column uses `strap_status` enum which includes 'Scrapped'
- `scrapped_at` TIMESTAMPTZ column for tracking when scrap occurred
- `scrap_reason` TEXT column for storing why the strap was scrapped
- Indexes exist on `status` for efficient querying

**PCBs Table** [Source: architecture/database-schema.md]
- `status` column includes 'Salvaged' status for reused PCBs
- `history` JSONB column stores array of PCBHistoryEntry objects
- `current_strap_id` should be set to NULL when salvaged
- Index on `status` including 'Salvaged' for available PCB queries

**Inventory Adjustments Table** [Source: architecture/database-schema.md]
- `adjustment_type` enum includes 'Increment' for salvaged components
- `related_strap_id` VARCHAR(50) references the scrapped strap
- `reason` TEXT field explains the adjustment
- Indexed on `related_strap_id` for audit trail queries

## API Specifications

**Scrap Endpoint** [Source: architecture/api-specification.md]
```
POST /straps/{uid}/scrap
Request Body:
{
  reason: string,
  salvagePCB: boolean,
  salvageComponents?: string[], // array of component IDs to recover
  notes?: string
}
Response: 200 OK
```

No specific bulk scrap or unscrap endpoints are defined in the API spec, but they follow REST conventions:
- `POST /straps/bulk-scrap` for batch operations
- `POST /straps/{uid}/unscrap` for reversal

## Component Recovery Logic

**Salvageability Determination** [Decision: Story 4.6]

Components can be salvaged during scrap operations based on the following rules:

1. **PCBs (Always Salvageable)**:
   - PCBs are always salvageable unless test_status = 'Fail'
   - Salvaged PCBs should have status set to 'Salvaged'
   - PCB history must record the scrap operation and salvage

2. **Other Components (Conditional)**:
   - Check component.metadata.isSalvageable flag
   - If flag is not set, check component.metadata.isReusable as fallback
   - Only components with category.type in ['Enclosure', 'Fiber'] are candidates for salvage
   - Materials and consumables (category.type = 'Material') are never salvageable

3. **Component Recovery Workflow**:
   ```typescript
   function isComponentSalvageable(component: Component, strap: Strap): boolean {
     // PCBs are handled separately - this is for other components
     if (component.category.type === 'PCB') return false;

     // Materials are never salvageable
     if (component.category.type === 'Material') return false;

     // Check explicit salvageable flag first
     if (component.metadata?.isSalvageable !== undefined) {
       return component.metadata.isSalvageable;
     }

     // Fallback to reusable flag for backwards compatibility
     if (component.metadata?.isReusable !== undefined) {
       return component.metadata.isReusable;
     }

     // Default: Enclosures and Fibers are salvageable by default
     return ['Enclosure', 'Fiber'].includes(component.category.type);
   }
   ```

4. **Inventory Adjustment for Salvaged Components**:
   - Create InventoryAdjustment with adjustmentType = 'Increment'
   - Set reason = 'Salvaged from scrapped strap {uid}'
   - Set relatedStrapId = scrapped strap UID
   - Update component.currentStock += salvaged quantity

5. **User Selection in UI**:
   - Display checkboxes for all salvageable components
   - PCB salvage is a separate prominent checkbox
   - Other components grouped by category
   - Default: PCB checked if present, others unchecked
   - Show component name, SKU, and quantity being salvaged

## Backend Service Architecture

**Service Layer Pattern** [Source: architecture/backend-architecture.md#Service Architecture]
- Controllers handle HTTP requests and validation
- Services contain business logic and orchestrate transactions
- Repositories handle database operations
- All complex operations must use database transactions for ACID compliance

**Transaction Pattern** [Source: architecture/backend-architecture.md#Database Architecture]
```typescript
async scrapStrap(uid: string, options: ScrapOptions, userId: string) {
  return await this.prisma.$transaction(async (tx) => {
    // Get strap with lock
    const strap = await this.strapRepository.findByIdForUpdate(uid, tx);

    // Update strap status
    // Salvage PCB if requested
    // Update inventory adjustments
    // Record history

    return updatedStrap;
  });
}
```

**Repository Pattern** [Source: architecture/backend-architecture.md#Data Access Layer]
- Extend `BaseRepository<Strap>` for strap operations
- Use `findByIdForUpdate()` for row-level locking in transactions
- All repository methods accept optional transaction client parameter

## Frontend Component Architecture

**Component Location** [Source: architecture/frontend-architecture.md#Component Organization]
- Scrap dialog component: `apps/web/src/components/strap/ScrapStrapDialog.tsx`
- Integrate into existing kanban components: `apps/web/src/components/kanban/`

**State Management** [Source: architecture/frontend-architecture.md#State Management Architecture]
- Use Zustand store for kanban state management
- Implement optimistic updates for immediate UI feedback
- Use immer middleware for immutable state updates with mutable syntax
- Subscribe to WebSocket events for real-time updates from other users

**Form Handling** [Source: architecture/tech-stack.md]
- Use React Hook Form (v7.48+) for form state management
- Use Zod schemas for validation shared with backend
- Implement proper error handling and user feedback

## UI/UX Design Guidance

**ScrapStrapDialog Component** [Decision: Story 4.6]

**Dialog Specifications**:
- Modal dialog, medium size (max-width: 600px)
- Title: "Scrap Strap {uid}"
- Destructive action styling (warning colors)
- Two-step interaction: Form → Confirmation

**Form Layout (Step 1 - Scrap Details)**:

```
┌─────────────────────────────────────────────┐
│  Scrap Strap STR-2024-001               [X] │
├─────────────────────────────────────────────┤
│                                             │
│  Scrap Reason *                             │
│  [Dropdown: Select reason... ▼]             │
│                                             │
│  Component Recovery                         │
│  ┌─────────────────────────────────────┐   │
│  │ ☑ Salvage PCB (Serial: 000123)     │   │
│  │                                     │   │
│  │ Other Components:                  │   │
│  │ ☐ Enclosure - Blue Housing (1x)   │   │
│  │ ☐ Fiber Cable - 10m (1x)          │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  Additional Notes (Optional)                │
│  [Text area for notes...]                   │
│                                             │
│              [Cancel]  [Continue →]         │
└─────────────────────────────────────────────┘
```

**Confirmation View (Step 2)**:

```
┌─────────────────────────────────────────────┐
│  Confirm Scrap Operation                [X] │
├─────────────────────────────────────────────┤
│                                             │
│  ⚠️  This action will scrap the strap:      │
│                                             │
│  Strap UID: STR-2024-001                    │
│  Reason: Assembly Error                     │
│  Salvaging: PCB (Serial 000123)             │
│             Blue Housing Enclosure          │
│                                             │
│  This action cannot be undone after 24h.   │
│                                             │
│              [← Back]  [Scrap Strap]        │
└─────────────────────────────────────────────┘
```

**Form Field Specifications**:

1. **Scrap Reason Dropdown**:
   - Required field (marked with *)
   - Options from ScrapReason enum with friendly labels:
     - "Defective Component"
     - "Assembly Error"
     - "Quality Failure"
     - "Damaged"
     - "Incorrect Parts"
     - "Fiber Issue"
     - "PCB Failure"
     - "Other"
   - Validation: Must select a reason

2. **PCB Salvage Checkbox**:
   - Only shown if strap has a PCB assigned
   - Label includes PCB serial number
   - Checked by default
   - Prominent styling (larger, bold text)

3. **Component Recovery Checkboxes**:
   - Grouped in scrollable container if > 5 components
   - Each checkbox shows: Component name - description (quantity)
   - Only show salvageable components (per Component Recovery Logic)
   - Unchecked by default
   - Grouped by category (Enclosures, Fibers, etc.)

4. **Notes Field**:
   - Optional text area
   - Placeholder: "Add any additional details about this scrap..."
   - Max length: 500 characters
   - Character counter shown

**Bulk Scrap UI Integration** [Decision: Story 4.6]

**Kanban Board Multi-Select Mode**:
- Add "Bulk Actions" button to kanban toolbar
- Clicking enables multi-select mode
- Strap cards show checkboxes in top-right corner
- Selected cards highlight with border
- Floating action bar appears at bottom:
  ```
  ┌─────────────────────────────────────────────┐
  │  3 straps selected    [Clear] [Scrap All]   │
  └─────────────────────────────────────────────┘
  ```
- "Scrap All" opens bulk scrap dialog

**Bulk Scrap Dialog**:
- Similar to single scrap dialog
- Title: "Bulk Scrap ({count} straps)"
- Shows list of strap UIDs being scrapped
- Single reason applies to all
- Option to salvage PCBs from all straps (if applicable)
- No component recovery checkboxes (too complex for bulk)
- Confirmation step shows all affected straps

**Scrap Reversal UI** [Decision: Story 4.6]

**Undo Scrap Button**:
- Location: On scrapped strap card in kanban "Scrapped" column
- Only visible if within reversal time window
- Small, secondary button with undo icon
- Label: "Undo Scrap"
- Shows time remaining: "Undo available for 23h 45m"

**Reversal Confirmation Dialog**:
```
┌─────────────────────────────────────────────┐
│  Undo Scrap Operation                   [X] │
├─────────────────────────────────────────────┤
│                                             │
│  Restore strap STR-2024-001?                │
│                                             │
│  This will:                                 │
│  • Restore strap to previous status        │
│  • Return salvaged components to strap     │
│  • Adjust inventory accordingly            │
│                                             │
│  Note: PCB must be manually re-assigned    │
│  if it was salvaged.                        │
│                                             │
│              [Cancel]  [Restore Strap]      │
└─────────────────────────────────────────────┘
```

**Interaction Patterns**:
- Form validation shows inline errors
- Submit button disabled until required fields complete
- Loading state during API call with spinner
- Success: Close dialog, show toast notification, optimistic UI update
- Error: Show error message in dialog, keep dialog open
- Keyboard navigation: Tab through fields, Enter to submit, Escape to cancel

## WebSocket Events

**Real-time Updates** [Source: architecture/backend-architecture.md#Controller Template]

All scrap operations should broadcast WebSocket events to the workflow room for real-time updates:

**1. Single Scrap Event**
```typescript
this.wsManager.broadcastToRoom(`workflow-${strap.workflowId}`, {
  type: 'strap.scrapped',
  data: {
    uid: strap.uid,
    scrapReason: reason,
    scrappedAt: strap.scrappedAt,
    salvagePCB: salvagePCB,
    salvageComponents: salvageComponentIds, // array of component IDs salvaged
    performedBy: userId
  }
});
```

**2. Bulk Scrap Event**
```typescript
this.wsManager.broadcastToRoom(`workflow-${workflowId}`, {
  type: 'strap.bulk-scrapped',
  data: {
    results: [
      {
        uid: string,
        success: boolean,
        scrapReason?: string,
        salvagePCB?: boolean,
        error?: string
      }
    ],
    totalCount: number,
    successCount: number,
    failureCount: number,
    performedBy: userId
  }
});
```

**3. Scrap Reversal Event**
```typescript
this.wsManager.broadcastToRoom(`workflow-${strap.workflowId}`, {
  type: 'strap.unscrapped',
  data: {
    uid: strap.uid,
    restoredStatus: strap.status, // the status it was reverted to
    restoredStepIndex: strap.currentStepIndex,
    performedBy: userId
  }
});
```

**Frontend Event Handling**:
- Listen for all three event types in kanban WebSocket handler
- Update kanban store immediately on receiving events
- Show toast notifications for operations performed by other users
- For bulk operations, show summary notification with success/failure counts

## Authorization Requirements

**Role-Based Access** [Source: architecture/backend-architecture.md#Middleware/Guards]
- Only 'Engineer' and 'Admin' roles can perform scrap operations
- Use `authorize(['Engineer', 'Admin'])` middleware on scrap endpoints
- Frontend should hide scrap UI elements for unauthorized users

## File Locations

**Backend Files** [Source: architecture/unified-project-structure.md]
- Service: `apps/api/src/services/strap.service.ts` (extend existing)
- Controller: `apps/api/src/controllers/strap.controller.ts` (add methods)
- Routes: `apps/api/src/routes/strap.routes.ts` (add endpoints)
- Schemas: `apps/api/src/schemas/strap.schema.ts` (add scrap validation)

**Frontend Files** [Source: architecture/unified-project-structure.md]
- Component: `apps/web/src/components/strap/ScrapStrapDialog.tsx` (new)
- Service: `apps/web/src/services/api/strapService.ts` (add scrap methods)
- Store: `apps/web/src/stores/kanbanStore.ts` (add scrap actions)

**Shared Types** [Source: architecture/coding-standards.md#Critical Fullstack Rules]
- Define scrap-related types in `packages/shared/src/types/strap.ts`
- Share Zod validation schemas between frontend and backend

## Testing Requirements

**Backend Tests** [Source: architecture/testing-strategy.md]
- Unit tests: `apps/api/tests/unit/services/strap.service.test.ts`
- Integration tests: `apps/api/tests/integration/api/strap.test.ts`
- Use Jest (v29.7+) as testing framework
- Mock database calls in unit tests
- Use test database for integration tests

**Frontend Tests** [Source: architecture/testing-strategy.md]
- Unit tests: `apps/web/tests/unit/components/strap/ScrapStrapDialog.test.tsx`
- Integration tests: `apps/web/tests/integration/scrap-workflow.test.ts`
- Use Vitest (v1.2+) as testing framework
- Mock API calls and WebSocket connections

## Technical Constraints & Configuration

**Environment Variables** [Decision: Story 4.6]

Add the following environment variables to `.env`:

```bash
# Scrap Reversal Time Window (in hours)
# Recommended default: 24 hours
# After this time, scrap operations cannot be reversed
SCRAP_REVERSAL_WINDOW_HOURS=24

# Maximum number of straps that can be scrapped in a single bulk operation
# Recommended default: 50 straps
# Prevents database overload and ensures reasonable transaction times
MAX_BULK_SCRAP_OPERATIONS=50
```

**Scrap Reversal Time Window**
- Configuration: `SCRAP_REVERSAL_WINDOW_HOURS` environment variable
- Default: 24 hours (if not set)
- Validation logic in service layer:
  ```typescript
  const reversalWindowHours = parseInt(process.env.SCRAP_REVERSAL_WINDOW_HOURS || '24', 10);
  const scrappedAt = new Date(strap.scrappedAt);
  const now = new Date();
  const hoursSinceScrapped = (now.getTime() - scrappedAt.getTime()) / (1000 * 60 * 60);

  if (hoursSinceScrapped > reversalWindowHours) {
    throw new BadRequestError(`Scrap reversal window of ${reversalWindowHours} hours has elapsed`);
  }
  ```
- Validate time window server-side only (not client-side for security)
- Frontend should hide "Undo Scrap" button when window expires

**Salvageable Components**
- Configuration: Component metadata flags (see Component Recovery Logic section)
- PCBs are always salvageable (unless test_status = 'Fail')
- Other components determined by metadata.isSalvageable or metadata.isReusable
- Default salvageable categories: Enclosure, Fiber
- Never salvageable: Material (consumables)

**Bulk Operation Limits**
- Configuration: `MAX_BULK_SCRAP_OPERATIONS` environment variable
- Default: 50 straps (if not set)
- Validation in controller layer:
  ```typescript
  const maxBulkOps = parseInt(process.env.MAX_BULK_SCRAP_OPERATIONS || '50', 10);
  if (strapUids.length > maxBulkOps) {
    throw new BadRequestError(`Bulk scrap limited to ${maxBulkOps} straps per operation`);
  }
  ```
- Return detailed results for each strap in bulk operation
- Use database transaction to ensure atomicity (all succeed or all rollback)
- For larger batches, frontend should chunk requests

## Project Structure Alignment

All file paths and component locations align with the defined project structure in `docs/architecture/unified-project-structure.md`. No structural conflicts detected.

---
