# Tasks / Subtasks

## Backend Tasks

- [x] **Task 1: Add Backend Validation Schemas** (AC: 2, 7)
  - [x] Add validation schemas to `apps/api/src/schemas/strap.schema.ts`
    - Add `completeStrapSchema` validation schema with quality check fields (AC: 2)
    - Add `quarantineStrapSchema` validation schema with reason and issue description (AC: 7)
    - Export all new schema types for use in controllers
    - Note: These are backend-only validation schemas used by validation middleware

- [x] **Task 2: Extend Shared Types for Finished Inventory** (AC: 3, 4)
  - [x] Add finished inventory types to `packages/shared/src/types/strap.ts`
    - Add `FinishedStrap` interface with completion metadata
    - Add `StrapCompletionRecord` interface with serial number, components, metrics (AC: 4, 6)
    - Update `StrapStatus` to include 'Complete' state handling (AC: 1)
  - [x] Add completion request types
    - Add `CompleteStrapRequest` type with quality check confirmation (AC: 2)
    - Add `QuarantineStrapRequest` type with reason and issue details (AC: 7)

- [x] **Task 3: Create Finished Inventory Data Model** (AC: 3, 4)
  - [x] Create Prisma schema migration for finished inventory tracking
    - Location: `apps/api/src/prisma/migrations/`
    - Add `finished_straps` table with completion metadata (AC: 3)
    - Fields: strap_uid (FK), completed_at, quality_verified_by, completion_metrics, component_snapshot (AC: 4, 6)
    - Add indexes on completed_at, quality_verified_by for reporting queries
    - Add `is_available_for_orders` boolean field (default: true) (AC: 5)
    - Add `quarantine_reason` and `quarantined_at` fields (AC: 7)
  - [x] Run migration: `npx prisma migrate dev --name add-finished-inventory-tracking`

- [x] **Task 4: Implement Strap Completion Service Methods** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [x] Implement `completeStrap()` method in `strap.service.ts` (AC: 1, 2, 3, 4)
    - Accept strap UID, quality check confirmation, and verified_by user
    - Validate strap is on final workflow step (AC: 1)
    - Require explicit quality check confirmation (AC: 2)
    - Start transaction for atomic operations
    - Mark strap status as 'Complete' and set `completedAt` timestamp (AC: 1)
    - Calculate completion metrics: total duration, step durations, resource usage (AC: 6)
    - Create `FinishedStrap` record in finished_straps table (AC: 3)
    - Record serial number (strap UID), component snapshot, and metrics (AC: 4)
    - Set `is_available_for_orders` to true (AC: 5)
    - If PCB assigned, update PCB status to 'InUse'
    - Commit transaction
    - Return completed strap with metrics
  - [x] Implement `quarantineStrap()` method in `strap.service.ts` (AC: 7)
    - Accept strap UID, quarantine reason, and issue description
    - Can be called from any workflow step
    - Start transaction
    - Mark strap status as 'Complete' but set `quarantine_reason` (AC: 7)
    - Create `FinishedStrap` record with `is_available_for_orders` = false (AC: 7)
    - Record issue details and quarantine timestamp
    - Update PCB status to 'Quarantined' if assigned
    - Commit transaction
    - Return quarantined strap
  - [x] Implement `getFinishedInventory()` method in `strap.service.ts` (AC: 3, 5)
    - Accept filters: date range, product line, available_for_orders
    - Query finished_straps table with joins to straps and workflows
    - Return list of finished straps with metadata
    - Include availability status for order allocation (AC: 5)

- [x] **Task 5: Implement Completion Metrics Calculation** (AC: 6)
  - [x] Create `metrics.service.ts` in `apps/api/src/services/`
    - Implement `calculateCompletionMetrics(strap: Strap)` method
    - Calculate total production duration from startedAt to completedAt
    - Calculate per-step durations from stepHistory
    - Calculate resource consumption totals from inventory adjustments
    - Identify bottleneck steps (longest durations)
    - Return structured metrics object for reporting

- [x] **Task 6: Implement Completion Controller Endpoints** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [x] **Dependencies:** Requires Task 4 (Service Methods) to be completed
  - [x] Add `POST /straps/:uid/complete` endpoint in `strap.controller.ts` (AC: 1, 2, 3, 4)
    - Validate request using `completeStrapSchema`
    - Require quality check confirmation in request body (AC: 2)
    - Call `strapService.completeStrap()`
    - Broadcast WebSocket event `strap.completed` with completion metrics
    - Return completed strap with metrics and availability status
  - [x] Add `POST /straps/:uid/quarantine` endpoint (AC: 7)
    - Validate request using `quarantineStrapSchema`
    - Call `strapService.quarantineStrap()`
    - Broadcast WebSocket event `strap.quarantined`
    - Return quarantined strap
  - [x] Add `GET /straps/finished` endpoint (AC: 3, 5)
    - Support query parameters: startDate, endDate, productLine, availableForOrders
    - Call `strapService.getFinishedInventory()`
    - Return paginated list of finished straps with availability status

- [x] **Task 7: Add Completion Routes** (AC: 1, 2, 3, 7)
  - [x] **Dependencies:** Requires Task 6 (Controller) to be completed
  - [x] Update `apps/api/src/routes/v1/strap.routes.ts`
    - Add `POST /straps/:uid/complete` route with `authenticate` middleware
    - Add `POST /straps/:uid/quarantine` route with `authenticate` middleware
    - Add `GET /straps/finished` route with `authenticate` middleware
    - All routes require authentication

## Frontend Tasks

- [x] **Task 8: Create Completion Shared Types and WebSocket Events** (AC: 1, 2, 3, 6, 7)
  - [x] Add completion types to `packages/shared/src/types/strap.ts`
    - Add `CompleteStrapRequest` type with quality check confirmation (AC: 2)
    - Add `QuarantineStrapRequest` type with reason and issue details (AC: 7)
    - Add `FinishedStrap` interface with completion metadata (AC: 3, 4)
    - Add `CompletionMetrics` interface with duration, resource, and step metrics (AC: 6)
  - [x] Add WebSocket event types to `packages/shared/src/types/kanban.ts`
    - Add `StrapCompletedEvent` interface: type, strapUid, metrics, completedBy, timestamp (AC: 1, 6)
    - Add `StrapQuarantinedEvent` interface: type, strapUid, reason, quarantinedBy, timestamp (AC: 7)
    - Update `KanbanWebSocketEvent` union type to include new event types
  - [x] Add Zod schemas to `packages/shared/src/schemas/strap.schema.ts` (Frontend validation only)
    - Add schemas matching completion and quarantine request types
    - Frontend schemas used for form validation

- [x] **Task 9: Create Completion API Service Methods** (AC: 1, 2, 7)
  - [x] Extend `apps/web/src/services/api/strapService.ts`
    - Add `completeStrap(uid: string, qualityCheckConfirmed: boolean)` method (AC: 1, 2)
    - Add `quarantineStrap(uid: string, reason: string, issueDescription: string)` method (AC: 7)
    - Add `getFinishedInventory(filters)` method (AC: 3)
    - All methods return appropriate promise types

- [x] **Task 10: Update Kanban Store for Completion** (AC: 1, 2, 7)
  - [x] Extend `apps/web/src/stores/kanbanStore.ts`
    - Add `completeStrap(uid: string, qualityCheckConfirmed: boolean)` action (AC: 1, 2)
    - Add `quarantineStrap(uid: string, reason: string, issueDescription: string)` action (AC: 7)
    - Implement optimistic updates for completion actions
    - Remove completed/quarantined straps from kanban columns
    - Add WebSocket event handlers for `strap.completed` and `strap.quarantined` events
    - Update UI when receiving real-time completion events from other users

- [x] **Task 11: Create Quality Check Confirmation Dialog** (AC: 2)
  - [x] Create `apps/web/src/components/kanban/QualityCheckDialog.tsx`
    - Accept strap, open state, onClose, and onConfirm callbacks
    - Use Material-UI Dialog with quality checklist
    - Display quality verification checklist items (based on workflow requirements)
    - Require explicit confirmation checkboxes for critical quality items
    - Show strap details: UID, components, PCB serial (if assigned)
    - Ensure proper ARIA labels (`aria-labelledby` for title, `aria-describedby` for description)
    - Support keyboard navigation (Escape to close, Enter to confirm when all checks passed)
    - Auto-focus on first checklist item when dialog opens
    - Disable "Complete" button until all quality checks confirmed
    - "Complete" button calls onConfirm with quality confirmation
    - "Quarantine" button opens quarantine dialog instead
    - Cancel button calls onClose

- [x] **Task 12: Create Quarantine Dialog Component** (AC: 7)
  - [x] Create `apps/web/src/components/kanban/QuarantineDialog.tsx`
    - Accept strap, open state, onClose, and onSubmit callbacks
    - Use Material-UI Dialog
    - Require quarantine reason selection (dropdown: Quality Issue, Component Defect, PCB Failure, Other)
    - Require detailed issue description (TextField, max 1000 characters, multiline)
    - Show warning about strap becoming unavailable for orders
    - Option to mark PCB for salvage (checkbox)
    - Ensure proper ARIA labels and focus management
    - Support keyboard navigation (Escape to close)
    - Auto-focus on reason field when dialog opens
    - Submit button calls onSubmit with reason and description
    - Cancel button calls onClose

- [x] **Task 13: Create Completion Metrics Display Component** (AC: 6)
  - [x] Create `apps/web/src/components/kanban/CompletionMetricsDialog.tsx`
    - Accept completion metrics, open state, and onClose callback
    - Use Material-UI Dialog
    - Display metrics in organized sections:
      - Total Production Duration (with visual timeline)
      - Per-Step Durations (bar chart or table with color coding)
      - Resource Consumption Summary
      - Bottleneck Analysis (highlight longest steps)
    - Use Material-UI components: Typography, Divider, Table, Chip
    - Include export button for metrics (CSV or PDF)
    - Ensure proper accessibility with ARIA labels
    - Close button calls onClose

- [x] **Task 14: Add Completion Action to Step Action Menu** (AC: 1, 2, 7)
  - [x] Update `apps/web/src/components/kanban/StepActionMenu.tsx` (created in Story 4.4)
    - Add "Complete Production" action visible only on final workflow step (AC: 1)
      - Opens Quality Check Dialog (AC: 2)
      - Calls `kanbanStore.completeStrap()` after quality confirmation
      - Shows Completion Metrics Dialog after successful completion (AC: 6)
    - Add "Quarantine" action visible on any step (AC: 7)
      - Opens Quarantine Dialog
      - Calls `kanbanStore.quarantineStrap()`
    - Handle loading and error states for both actions

- [x] **Task 15: Create Finished Inventory View** (AC: 3, 5)
  - [x] Create `apps/web/src/pages/Inventory/FinishedInventory.tsx`
    - Use Material-UI DataGrid for finished straps list
    - Columns: Strap UID, Product Type, Completed At, Completion Duration, Available for Orders (AC: 5)
    - Filters: Date range, Product line, Available for orders checkbox (AC: 5)
    - Row actions: View Details, View Metrics, Allocate to Order (if available) (AC: 5)
    - Color coding: Green for available, Yellow for allocated, Red for quarantined
    - Export functionality for inventory reports
    - Real-time updates via WebSocket for new completions
    - Ensure proper accessibility with keyboard navigation and ARIA labels

- [x] **Task 16: Update Kanban Card to Show Completion Status** (AC: 1)
  - [x] Update `apps/web/src/components/kanban/KanbanCard.tsx`
    - Show visual indicator when strap is on final step (AC: 1)
    - Display "Ready for Completion" badge
    - Highlight card border for final step straps
    - Show quick action button for completion on final step cards

- [x] **Task 17: Implement Real-time Completion Notifications** (AC: 1, 6, 7)
  - [x] Update WebSocket hook `apps/web/src/hooks/useWebSocket.ts` (if not already present)
    - Handle `strap.completed` event (AC: 1)
    - Handle `strap.quarantined` event (AC: 7)
  - [x] Show toast notifications for completion events
    - Use Material-UI Snackbar for notifications
    - Display: "Strap {UID} completed by {user}" with metrics summary (AC: 6)
    - Display: "Strap {UID} quarantined: {reason}" (AC: 7)
    - Auto-dismiss after 5 seconds
    - Ensure ARIA live region for screen reader announcements

## Testing Tasks

- [ ] **Task 18: Backend Unit Tests for Completion Service** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [x] Create/extend `apps/api/tests/unit/services/strap.service.test.ts`
    - Test `completeStrap()` success on final workflow step (AC: 1)
    - Test `completeStrap()` requires quality check confirmation (AC: 2)
    - Test `completeStrap()` creates finished_straps record (AC: 3)
    - Test `completeStrap()` records serial number and components (AC: 4)
    - Test `completeStrap()` sets availability for orders (AC: 5)
    - Test `completeStrap()` calculates and stores metrics (AC: 6)
    - Test `completeStrap()` fails when not on final step
    - Test `completeStrap()` fails without quality confirmation
    - Test `quarantineStrap()` marks strap as unavailable (AC: 7)
    - Test `quarantineStrap()` updates PCB status to quarantined (AC: 7)
    - Test `quarantineStrap()` can be called from any step (AC: 7)
  - [x] Create `apps/api/tests/unit/services/metrics.service.test.ts`
    - Test `calculateCompletionMetrics()` with various step histories (AC: 6)
    - Test duration calculations are accurate
    - Test bottleneck identification logic

- [ ] **Task 19: Backend Integration Tests for Completion Endpoints** (AC: 1, 2, 3, 7)
  - [x] Create/extend `apps/api/tests/integration/api/strap.test.ts`
    - Test `POST /straps/:uid/complete` endpoint success (AC: 1, 2, 3)
    - Test `POST /straps/:uid/complete` fails without quality confirmation
    - Test `POST /straps/:uid/complete` fails when not on final step
    - Test `POST /straps/:uid/quarantine` endpoint (AC: 7)
    - Test `GET /straps/finished` endpoint with filters (AC: 3, 5)
    - Test WebSocket events are broadcast on completion (AC: 1, 6)
    - Test WebSocket events are broadcast on quarantine (AC: 7)

- [x] **Task 20: Frontend Unit Tests for Completion Components** (AC: 2, 6, 7)
  - [x] Use `@testing-library/react` with accessibility testing via `jest-axe`
  - [x] Create `apps/web/tests/unit/components/kanban/QualityCheckDialog.test.tsx`
    - Test dialog renders with quality checklist (AC: 2)
    - Test "Complete" button disabled until all checks confirmed
    - Test "Quarantine" button opens quarantine dialog
    - Test keyboard navigation (Tab, Enter, Escape)
    - Test ARIA labels present and correct using jest-axe
    - Test focus management (auto-focus on open, restore on close)
  - [x] Create `apps/web/tests/unit/components/kanban/QuarantineDialog.test.tsx`
    - Test dialog requires reason and description (AC: 7)
    - Test salvage PCB option present
    - Test submit validation
    - Test accessibility with jest-axe
  - [x] Create `apps/web/tests/unit/components/kanban/CompletionMetricsDialog.test.tsx`
    - Test metrics display correctly (AC: 6)
    - Test export functionality
    - Test accessibility with jest-axe

- [x] **Task 21: Frontend Unit Tests for Finished Inventory View** (AC: 3, 5)
  - [x] Create `apps/web/tests/unit/pages/Inventory/FinishedInventory.test.tsx`
    - Test DataGrid renders finished straps (AC: 3)
    - Test availability filter works (AC: 5)
    - Test date range filter
    - Test row actions present
    - Test keyboard navigation through grid
    - Test accessibility with jest-axe

- [x] **Task 22: Frontend Unit Tests for Kanban Store Completion Actions** (AC: 1, 5, 7)
  - [x] Create/extend `apps/web/tests/unit/stores/kanbanStore.test.ts`
    - Test `completeStrap()` action removes strap from kanban (AC: 1)
    - Test `quarantineStrap()` action removes strap from kanban (AC: 7)
    - Test WebSocket event handlers update store correctly
    - Test optimistic updates and rollback on error

---
