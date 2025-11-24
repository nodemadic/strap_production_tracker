# Tasks / Subtasks

### Backend Tasks

- [ ] **Task 1: Create Strap Search Endpoint** (AC: 1, 2, 3, 5)
  - [ ] Add GET /api/v1/straps/search endpoint in strap.routes.ts
  - [ ] Create strap-search.controller.ts with search handler
  - [ ] Create strap-search.service.ts for search logic
  - [ ] Implement component-based filtering logic (multi-component combinations)
  - [ ] Support search across completed and in-production straps
  - [ ] Return strap details with component list
  - [ ] Implement pagination (page, limit parameters)
  - [ ] Add performance optimization (indexed queries, < 1 second for 10k records)
  - [ ] **🛑 BREAKPOINT: Request approval before proceeding with tests**
  - [ ] Write unit tests for search service
  - [ ] Write integration tests for search endpoint

- [ ] **Task 2: Create Inline Update Endpoint** (AC: 1, 2, 3, 4)
  - [ ] Add PATCH /api/v1/straps/:uid/inline-update endpoint in strap.routes.ts
  - [ ] Create handler in strap-search.controller.ts
  - [ ] Add inline update logic in strap-search.service.ts
  - [ ] Implement component modification with compatibility validation
  - [ ] Add optimistic concurrency control (version field or timestamp)
  - [ ] Return conflict error (409) if strap modified by another user
  - [ ] Track changes in audit_logs table
  - [ ] **🛑 BREAKPOINT: Request approval before proceeding with tests**
  - [ ] Write unit tests for inline update service
  - [ ] Write integration tests for inline update endpoint

- [ ] **Task 3: Create Bulk Edit Endpoint** (AC: 5, 6)
  - [ ] Add POST /api/v1/straps/bulk-edit endpoint in strap.routes.ts
  - [ ] Create handler in strap-search.controller.ts
  - [ ] Implement bulk update logic in strap-search.service.ts using transactions
  - [ ] Support multiple strap UIDs in request body
  - [ ] Apply same edit operation to all selected straps
  - [ ] Validate each strap before applying changes
  - [ ] Return partial success results (which succeeded, which failed)
  - [ ] Track bulk changes in audit_logs table
  - [ ] **🛑 BREAKPOINT: Request approval before proceeding with tests**
  - [ ] Write unit tests for bulk edit service
  - [ ] Write integration tests for bulk edit endpoint

- [ ] **Task 4: Create Change History Endpoint** (AC: 6)
  - [ ] Add GET /api/v1/straps/:uid/audit-history endpoint in strap.routes.ts
  - [ ] Create handler in strap-search.controller.ts
  - [ ] Query audit_logs table for strap changes
  - [ ] Return change history with user, timestamp, and changes
  - [ ] **🛑 BREAKPOINT: Request approval before proceeding with tests**
  - [ ] Write unit tests for audit history retrieval
  - [ ] Write integration tests for audit history endpoint

### Frontend Tasks

- [ ] **Task 5: Create Search Results Page** (AC: 1, 3)
  - [ ] Create apps/web/src/pages/Search/SearchResultsPage.tsx
  - [ ] Implement search form with component filters (multi-select)
  - [ ] Add DataGrid to display search results
  - [ ] Integrate with search endpoint via strapService
  - [ ] Add pagination controls
  - [ ] Implement loading and error states
  - [ ] **🛑 BREAKPOINT: Request approval to proceed with manual testing**
  - [ ] **MANUAL TEST:** Verify search form renders with component filter dropdowns
  - [ ] **MANUAL TEST:** Verify search returns results matching filters
  - [ ] **MANUAL TEST:** Verify pagination controls work correctly
  - [ ] **MANUAL TEST:** Verify loading spinner displays during search
  - [ ] **MANUAL TEST:** Verify error message displays on search failure

- [ ] **Task 6: Add Inline Editing to DataGrid** (AC: 1, 2, 3, 4)
  - [ ] Enable row editing mode in DataGrid (processRowUpdate)
  - [ ] Add editable fields for component modifications
  - [ ] Implement compatibility validation on component change
  - [ ] Add optimistic UI updates on save
  - [ ] Handle conflict errors (409) with user notification
  - [ ] Show validation errors inline
  - [ ] Add cancel button to revert changes
  - [ ] **🛑 BREAKPOINT: Request approval to proceed with manual testing**
  - [ ] **MANUAL TEST:** Click edit icon on a row, verify row enters edit mode
  - [ ] **MANUAL TEST:** Modify a component, verify compatibility validation fires
  - [ ] **MANUAL TEST:** Save valid change, verify optimistic UI update occurs
  - [ ] **MANUAL TEST:** Cancel edit, verify changes are reverted
  - [ ] **MANUAL TEST:** Save with concurrent conflict, verify 409 error notification displays
  - [ ] **MANUAL TEST:** Enter invalid data, verify inline validation error shows

- [ ] **Task 7: Implement Bulk Edit Operations** (AC: 5, 6)
  - [ ] Add row selection to DataGrid (checkboxSelection)
  - [ ] Create bulk edit toolbar with actions
  - [ ] Create BulkEditDialog component for batch changes
  - [ ] Integrate with bulk edit endpoint
  - [ ] Show progress indicator during bulk operation
  - [ ] Display partial success/failure results
  - [ ] **🛑 BREAKPOINT: Request approval to proceed with manual testing**
  - [ ] **MANUAL TEST:** Select multiple rows, verify checkboxes work
  - [ ] **MANUAL TEST:** Click "Bulk Edit" button, verify dialog opens
  - [ ] **MANUAL TEST:** Apply bulk change, verify progress indicator shows
  - [ ] **MANUAL TEST:** Verify partial success results display correctly (both succeeded and failed items)
  - [ ] **MANUAL TEST:** Verify grid updates with successful changes

- [ ] **Task 8: Add Session-based Undo** (AC: 7)
  - [ ] Create undo stack in component state
  - [ ] Track each edit operation with rollback data
  - [ ] Add undo button to toolbar
  - [ ] Implement undo logic (call update endpoint with previous values)
  - [ ] Clear undo stack on page navigation
  - [ ] Show undo notification after successful edit
  - [ ] **🛑 BREAKPOINT: Request approval to proceed with manual testing**
  - [ ] **MANUAL TEST:** Make an edit, verify undo button becomes enabled
  - [ ] **MANUAL TEST:** Click undo, verify change is reverted in grid and database
  - [ ] **MANUAL TEST:** Make multiple edits, verify undo works in reverse order
  - [ ] **MANUAL TEST:** Navigate away and back, verify undo stack is cleared
  - [ ] **MANUAL TEST:** Verify undo notification displays after successful edit

- [ ] **Task 9: Add Change History View** (AC: 6)
  - [ ] Create ChangeHistoryDialog component
  - [ ] Add "View History" button to row actions
  - [ ] Integrate with audit history endpoint
  - [ ] Display change timeline with user and timestamp
  - [ ] Show before/after values for each change
  - [ ] **🛑 BREAKPOINT: Request approval to proceed with manual testing**
  - [ ] **MANUAL TEST:** Click "View History" button, verify dialog opens
  - [ ] **MANUAL TEST:** Verify timeline displays all changes in chronological order
  - [ ] **MANUAL TEST:** Verify each entry shows user name, timestamp, and changes
  - [ ] **MANUAL TEST:** Verify before/after values are clearly displayed
  - [ ] **MANUAL TEST:** Close dialog, verify it dismisses properly

### Shared Tasks

- [ ] **Task 10: Update Shared Types and Schemas** (AC: 2, 4, 5)
  - [ ] **🛑 BREAKPOINT: Request approval before creating shared types**
  - [ ] Add SearchQuery type in packages/shared/src/types/strap.ts
  - [ ] Add InlineUpdateRequest type
  - [ ] Add BulkEditRequest type
  - [ ] Add ConflictError type
  - [ ] Add AuditHistoryEntry type
  - [ ] Create Zod schemas in packages/shared/src/schemas/strap.schema.ts
  - [ ] Export types and schemas
  - [ ] **🛑 BREAKPOINT: Request approval after shared types are complete**
