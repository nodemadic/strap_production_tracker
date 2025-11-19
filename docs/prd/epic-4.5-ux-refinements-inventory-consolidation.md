# Epic 4.5: UX Refinements & Inventory Consolidation - Brownfield Enhancement

**Goal:** Streamline the user interface by consolidating inventory management into the Components page, enhance the Dashboard with completed inventory visibility, add prototype size tracking for conditional component consumption, enable manual kanban entry, and improve Production page metrics visibility.

## Epic Description

**Existing System Context:**

- Current relevant functionality: System has separate Inventory and Components pages with overlapping functionality; Dashboard exists but doesn't show completed inventory; Production page exists but lacks planning bucket visibility; Prototypes lack size attributes affecting component consumption tracking
- Technology stack: React 18.2+ with TypeScript, Material-UI 5.15+, Express backend, PostgreSQL with Prisma ORM, Zustand state management
- Integration points: Components system (Epic 2), Production Kanban (Epic 4), Workflow engine (Epic 3), Dashboard, existing inventory tracking

**Enhancement Details:**

This epic consolidates and refines existing functionality to improve user experience and data visibility. The Inventory page will be removed with its three key features (Bulk Adjust Inventory, Adjust Inventory, View History) migrated to the Components page, creating a single source of truth for component management. The Dashboard will be enhanced to default to displaying a table of all completed end products (straps that have completed their workflows). Prototypes will gain a size attribute (S/M/L/N/A) to support size-based conditional component consumption in workflows. The kanban board will support manual item creation at the beginning of the workflow. The Production page will be enhanced to show planning bucket counts and in-production counts per workflow, with the planning bucket designed to be populated manually, from standing inventory requirements, and from the order tracking page (future implementation noted for context).

**Integration approach:**
- UI component refactoring and page consolidation (Components page enhancement, Inventory page removal)
- Database schema extension for prototype size attribute
- API endpoint extensions for new data requirements (Dashboard completed inventory, Production metrics)
- Kanban board feature addition (manual entry point)
- All changes maintain existing data integrity and follow established patterns

**Success criteria:**
1. Inventory page removed; all three inventory features functional on Components page
2. Dashboard displays completed end products table by default
3. Prototype size field (S/M/L/N/A) captured and stored
4. Manual kanban entry creates items at workflow start
5. Production page shows planning bucket and in-production counts per workflow
6. No regression in existing inventory tracking, workflow execution, or kanban functionality

## Stories

### Story 4.5.1: Inventory Page Consolidation to Components Page

Migrate all inventory management features from the Inventory page to the Components page and remove the Inventory page, creating a unified component management interface.

**Key Work:**
- Move Bulk Adjust Inventory, Adjust Inventory, and View History features to Components page
- Update navigation to remove Inventory page link
- Maintain all existing inventory adjustment functionality
- Preserve complete adjustment history and audit trail

### Story 4.5.2: Dashboard & Production Page Enhancements

Enhance the Dashboard to display completed inventory by default and improve the Production page to show planning bucket and in-production metrics per workflow.

**Key Work:**
- Add completed end products table to Dashboard as default view
- Show all straps that have completed their workflows
- Add planning bucket count display to Production page (per workflow)
- Add in-production column count display to Production page (per workflow)
- Note: Planning bucket population mechanisms (manual, standing inventory, order tracking) will be implemented separately

### Story 4.5.3: Prototype Size System & Manual Kanban Entry

Add size attribute to prototypes for conditional component consumption and enable manual item creation at the beginning of the kanban workflow.

**Key Work:**
- Add size field to prototype/strap model (S/M/L/N/A)
- Update strap creation forms to capture size
- Enable manual kanban item creation at workflow start
- Size field available for future conditional component consumption rules
- Maintain existing kanban drag-and-drop functionality

## Compatibility Requirements

- [x] Existing APIs remain unchanged (only extensions/additions)
- [x] Database schema changes are backward compatible (additive only - size field nullable)
- [x] UI changes follow existing Material-UI patterns
- [x] Performance impact is minimal (no significant data volume changes)

## Risk Mitigation

**Primary Risk:** Breaking existing inventory tracking during consolidation or losing inventory history data

**Mitigation:**
- Thorough testing of all inventory adjustment workflows before Inventory page removal
- Database migrations maintain all historical data
- Feature flags to enable gradual rollout if needed
- Comprehensive integration tests for inventory operations

**Rollback Plan:**
- Database schema changes are additive (can be rolled back via migration)
- UI changes can be reverted via git
- Inventory page can be temporarily restored if critical issues found
- Size field nullable, so can be ignored if issues arise

## Definition of Done

- [x] All stories completed with acceptance criteria met
- [x] Existing functionality verified through testing
- [x] Integration points working correctly (Components, Dashboard, Production pages, Kanban)
- [x] Documentation updated appropriately (component management, dashboard usage)
- [x] No regression in existing features (inventory tracking, workflow execution, kanban operations)
- [x] All three inventory features (Bulk Adjust, Adjust, View History) functional on Components page
- [x] Dashboard shows completed inventory table
- [x] Prototype size captured and stored
- [x] Manual kanban entry working
- [x] Production page shows workflow metrics (planning bucket + in-production counts)
