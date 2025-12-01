# Tasks / Subtasks - Story 5.6: Kanban Enhancements

## Task 1: Implement Backend API Endpoint (AC: 4)

**CRITICAL:** This endpoint does NOT exist and must be created first.

- [ ] 1.1 Add `getStrapComponents(uid: string)` service method to `apps/api/src/services/strap.service.ts`
  - [ ] 1.1.1 Implement Prisma query to fetch strap with workflow, components, and PCB data
  - [ ] 1.1.2 Throw `STRAP_NOT_FOUND` error if strap doesn't exist
  - [ ] 1.1.3 Separate components into consumed (consumedAt !== null) and pre-allocated (consumedAt === null)
  - [ ] 1.1.4 Derive step names by matching componentId to workflow step requiredComponents
  - [ ] 1.1.5 Format response as StrapComponentsResponse type
- [ ] 1.2 Add `getStrapComponentsHandler` controller method to `apps/api/src/controllers/strap.controller.ts`
  - [ ] 1.2.1 Extract uid from req.params
  - [ ] 1.2.2 Call strapService.getStrapComponents(uid)
  - [ ] 1.2.3 Return 200 OK with component data
  - [ ] 1.2.4 Pass errors to next() for error middleware
- [ ] 1.3 Add route definition to `apps/api/src/routes/v1/strap.routes.ts`
  - [ ] 1.3.1 Add GET /:uid/components route BEFORE /:uid/move to avoid path conflicts
  - [ ] 1.3.2 Apply authenticate middleware
  - [ ] 1.3.3 Apply authorize middleware (all roles: Technician, Engineer, OrderManagement, Admin)
  - [ ] 1.3.4 Import and use getStrapComponentsHandler
- [ ] 1.4 Add integration tests to `apps/api/tests/integration/api/strap.test.ts`
  - [ ] 1.4.1 Test happy path (strap with consumed and pre-allocated components)
  - [ ] 1.4.2 Test 404 STRAP_NOT_FOUND for non-existent strap
  - [ ] 1.4.3 Test authorization (all roles should have access)
  - [ ] 1.4.4 Test strap without PCB (pcb field should be null/undefined)
  - [ ] 1.4.5 Verify all tests pass before proceeding

## Task 2: Add Component Types to Shared Package (AC: 4)

- [ ] 2.1 Add `StrapComponentsResponse` interface to `packages/shared/src/types/strap.ts`
- [ ] 2.2 Add `ConsumedComponent` interface to `packages/shared/src/types/strap.ts`
- [ ] 2.3 Add `PreAllocatedComponent` interface to `packages/shared/src/types/strap.ts`
- [ ] 2.4 Export new types from `packages/shared/src/types/index.ts`
  - [ ] 2.4.1 Add: `export type { StrapComponentsResponse, ConsumedComponent, PreAllocatedComponent } from './strap';`
- [ ] 2.5 Rebuild shared package: `pnpm --filter @strap-tracker/shared build`
- [ ] 2.6 Verify types are importable: `import type { StrapComponentsResponse } from '@shared/types';`

## Task 3: Add strapService.getComponents Method (AC: 3, 4)

- [ ] 3.1 Add `getComponents(uid: string)` method to `apps/web/src/services/api/strapService.ts`
- [ ] 3.2 Implement API call to GET /api/v1/straps/:uid/components
- [ ] 3.3 Use StrapComponentsResponse type for return value
- [ ] 3.4 Handle errors appropriately (404, network errors)

## Task 4: Create StatusColorConfig Utility (AC: 1, 2)

- [ ] 4.1 Create `apps/web/src/theme/statusColors.ts` file
- [ ] 4.2 Define color constants for each status using hex codes from dev notes
  - [ ] 4.2.1 Queued: bg #f1f5f9, border #94a3b8
  - [ ] 4.2.2 InProgress: bg #e0e7ff, border #6366f1
  - [ ] 4.2.3 Blocked: bg #fef3c7, border #f59e0b
  - [ ] 4.2.4 Testing: bg #ede9fe, border #8b5cf6
  - [ ] 4.2.5 Urgent: bg #fee2e2, border #ef4444
  - [ ] 4.2.6 Complete: bg #d1fae5, border #10b981
  - [ ] 4.2.7 Scrapped: bg #fee2e2, border #ef4444
- [ ] 4.3 Export `getStatusColors(status: StrapStatus)` function returning { background, border }
- [ ] 4.4 Export `getPriorityColors(priority: StrapPriority)` function for priority badges

## Task 5: Refactor StrapCard Color Scheme (AC: 1, 2, 6)

- [ ] 5.1 Import StatusColorConfig into `apps/web/src/components/kanban/StrapCard.tsx`
- [ ] 5.2 Refactor `getStatusColor` function to prioritize status first, not priority
- [ ] 5.3 Apply status colors from StatusColorConfig to card background/border
- [ ] 5.4 Move priority to badge/chip indicator only (not card background)
- [ ] 5.5 Add Testing status styling (currently missing from implementation)
- [ ] 5.6 Ensure PCB indicator styling is consistent with design
- [ ] 5.7 Verify no regression in existing color logic

## Task 6: Create StrapComponentPopup Component (AC: 3, 4, 5, 7)

- [ ] 6.1 Create `apps/web/src/components/kanban/StrapComponentPopup.tsx`
- [ ] 6.2 Accept props: open, onClose, strapUid
- [ ] 6.3 Use TanStack Query to fetch component data using strapService.getComponents
- [ ] 6.4 Implement MUI Dialog with proper props (open, onClose)
- [ ] 6.5 Add loading state (CircularProgress or Skeleton)
- [ ] 6.6 Add error state (display error message)
- [ ] 6.7 Add header section displaying strap UID and workflow name
- [ ] 6.8 Add PCB section (conditionally rendered if pcb exists in response)
- [ ] 6.9 Create Consumed Components section
  - [ ] 6.9.1 Display component name, quantity, step name, consumedAt timestamp
  - [ ] 6.9.2 Use distinctive icon or color (e.g., CheckCircle icon, green accent)
- [ ] 6.10 Create Pre-Allocated Components section
  - [ ] 6.10.1 Display component name, quantity, step name
  - [ ] 6.10.2 Use distinct styling from consumed (e.g., Schedule icon, blue accent)
- [ ] 6.11 Implement keyboard handler: Close popup on Escape key press
- [ ] 6.12 Verify MUI Dialog focus trap is working (focus moves to dialog, returns on close)

## Task 7: Integrate Popup into StrapCard (AC: 3)

- [ ] 7.1 Add useState for popup open/close state in StrapCard: `const [popupOpen, setPopupOpen] = useState(false);`
- [ ] 7.2 Implement handleCardClick function
  - [ ] 7.2.1 Check if isDragging (from useDraggable hook) - return early if true
  - [ ] 7.2.2 Check if click target is interactive element (action menu, buttons) - return early if true
  - [ ] 7.2.3 Set popupOpen to true
- [ ] 7.3 Add onClick handler to Card wrapper element
- [ ] 7.4 Render StrapComponentPopup when popupOpen is true
  - [ ] 7.4.1 Pass open={popupOpen}
  - [ ] 7.4.2 Pass onClose={() => setPopupOpen(false)}
  - [ ] 7.4.3 Pass strapUid={strap.uid}
- [ ] 7.5 Test that drag-drop still works (click vs drag differentiation)
- [ ] 7.6 Test that action menu clicks don't trigger popup

## Task 8: Update KanbanFilters for Color Consistency (AC: 2)

- [ ] 8.1 Review `apps/web/src/components/kanban/KanbanFilters.tsx` for status badges/chips
- [ ] 8.2 Import StatusColorConfig utility
- [ ] 8.3 Apply getStatusColors() to status filter chips/badges
- [ ] 8.4 Ensure border and background colors match kanban cards
- [ ] 8.5 Verify Testing status is included in filters

## Task 9: Manual Testing and Verification (AC: 1-7)

- [ ] 9.1 Manual test color scheme across all kanban statuses
  - [ ] 9.1.1 Queued (slate gray)
  - [ ] 9.1.2 InProgress (indigo)
  - [ ] 9.1.3 Blocked (amber)
  - [ ] 9.1.4 Testing (violet)
  - [ ] 9.1.5 Urgent (red - priority override)
  - [ ] 9.1.6 Complete (emerald green)
- [ ] 9.2 Manual test component popup functionality
  - [ ] 9.2.1 Click strap card → popup opens
  - [ ] 9.2.2 Popup shows correct strap UID and workflow name
  - [ ] 9.2.3 Consumed components display with timestamps
  - [ ] 9.2.4 Pre-allocated components display without timestamps
  - [ ] 9.2.5 PCB section shows when PCB is assigned
  - [ ] 9.2.6 PCB section hidden when no PCB assigned
- [ ] 9.3 Manual test keyboard accessibility
  - [ ] 9.3.1 Escape key closes popup
  - [ ] 9.3.2 Focus returns to card after close
  - [ ] 9.3.3 Tab navigation works within popup
- [ ] 9.4 Manual test drag-drop compatibility
  - [ ] 9.4.1 Drag strap card → no popup opens
  - [ ] 9.4.2 Click strap card → popup opens
  - [ ] 9.4.3 Drag-drop between columns still works
- [ ] 9.5 Manual test action menu interaction
  - [ ] 9.5.1 Click action menu → popup does NOT open
  - [ ] 9.5.2 Action menu functions work normally
- [ ] 9.6 Manual test PCB indicator on card (AC: 6)
  - [ ] 9.6.1 Strap with PCB shows indicator badge/icon
  - [ ] 9.6.2 Strap without PCB has no indicator
- [ ] 9.7 Manual test color consistency (AC: 2)
  - [ ] 9.7.1 Kanban card colors match filter colors
  - [ ] 9.7.2 Status badges use same colors throughout app

## Task 10: Add Workflow Display to StrapCard (AC: 8)

- [ ] 10.1 Modify `apps/web/src/components/kanban/StrapCard.tsx`
  - [ ] 10.1.1 Access workflow name from `strap.workflowSnapshot.name` or via workflow relation
  - [ ] 10.1.2 Add workflow name display below strap UID (smaller font, muted color)
  - [ ] 10.1.3 Truncate long workflow names with ellipsis (max ~20 chars)
  - [ ] 10.1.4 Add tooltip showing full workflow name on hover
- [ ] 10.2 Verify workflow name displays correctly for all straps
- [ ] 10.3 Test responsive behavior (card width variations)

## Task 11: Implement Unmet Order Demand API (AC: 9)

**Backend endpoint to calculate straps needed to fulfill confirmed orders**

- [ ] 11.1 Add `getUnmetOrderDemand()` service method to `apps/api/src/services/order.service.ts`
  - [ ] 11.1.1 Query all orders with status IN ('Confirmed', 'InProduction')
  - [ ] 11.1.2 For each order item, calculate: `needed = quantity - allocatedQuantity`
  - [ ] 11.1.3 Group demand by (productLine, size, workflowId)
  - [ ] 11.1.4 For each group, subtract count of unallocated Complete straps matching criteria
  - [ ] 11.1.5 Return array of { productLineId, size, workflowId, workflowName, demandCount }
  - [ ] 11.1.6 Only include entries where demandCount > 0
- [ ] 11.2 Add `getUnmetOrderDemandHandler` to `apps/api/src/controllers/order.controller.ts`
  - [ ] 11.2.1 Call orderService.getUnmetOrderDemand()
  - [ ] 11.2.2 Return 200 OK with demand array
- [ ] 11.3 Add route to `apps/api/src/routes/v1/order.routes.ts`
  - [ ] 11.3.1 GET /orders/unmet-demand
  - [ ] 11.3.2 Apply authenticate middleware
  - [ ] 11.3.3 Apply authorize middleware (Technician, Engineer, OrderManagement, Admin)
- [ ] 11.4 Add integration tests to `apps/api/tests/integration/api/order.test.ts`
  - [ ] 11.4.1 Test with no orders (returns empty array)
  - [ ] 11.4.2 Test with fully allocated orders (returns empty array)
  - [ ] 11.4.3 Test with partially allocated orders (returns correct demand)
  - [ ] 11.4.4 Test that completed unallocated straps reduce demand count
  - [ ] 11.4.5 Test grouping by productLine + size + workflow

## Task 12: Implement Batch Queue Straps API (AC: 9)

**Backend endpoint to queue multiple straps based on demand**

- [ ] 12.1 Add `batchQueueStraps(items: QueueStrapItem[])` service method to `apps/api/src/services/strap.service.ts`
  - [ ] 12.1.1 Accept array of { productLineId, size, workflowId, count }
  - [ ] 12.1.2 Validate each workflow exists and is Published
  - [ ] 12.1.3 Validate productLine exists and is active
  - [ ] 12.1.4 Create straps in batch using Prisma createMany or transaction
  - [ ] 12.1.5 Generate UIDs using existing UID generation logic
  - [ ] 12.1.6 Set initial status to 'Queued'
  - [ ] 12.1.7 Return array of created strap UIDs
- [ ] 12.2 Add `batchQueueStrapsHandler` to `apps/api/src/controllers/strap.controller.ts`
  - [ ] 12.2.1 Validate request body with Zod schema
  - [ ] 12.2.2 Call strapService.batchQueueStraps()
  - [ ] 12.2.3 Return 201 Created with { createdCount, strapUids }
- [ ] 12.3 Add Zod schema to `apps/api/src/schemas/strap.schema.ts`
  - [ ] 12.3.1 BatchQueueStrapsRequest: array of { productLineId, size, workflowId, count }
  - [ ] 12.3.2 Validate count > 0 and <= 100 (prevent abuse)
- [ ] 12.4 Add route to `apps/api/src/routes/v1/strap.routes.ts`
  - [ ] 12.4.1 POST /straps/batch-queue
  - [ ] 12.4.2 Apply authenticate middleware
  - [ ] 12.4.3 Apply authorize middleware (Technician, Engineer, Admin) - NOT OrderManagement
- [ ] 12.5 Add integration tests
  - [ ] 12.5.1 Test successful batch creation
  - [ ] 12.5.2 Test validation errors (invalid workflowId, invalid productLine)
  - [ ] 12.5.3 Test authorization (OrderManagement should be denied)
  - [ ] 12.5.4 Test count limits (reject > 100 per item)

## Task 13: Add "Add All to Meet Orders" Button to Kanban (AC: 9)

**Frontend implementation of demand-based strap queuing**

- [ ] 13.1 Add types to shared package `packages/shared/src/types/order.ts`
  - [ ] 13.1.1 UnmetDemandItem: { productLineId, productLineName, size, workflowId, workflowName, demandCount }
  - [ ] 13.1.2 BatchQueueRequest: { items: { productLineId, size, workflowId, count }[] }
  - [ ] 13.1.3 BatchQueueResponse: { createdCount, strapUids }
  - [ ] 13.1.4 Export from index.ts and rebuild shared package
- [ ] 13.2 Add API methods to `apps/web/src/services/api/orderService.ts`
  - [ ] 13.2.1 getUnmetOrderDemand(): Promise<UnmetDemandItem[]>
  - [ ] 13.2.2 Add to strapService: batchQueueStraps(request): Promise<BatchQueueResponse>
- [ ] 13.3 Create `apps/web/src/components/kanban/AddToMeetOrdersDialog.tsx`
  - [ ] 13.3.1 Fetch unmet demand on dialog open using TanStack Query
  - [ ] 13.3.2 Display table: Product Line | Size | Workflow | Straps to Queue
  - [ ] 13.3.3 Show total count at bottom
  - [ ] 13.3.4 Allow user to modify counts (optional enhancement)
  - [ ] 13.3.5 Confirm button calls batchQueueStraps API
  - [ ] 13.3.6 Show success/error notification
  - [ ] 13.3.7 Invalidate kanban queries on success to refresh board
- [ ] 13.4 Add button to Kanban page `apps/web/src/pages/Kanban/KanbanPage.tsx`
  - [ ] 13.4.1 Add "Add All to Meet Orders" button in toolbar/header area
  - [ ] 13.4.2 Button opens AddToMeetOrdersDialog
  - [ ] 13.4.3 Disable button if user lacks permission (check role)
  - [ ] 13.4.4 Show badge with total unmet demand count (optional enhancement)
- [ ] 13.5 Manual testing
  - [ ] 13.5.1 Verify button appears for authorized roles
  - [ ] 13.5.2 Verify dialog shows correct demand calculation
  - [ ] 13.5.3 Verify straps are created with correct workflow/size
  - [ ] 13.5.4 Verify kanban board refreshes after creation
  - [ ] 13.5.5 Verify edge case: no unmet demand shows appropriate message

## Task 14: Manual Testing for AC 8-9

- [ ] 14.1 Test workflow display on cards (AC: 8)
  - [ ] 14.1.1 Cards show workflow name
  - [ ] 14.1.2 Long workflow names truncate with tooltip
  - [ ] 14.1.3 Different workflows display distinctly
- [ ] 14.2 Test "Add All to Meet Orders" button (AC: 9)
  - [ ] 14.2.1 Button visible on Kanban page
  - [ ] 14.2.2 Dialog shows demand breakdown by product/size/workflow
  - [ ] 14.2.3 Calculation matches: (ordered - allocated) - unallocated_complete
  - [ ] 14.2.4 Confirm creates correct number of straps
  - [ ] 14.2.5 Created straps appear in Queued column
  - [ ] 14.2.6 Test with no orders (should show "No unmet demand")
  - [ ] 14.2.7 Test with fully allocated orders (should show "No unmet demand")
  - [ ] 14.2.8 Test example scenario: 7 complete, 10 ordered, 5 allocated → queues 5
