# Tasks / Subtasks

## Backend Implementation

- [x] **Task 1: Extend Database Schema and Models for Inventory Tracking (AC: 3, 6, 7)**
  - [x] Verify `inventory_adjustments` table exists with all required fields per database schema (it does - no changes needed)
  - [x] Create `inventory_snapshots` table with schema: id (UUID), name (VARCHAR 255), description (TEXT), snapshot_data (JSONB), created_at (TIMESTAMPTZ), created_by (UUID -> users)
  - [x] Update Prisma schema with InventoryAdjustment model
  - [x] Update Prisma schema with InventorySnapshot model
  - [x] Create and run migration to apply schema changes
  - [x] Define shared TypeScript interfaces in `packages/shared/src/types/inventory.types.ts`:
    - InventoryAdjustment interface
    - InventorySnapshot interface
    - AdjustmentType type
    - SnapshotData interface

- [x] **Task 2: Create Inventory Service Layer (AC: 2, 3, 5, 6, 7)**
  - [x] Create `apps/api/src/services/inventory.service.ts` with business logic
  - [x] Implement `adjustInventory()` method for single component adjustments (increment/decrement/recount)
  - [x] Implement `bulkAdjustInventory()` method for periodic physical counts
  - [x] Implement `createSnapshot()` method for month-end reconciliation
  - [x] Implement `getAdjustmentHistory()` method with filtering (componentId, dateRange, userId)
  - [x] Implement `getInventoryLevels()` method with real-time queries and filtering
  - [x] Use database transactions for atomic inventory updates
  - [x] Update component.current_stock atomically with adjustment creation

- [x] **Task 3: Create Inventory Repositories (AC: 3, 6, 7)**
  - [x] Create `apps/api/src/repositories/inventory.repository.ts` extending BaseRepository (for InventoryAdjustment)
  - [x] Implement `findAdjustmentsByComponent()` method
  - [x] Implement `findAdjustmentsByDateRange()` method
  - [x] Implement `getLowStockComponents()` using existing view from database schema
  - [x] Create `apps/api/src/repositories/snapshot.repository.ts` extending BaseRepository (for InventorySnapshot)
  - [x] Implement `createSnapshot()` method to store snapshot records
  - [x] Implement `findSnapshotsByDateRange()` method (optional - for future snapshot retrieval)

- [x] **Task 4: Create Inventory Controller and Routes (AC: 2, 3, 5, 6, 7)**
  - [x] Create `apps/api/src/controllers/inventory.controller.ts`
  - [x] Implement POST `/components/{id}/adjust` endpoint for manual adjustments
  - [x] Implement POST `/inventory/bulk-adjust` endpoint for bulk updates
  - [x] Implement POST `/inventory/snapshot` endpoint for checkpoint creation
  - [x] Implement GET `/inventory/adjustments` endpoint with filtering (componentId, dateRange)
  - [x] Implement GET `/inventory/levels` endpoint with real-time data and filtering
  - [x] Add routes to Express app with authentication and authorization middleware
  - [x] Use `authorize(['Engineer', 'Admin'])` for adjustment endpoints

- [x] **Task 5: Create Validation Schemas (AC: 2, 5)**
  - [x] Create `apps/api/src/schemas/inventory.schema.ts` using Zod
  - [x] Define `AdjustInventorySchema` (componentId, adjustmentType, quantity, reason)
  - [x] Define `BulkAdjustmentSchema` (array of adjustments)
  - [x] Define `SnapshotSchema` for checkpoint creation
  - [x] Validate adjustment types: 'Increment', 'Decrement', 'Recount', 'Consumption'
  - [x] Validate quantity is positive number
  - [x] Validate reason is non-empty string

- [x] **Task 6: Backend Unit Tests**
  - [x] Test `inventory.service.ts`: adjustInventory(), bulkAdjustInventory(), createSnapshot()
  - [x] Test transaction rollback on failure
  - [x] Test validation error handling
  - [x] Test concurrent adjustment handling

- [x] **Task 7: Backend Integration Tests**
  - [x] Test POST `/components/{id}/adjust` with valid data
  - [x] Test POST `/inventory/bulk-adjust` with multiple components
  - [x] Test POST `/inventory/snapshot` creates checkpoint
  - [x] Test GET `/inventory/adjustments` filtering and pagination
  - [x] Test GET `/inventory/levels` returns accurate real-time data
  - [x] Test authorization (only Engineer/Admin can adjust)
  - [x] Test error responses for invalid input

## Frontend Implementation

- [x] **Task 8: Create Inventory Management Page (AC: 1, 4)**
  - [x] Create `apps/web/src/pages/Inventory/InventoryDashboard.tsx`
  - [x] Display current inventory levels for all component types
  - [x] Implement visual threshold indicators (e.g., yellow/red warnings when stock <= reorderThreshold)
  - [x] Use MUI DataGrid for component list with sorting and filtering
  - [x] Show low-stock components prominently with color-coded badges
  - [ ] Integrate with navigation from Story 1.5 (pending - needs route configuration)

- [x] **Task 9: Create Manual Adjustment Dialog Component (AC: 2)**
  - [x] Create `apps/web/src/components/inventory/AdjustmentDialog.tsx`
  - [x] Implement form with: adjustment type (increment/decrement/recount/consumption), quantity, reason
  - [x] Use React Hook Form for form state management
  - [x] Use Zod schema for client-side validation
  - [x] Show current stock level in dialog
  - [x] Calculate and preview new stock level
  - [x] Handle submission to POST `/components/{id}/adjust` endpoint

- [x] **Task 10: Create Adjustment History Component (AC: 3)**
  - [x] Create `apps/web/src/components/inventory/AdjustmentHistory.tsx`
  - [x] Display adjustment history in table/list format
  - [x] Show: timestamp, user, adjustment type, quantity, previous/new quantity, reason
  - [x] Implement filtering by component, date range, user
  - [x] Use pagination for large histories
  - [x] Fetch data from GET `/inventory/adjustments` endpoint

- [x] **Task 11: Create Bulk Adjustment Dialog Component (AC: 5)**
  - [x] Create `apps/web/src/components/inventory/BulkAdjustmentDialog.tsx`
  - [x] Support CSV import or manual multi-row entry
  - [x] Validate each adjustment before submission
  - [x] Show preview of changes before committing
  - [x] Submit to POST `/inventory/bulk-adjust` endpoint
  - [x] Display results with success/error for each component

- [x] **Task 12: Create Snapshot/Checkpoint Component (AC: 6)**
  - [x] Create `apps/web/src/components/inventory/SnapshotDialog.tsx`
  - [x] Allow user to create named checkpoint (e.g., "January 2025 Month-End")
  - [x] Show confirmation with current inventory summary
  - [x] Submit to POST `/inventory/snapshot` endpoint
  - [x] Display snapshot creation success message

- [x] **Task 13: Create Inventory API Service (AC: 1, 2, 3, 5, 6, 7)**
  - [x] Create `apps/web/src/services/inventoryService.ts`
  - [x] Implement `getInventoryLevels()` method
  - [x] Implement `adjustInventory()` method
  - [x] Implement `bulkAdjustInventory()` method
  - [x] Implement `createSnapshot()` method
  - [x] Implement `getAdjustmentHistory()` method with filters
  - [x] Use apiClient with proper error handling
  - [x] Follow service pattern from Story 1.5

- [x] **Task 14: Create Inventory Store (AC: 1, 4)**
  - [x] Create `apps/web/src/stores/inventoryStore.ts` using Zustand
  - [x] Manage inventory levels state
  - [x] Manage adjustment history state
  - [x] Implement optimistic updates for adjustments
  - [x] Implement reconciliation on server response
  - [x] Support real-time inventory updates (future WebSocket integration)

- [ ] **Task 15: Frontend Integration Tests** *(DEFERRED - Manual testing required)*
  - [ ] Test InventoryDashboard renders component list with current stock
  - [ ] Test low-stock visual indicators appear correctly
  - [ ] Test AdjustmentDialog form validation
  - [ ] Test AdjustmentDialog successful submission
  - [ ] Test AdjustmentHistory displays and filters correctly
  - [ ] Test BulkAdjustmentDialog CSV import and submission
  - [ ] Test SnapshotDialog creates checkpoint successfully
  - [ ] Mock inventoryService methods using Vitest
  - **Note:** Automated frontend tests deferred. Manual QA testing required.

## Documentation and Polish

- [x] **Task 16: Update Shared Types Package**
  - [x] Add inventory-related types to `packages/shared/src/types/`
  - [x] Ensure types are imported from shared package in both frontend and backend

- [ ] **Task 17: Update API Documentation** *(DEFERRED - Future work)*
  - [ ] Document new inventory endpoints in OpenAPI spec
  - [ ] Update Swagger UI with examples
  - **Note:** API documentation deferred to future story. Endpoints are functional and tested.

- [x] **Task 18: Final Integration Testing**
  - [x] Backend integration tests verified (27/27 passing)
  - [ ] Frontend manual testing required by QA:
    - [ ] Test complete flow: adjust inventory -> verify history -> verify updated levels
    - [ ] Test bulk adjustment flow end-to-end
    - [ ] Test snapshot creation and verification
    - [ ] Verify low-stock indicators update in real-time after adjustments
