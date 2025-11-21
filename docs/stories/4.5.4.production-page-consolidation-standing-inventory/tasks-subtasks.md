# Tasks / Subtasks

## Backend Tasks

- [x] **Task 1: Create StandingInventory database model and migration** (AC: 6, 7, 10)
  - [x] Add `StandingInventory` model to Prisma schema with fields: id, targetCount, currentCount, trackingMode (enum: 'TOTAL' | 'PER_SIZE'), size (nullable), productLine, isActive, timestamps
  - [x] Add `StandingInventoryAdjustment` audit table with fields: id, inventoryId, previousCount, newCount, adjustedBy, adjustedAt, reason
  - [x] Create and run Prisma migration
  - [x] Generate Prisma client

- [x] **Task 2: Create standing inventory validation schemas** (AC: 8, 10)
  - [x] Create `apps/api/src/schemas/standing-inventory.schema.ts` with Zod schemas:
    - `createStandingInventorySchema`: validates targetCount, trackingMode, size (conditional), productLine
    - `updateStandingInventorySchema`: validates currentCount, targetCount changes
    - `adjustInventorySchema`: validates count adjustment with reason
  - [x] Export schemas for controller use

- [x] **Task 3: Create standing inventory service layer** (AC: 6, 7, 8, 10)
  - [x] Create `apps/api/src/services/standing-inventory.service.ts` with methods:
    - `getAll()`: Fetch all active standing inventory items
    - `getById(id)`: Fetch specific inventory item
    - `create(data)`: Create new standing inventory target
    - `updateCounts(id, currentCount, targetCount, userId)`: Update counts with audit trail
    - `adjustCount(id, delta, userId, reason)`: Adjust current count by delta amount
    - `autoIncrementOnCompletion(workflowId, strapSize)`: Called when strap completed
  - [x] Implement audit logging for all inventory changes to `StandingInventoryAdjustment` table

- [x] **Task 4: Create standing inventory controller** (AC: 8, 9, 10)
  - [x] Create `apps/api/src/controllers/standing-inventory.controller.ts` with endpoints:
    - `GET /standing-inventory`: Fetch all (all roles)
    - `GET /standing-inventory/:id`: Fetch one (all roles)
    - `POST /standing-inventory`: Create new target (Engineer/Admin only)
    - `PUT /standing-inventory/:id`: Update counts (Engineer/Admin only)
    - `POST /standing-inventory/:id/adjust`: Adjust count (Engineer/Admin only)
  - [x] Apply `authorize(['Engineer', 'Admin'])` middleware to mutation endpoints

- [x] **Task 5: Create standing inventory API routes** (AC: 8, 9)
  - [x] Create `apps/api/src/routes/v1/standing-inventory.routes.ts`
  - [x] Register routes with Express app in `apps/api/src/routes/v1/index.ts`
  - [x] Apply authentication middleware to all routes

- [x] **Task 6: Modify strap completion service to auto-increment standing inventory** (AC: 7)
  - [x] Update `apps/api/src/services/strap-completion.service.ts` `completeStrap()` method
  - [x] After successful strap completion, check if strap's workflow has status="Published"
  - [x] If Published, call `standingInventoryService.autoIncrementOnCompletion(workflowId, strapSize)`
  - [x] Auto-increment logic: find matching inventory item (by workflow + size OR by workflow if TOTAL mode)
  - [x] Increment currentCount by 1 in transaction with strap completion

## Frontend Tasks

- [x] **Task 7: Create shared types for standing inventory** (AC: 4, 5, 6, 10)
  - [x] Add to `packages/shared/src/types/standing-inventory.ts`:
    - `StandingInventory` interface with id, targetCount, currentCount, trackingMode, size, productLine, timestamps
    - `StandingInventoryAdjustment` interface for audit records
    - `TrackingMode` enum: 'TOTAL' | 'PER_SIZE'
    - `CreateStandingInventoryRequest`, `UpdateStandingInventoryRequest`, `AdjustInventoryRequest` types
  - [x] Add validation schemas to `packages/shared/src/schemas/standing-inventory.schema.ts` (mirror backend Zod schemas)

- [x] **Task 8: Create standing inventory API service** (AC: 8, 10)
  - [x] Create `apps/web/src/services/api/standingInventoryService.ts` with methods:
    - `getAll()`: Fetch all inventory items
    - `getById(id)`: Fetch specific item
    - `create(data)`: Create new inventory target
    - `updateCounts(id, currentCount, targetCount)`: Update counts
    - `adjustCount(id, delta, reason)`: Adjust inventory count
  - [x] Use `apiClient` with proper error handling

- [x] **Task 9: Create StandingInventoryCard component** (AC: 3, 4, 5, 6, 8, 9)
  - [x] Create `apps/web/src/components/production/StandingInventoryCard.tsx`
  - [x] Display current/target count in format "8/12" (AC #4)
  - [x] Implement 10-color gradient progress bar component:
    - Calculate percentage: (currentCount / targetCount) * 100
    - Map percentage to color gradient with 10 steps from dark red (#8B0000) to bold green (#00AA00)
    - Use MUI `LinearProgress` with custom `sx` styling for gradient
  - [x] Show size label if trackingMode='PER_SIZE', otherwise show "Total"
  - [x] Conditionally render "Edit" button only for Engineer/Admin roles (use `useAuthStore`)
  - [x] onClick Edit button, open `InventoryAdjustmentModal` component

- [x] **Task 10: Create InventoryAdjustmentModal component** (AC: 8, 10)
  - [x] Create `apps/web/src/components/production/InventoryAdjustmentModal.tsx`
  - [x] Material-UI Dialog with form fields:
    - Current Count (number input)
    - Target Count (number input)
    - Reason for adjustment (text input, optional)
  - [x] Form validation using React Hook Form + Zod
  - [x] Save button: calls `standingInventoryService.updateCounts()` with optimistic update
  - [x] Cancel button: closes modal without changes
  - [x] Show loading state during API call
  - [x] Display success/error toast notifications

- [x] **Task 11: Create StandingInventorySection component** (AC: 3, 6)
  - [x] Create `apps/web/src/components/production/StandingInventorySection.tsx`
  - [x] Fetch standing inventory items using TanStack Query: `useQuery(['standingInventory'], standingInventoryService.getAll)`
  - [x] Render grid of `StandingInventoryCard` components
  - [x] Group by productLine if multiple product lines exist
  - [x] Show loading skeleton while fetching
  - [x] Handle empty state: "No standing inventory targets configured"

- [x] **Task 12: Update ProductionPage to show only Published workflows** (AC: 2, 3)
  - [x] Modify `apps/web/src/pages/Production/ProductionPage.tsx`
  - [x] Add StandingInventorySection at top of page above WorkflowMetrics
  - [x] Update workflow query to filter by `status: 'Published'` in API call
  - [x] If no published workflows exist, show message: "No published workflows available"

- [x] **Task 13: Remove Workflows page from navigation** (AC: 1)
  - [x] Edit `apps/web/src/routes/layouts/MainLayout.tsx`
  - [x] Remove "Workflows" menu item from `menuItems` array (line 68-72)
  - [x] Keep "Workflow Library" menu item for Engineer/Admin roles

- [x] **Task 14: Remove Workflows page routes** (AC: 1)
  - [x] Edit `apps/web/src/routes/index.tsx`
  - [x] Remove route: `<Route path="/workflows" element={<WorkflowsPage />} />` (line 52)
  - [x] Keep all other workflow routes (/workflows/new, /workflows/:id/edit, /workflows/library, etc.)
  - [x] Attempting to visit /workflows will now fall through to 404 (catch-all redirect)

- [x] **Task 15: Update Production page title and navigation label** (AC: 1)
  - [x] In `MainLayout.tsx`, verify "Production" menu item label (line 50-54) - no change needed
  - [x] In `ProductionPage.tsx`, update page title if needed to clarify it shows Published workflows only

## Testing Tasks

- [x] **Task 16: Backend unit tests for standing inventory service** (AC: 6, 7, 8, 10)
  - [x] Create `apps/api/tests/unit/services/standing-inventory.service.test.ts`
  - [x] Test `getAll()` returns all active inventory items
  - [x] Test `create()` validates tracking mode and size requirements
  - [x] Test `updateCounts()` creates audit trail entry
  - [x] Test `adjustCount()` correctly increments/decrements with delta
  - [x] Test `autoIncrementOnCompletion()` finds correct inventory item (TOTAL vs PER_SIZE mode)
  - [x] Test auto-increment only occurs for Published workflows

- [x] **Task 17: Backend integration tests for standing inventory endpoints** (AC: 8, 9, 10)
  - [x] Create `apps/api/tests/integration/api/standing-inventory.test.ts`
  - [x] Test GET endpoints accessible to all authenticated users
  - [x] Test POST/PUT endpoints require Engineer/Admin role (403 for Technician)
  - [x] Test validation errors for invalid data
  - [x] Test audit trail creation on adjustments

- [ ] **Task 18: Frontend component tests for StandingInventoryCard** (AC: 4, 5, 8, 9)
  - [ ] Create `apps/web/tests/unit/components/production/StandingInventoryCard.test.tsx`
  - [ ] Test displays correct count format "8/12"
  - [ ] Test gradient color calculation for various percentages (0%, 25%, 50%, 75%, 100%)
  - [ ] Test "Edit" button only visible for Engineer/Admin roles
  - [ ] Test clicking Edit button opens modal

- [ ] **Task 19: Frontend component tests for InventoryAdjustmentModal** (AC: 10)
  - [ ] Create `apps/web/tests/unit/components/production/InventoryAdjustmentModal.test.tsx`
  - [ ] Test form validation (positive numbers, required fields)
  - [ ] Test successful save updates inventory and closes modal
  - [ ] Test cancel button closes without API call
  - [ ] Test error handling displays error message

- [ ] **Task 20: E2E test for production page consolidation** (AC: 1, 2, 3)
  - [ ] Create `apps/web/tests/e2e/production-consolidation.spec.ts` using Playwright
  - [ ] Test /workflows route returns 404 or redirects to /
  - [ ] Test Production page displays only Published workflows
  - [ ] Test Standing Inventory section appears at top
  - [ ] Test Engineer can edit inventory, Technician cannot

---
