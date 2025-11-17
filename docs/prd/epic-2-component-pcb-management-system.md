# Epic 2: Component & PCB Management System

**Goal:** Create the comprehensive component tracking system including PCB serial number management during flashing, real-time inventory with manual adjustments, component compatibility matrix, and the foundation for tracking all physical materials used in production.

## Story 2.1: Component Type Management

As an engineer,
I want to create and manage different component types,
so that I can track all materials used in strap production.

**Acceptance Criteria:**
1. CRUD API endpoints for component types (enclosures, fibers, PCBs, materials)
2. Component creation form captures: name, SKU, description, unit of measure, reorder threshold
3. Component list view with search, filter, and sort capabilities
4. Bulk import functionality for initial component data via CSV
5. Component categories support hierarchical organization (e.g., Enclosures > Version D > D.2)
6. Soft delete preserves historical data while hiding inactive components
7. API validates component data and prevents duplicate SKUs

## Story 2.2: PCB Serial Number Assignment System

As an engineer,
I want to assign serial numbers to PCBs during DFU flashing,
so that each PCB has unique tracking throughout its lifecycle.

**Acceptance Criteria:**
1. PCB flashing interface displays next sequential 6-digit serial number
2. User can accept suggested serial or manually enter different number
3. System validates serial number uniqueness before assignment
4. Serial number format enforced (exactly 6 digits, zero-padded)
5. Bulk serial assignment supported for batch flashing operations
6. PCB creation includes fields for: serial, firmware version, flash date, flashed by
7. API endpoint returns next available serial number instantly

## Story 2.3: Inventory Tracking and Adjustments

As an engineer,
I want to track real-time inventory levels with manual adjustment capability,
so that I can maintain accurate counts even with untracked usage.

**Acceptance Criteria:**
1. Current inventory levels displayed for all component types
2. Manual adjustment interface allows increment/decrement with reason
3. Adjustment history tracked with timestamp, user, amount, and reason
4. Kanban threshold indicators show when reorder needed (visual warnings)
5. Bulk inventory update supported for periodic physical counts
6. Inventory snapshot/checkpoint functionality for month-end reconciliation
7. API provides real-time inventory queries with filtering options

## Story 2.4: Component Compatibility Matrix

As an engineer,
I want to define component compatibility rules,
so that incompatible combinations are prevented during production.

**Acceptance Criteria:**
1. Compatibility matrix UI for defining allowed component combinations
2. Default state is "incompatible" for all new combinations (fail-safe)
3. Bulk compatibility rules for component categories (e.g., all D-series enclosures with certain PCBs)
4. Compatibility check API endpoint validates component sets
5. Visual matrix view shows compatibility at a glance (grid with color coding)
6. Compatibility rules include effective dates for phased changes
7. Export/import compatibility rules for backup and sharing

## Story 2.5: PCB Lifecycle State Management

As an engineer,
I want to track PCB states throughout their lifecycle,
so that I can manage testing, assignment, and salvage operations.

**Acceptance Criteria:**
1. PCB states implemented: unflashed, flashed, tested-pass, tested-fail, assigned, in-use, salvaged, quarantined
2. State transition rules enforced (e.g., can't assign failed PCB)
3. PCB history shows all state changes with timestamps and actors
4. Bulk state updates for batch operations (e.g., marking test results)
5. Warning system for reused PCBs shows previous strap assignment
6. Quarantine reasons tracked and searchable
7. API provides PCB state queries and transition validations
