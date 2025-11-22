# Wireframes & Mockups

**Primary Design Files:** [To be created in Figma/design tool of choice - link to be added]

## Key Screen Layouts

### 1. Production Kanban Board

**Purpose:** Central hub for real-time production tracking and strap progression

**Key Elements:**
- Columnar layout with workflow stages (Queue → In Progress → Testing → Complete)
- Strap cards showing: Product name (e.g., "Respiration Strap v6.2"), Serial/ID number, Order number, Assigned technician, Elapsed time in current step
- Drag ghost preview and drop zone highlighting during moves
- Quick action buttons on hover: View Details, Flag Issue, Scrap Strap
- Top bar with filters: Product Type, Order, Priority, Technician, Date Range
- Component consumption indicator on each card
- Live update badges for status changes

**Interaction Notes:** Cards draggable between columns with validation feedback. Double-click for inline details panel. Right-click for context menu. Auto-refresh every 30 seconds with subtle animation for changes.

**Design File Reference:** [Figma Frame: Production-Kanban-Main]

### 2. PCB Lifecycle Kanban

**Purpose:** Visual management of PCB inventory through testing and assignment stages

**Key Elements:**
- Columns: Received → Testing → Available → In Use → Quarantine → Disposed
- PCB cards with serial number, test status indicator, days in current state
- Batch selection mode for bulk operations
- Color coding: Green (passed), Yellow (testing), Red (failed/quarantine)
- Quick filter bar for serial number search
- Capacity indicators per column
- Inline test result entry on card expansion

**Interaction Notes:** Similar drag-drop behavior as production board. Quarantine column has confirmation dialog. Batch mode activated with shift-click. Visual warnings for quarantined items.

**Design File Reference:** [Figma Frame: PCB-Lifecycle-Board]

### 3. Workflow Builder Canvas

**Purpose:** Visual designer for creating and modifying production workflows

**Key Elements:**
- Left panel: Collapsible step library with categories and search
- Center canvas: Grid background for step arrangement
- Step blocks with connection points and flow arrows
- Right panel: Step configuration (materials, quantities, rules)
- Top toolbar: Save, Preview, Test Run, Publish buttons
- Bottom status bar: Validation messages and workflow metrics
- Floating quick-add button for new step creation

**Interaction Notes:** Drag steps from library to canvas. Click-drag from connection points to create flow. Steps snap to grid. Real-time validation with error highlighting. Zoom controls for complex workflows.

**Design File Reference:** [Figma Frame: Workflow-Builder]

### 4. Component Management Dashboard

**Purpose:** Real-time inventory visibility with consumption tracking

**Key Elements:**
- Grid of component cards with current stock levels
- Visual indicators: Progress bars for stock levels, trend arrows
- Threshold alerts with color coding (red: critical, yellow: low)
- Consumption rate graphs (sparklines) on each card
- Quick adjustment buttons (+/- with number input)
- Compatibility matrix view toggle
- Recent consumption log in sidebar

**Interaction Notes:** Click card for detailed history. Inline editing for stock adjustments. Drag to reorder cards. Pin frequently used components to top.

**Design File Reference:** [Figma Frame: Component-Dashboard]
