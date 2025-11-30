# Epic 5: Order Management, Search & Production Enhancements

**Goal:** Implement order entry, allocation, advanced search/filter system for finding straps by component combinations, product line management, workflow versioning, kanban enhancements, and engineer sign-out system for finished inventory. This epic completes the end-to-end production tracking system and enables ongoing operational improvements.

## Story 5.1: Order Entry and Management

As order management staff,
I want to enter and track customer orders,
so that I can manage demand and delivery commitments.

**Acceptance Criteria:**
1. Order entry form captures customer, products, quantities, delivery date
2. Order status workflow: draft, confirmed, allocated, fulfilled, shipped
3. Inventory availability check during order entry
4. Lead time calculation based on current inventory and production
5. Order modification with change history
6. Order cancellation with inventory release
7. Order list with filtering and search capabilities

## Story 5.2: Inventory Allocation to Orders

As order management staff,
I want to allocate finished straps to orders,
so that inventory is reserved for customer delivery.

**Acceptance Criteria:**
1. Allocation interface shows available straps matching order requirements
2. Manual or automatic allocation based on FIFO or priorities
3. Partial allocation for incremental fulfillment
4. Allocation lock prevents double-booking
5. De-allocation capability for order changes
6. Allocation history and audit trail
7. Visual indicators for allocation status

## Story 5.3: Advanced Component Search

As an engineer,
I want to search straps by component combinations,
so that I can find specific builds for analysis or investigation.

**Acceptance Criteria:**
1. Multi-component filter interface (e.g., enclosure type + cladding material)
2. Search covers both completed and in-production straps
3. Results show strap details with component names (not SKUs)
4. Export search results to CSV for analysis
5. Saved search queries for repeated use
6. Search performance under 1 second for 10,000 records
7. Search API endpoint for integration

## Story 5.4: Product Line Management

As an engineer,
I want to create and manage product lines with assigned workflows,
so that I can organize production by product categories with their specific processes.

**Acceptance Criteria:**
1. CRUD operations for product lines (create, read, update, archive)
2. Product line includes: name, code (for UID generation), size option (standard sizes or one-size), description
3. Assign one or more workflows to a product line
4. Product line code used for strap UID generation (e.g., RESP-2024-0001)
5. Standing inventory targets linked to product lines
6. Validation prevents deleting product lines with active workflows or straps
7. Product line list with filtering and search

## Story 5.5: Workflow Versioning and Copying

As an engineer,
I want to update workflows (creating new versions) and copy existing workflows as templates,
so that I can iterate on production processes while preserving historical data.

**Acceptance Criteria:**
1. Updating a published workflow creates a new version (original version preserved)
2. In-progress straps remain on their original workflow version
3. New straps use the latest published workflow version by default
4. Copy workflow functionality creates a new draft from any existing workflow
5. Workflow copy includes all steps, resource consumption rules, and configuration
6. Version history shows all versions of a workflow with change dates
7. Ability to view and compare workflow versions side-by-side

## Story 5.6: Kanban Enhancements

As a technician,
I want improved visual indicators and strap details on the production kanban,
so that I can quickly understand production status and component usage.

**Acceptance Criteria:**
1. Revised color scheme for strap status (normal, blocked, urgent, testing)
2. Color coding configurable or follows consistent design system
3. Click on strap card opens popup/modal showing consumed components
4. Component popup shows component name, quantity consumed, and consumption timestamp
5. Popup distinguishes between consumed vs. pre-allocated components
6. Visual indicator on card when PCB is assigned
7. Keyboard accessibility for popup (Escape to close)

## Story 5.7: Engineer Sign-Out System

As an engineer,
I want to sign out finished straps for testing and sign them back in,
so that I can borrow products temporarily while maintaining accurate inventory availability.

**Acceptance Criteria:**
1. Sign-out action available on completed straps from dashboard/inventory view
2. Sign-out captures: engineer name, reason, expected return date (optional)
3. Signed-out straps are excluded from order allocation
4. Sign-in action returns strap to available inventory
5. Sign-out/sign-in history recorded in strap history log
6. Dashboard shows list of currently signed-out straps with borrower info
7. Filter/search to find signed-out straps by engineer or date range

---

## Story Summary

| Story | Title | Primary User | Status |
|-------|-------|--------------|--------|
| 5.1 | Order Entry and Management | Order Management | Draft |
| 5.2 | Inventory Allocation to Orders | Order Management | Draft |
| 5.3 | Advanced Component Search | Engineer | Draft |
| 5.4 | Product Line Management | Engineer | Draft |
| 5.5 | Workflow Versioning and Copying | Engineer | Draft |
| 5.6 | Kanban Enhancements | Technician | Draft |
| 5.7 | Engineer Sign-Out System | Engineer | Draft |

## Dependencies

- **Story 5.1** depends on: Epic 4 (Production Kanban) for finished inventory
- **Story 5.2** depends on: Story 5.1 (Orders exist to allocate to)
- **Story 5.3** depends on: Epic 2 (Component tracking) and Epic 4 (Strap data)
- **Story 5.4** depends on: Epic 3 (Workflow system)
- **Story 5.5** depends on: Story 5.4 (ProductLine entity) and Epic 3 (Workflow system)
- **Story 5.6** depends on: Epic 4 (Kanban board exists)
- **Story 5.7** depends on: Epic 4 (Finished inventory tracking)

## Change Log

| Date | Description |
|------|-------------|
| 2025-10-16 | Initial epic creation with stories 5.1-5.5 |
| 2025-11-29 | Restructured: Removed 5.4 (Inline Editing) and 5.5 (Order Fulfillment); Added new 5.4 (Product Line Management), 5.5 (Workflow Versioning), 5.6 (Kanban Enhancements), 5.7 (Engineer Sign-Out) |
