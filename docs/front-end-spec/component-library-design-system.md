# Component Library / Design System

**Design System Approach:** Build a custom component library optimized for industrial/production interfaces, with emphasis on data density, status visibility, and drag-drop interactions. Components should be framework-agnostic but optimized for React implementation.

## Core Components

### 1. Kanban Card

**Purpose:** Versatile card component for displaying items in kanban boards (straps, PCBs, orders)

**Variants:** Compact (minimal info), Standard (typical view), Expanded (detailed inline view); Status variants: Normal, Warning, Error, Success

**States:** Default, Hover, Dragging, Selected, Disabled, Loading

**Usage Guidelines:** Always include a unique identifier and primary label. Keep critical info visible in compact mode. Use consistent status colors across all card types. Ensure touch targets meet 44px minimum for tablet use.

### 2. Step Block

**Purpose:** Visual representation of workflow steps in the builder and read-only workflow displays

**Variants:** Basic (no consumption), Material-consuming, Decision point, Start/End nodes; Size variants: Small (overview), Large (builder canvas)

**States:** Default, Hover, Selected, Connected, Invalid, Processing

**Usage Guidelines:** Connection points should be clearly visible. Invalid configurations show immediate visual feedback. Labels must remain readable at all zoom levels. Material consumption badges positioned consistently.

### 3. Status Indicator

**Purpose:** Consistent visual communication of system states across all interfaces

**Variants:** Dot indicator, Badge with count, Progress bar, Icon-based; Severity levels: Info, Success, Warning, Error, Neutral

**States:** Static, Pulsing (active processes), Animated transition between states

**Usage Guidelines:** Use consistent color mapping throughout application. Combine with text labels for accessibility. Animated states should have reduced motion alternative. Position consistently relative to parent component.

### 4. Quick Action Panel

**Purpose:** Floating contextual menu for frequent operations

**Variants:** Icon-only (compact), Icon+label (standard), Grouped actions (complex); Positions: Attached to element, Floating corner, Inline expansion

**States:** Collapsed, Expanded, Partially visible (on scroll)

**Usage Guidelines:** Maximum 5-7 actions per panel. Most-used actions positioned first. Include keyboard shortcuts in tooltips. Maintain position during page updates.

### 5. Data Grid

**Purpose:** Display tabular data with inline editing capabilities

**Variants:** Compact (high density), Comfortable (standard), Spacious (touch-optimized); Feature sets: Basic, Sortable, Filterable, Editable

**States:** Default, Loading, Empty, Error, Bulk selection mode

**Usage Guidelines:** Sticky headers for long lists. Inline editing with clear save/cancel actions. Sort indicators visible but not overwhelming. Support keyboard navigation. Virtual scrolling for large datasets.
