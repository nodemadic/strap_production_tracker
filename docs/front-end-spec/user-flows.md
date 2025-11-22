# User Flows

## Flow 1: Execute Production Step

**User Goal:** Progress a strap through production workflow steps

**Entry Points:** Production Kanban Board, Active Straps list, Quick Actions panel

**Success Criteria:** Step completed, components consumed, strap moved to next column

### Flow Diagram

```mermaid
graph TD
    Start([Technician at Kanban Board]) --> A[Select Strap Card]
    A --> B{Ready to Progress?}
    B -->|Yes| C[Drag Card to Next Column]
    B -->|No| D[View Blocking Issues]
    D --> E[Resolve Issues]
    E --> C
    C --> F[System Validates Move]
    F --> G{Components Available?}
    G -->|Yes| H[Auto-consume Components]
    G -->|No| I[Show Component Shortage]
    I --> J[Request Inventory]
    J --> K[Wait for Restock]
    K --> H
    H --> L[Update Strap Status]
    L --> M[Log Transaction]
    M --> N[Visual Confirmation]
    N --> End([Continue Production])
```

### Edge Cases & Error Handling:
- Insufficient component inventory blocks progression with clear messaging
- PCB compatibility validation prevents wrong component assignment
- Network failure queues action for retry with local state preservation
- Concurrent edits detected and resolved with timestamp-based priority

**Notes:** The drag action provides immediate visual feedback (card ghosts, drop zone highlighting). Component consumption happens automatically based on workflow rules, reducing manual entry errors.

## Flow 2: Manage PCB Lifecycle

**User Goal:** Track PCB through testing, assignment, and potential quarantine

**Entry Points:** PCB Management dashboard, PCB Kanban board, Production step requiring PCB

**Success Criteria:** PCB status updated, history logged, availability reflected in system

### Flow Diagram

```mermaid
graph TD
    Start([PCB Received]) --> A[Enter Serial Number]
    A --> B[Drag to 'Testing' Column]
    B --> C{Test Result?}
    C -->|Pass| D[Drag to 'Available' Column]
    C -->|Fail| E[Drag to 'Quarantine' Column]
    D --> F[Available for Assignment]
    F --> G[Production Requests PCB]
    G --> H[Drag to 'In Use' Column]
    H --> I[Link to Strap ID]
    E --> J[Log Failure Reason]
    J --> K{Salvageable?}
    K -->|Yes| L[Schedule Rework]
    K -->|No| M[Mark for Disposal]
    I --> N[Track Usage History]
    N --> End([PCB Lifecycle Updated])
```

### Edge Cases & Error Handling:
- Duplicate serial numbers rejected with conflict resolution UI
- Quarantined PCBs locked from accidental use with visual warnings
- Batch operations supported for multiple PCB processing
- Audit trail maintains complete history even after disposal

**Notes:** The PCB Kanban board mirrors the production board's interaction patterns, providing consistency. Each column has clear visual states and counts for inventory management.

## Flow 3: Build Production Workflow

**User Goal:** Create or modify a production workflow with component consumption rules

**Entry Points:** Workflow Builder, Admin section, Clone existing workflow

**Success Criteria:** Workflow saved with all steps and rules configured

### Flow Diagram

```mermaid
graph TD
    Start([Engineer Opens Builder]) --> A[Select Base Template]
    A --> B[Drag Steps from Library]
    B --> C[Arrange Step Order]
    C --> D[Configure Step Details]
    D --> E{Add Component Rules?}
    E -->|Yes| F[Define Consumption]
    E -->|No| G[Skip Components]
    F --> H[Set Quantities]
    H --> I[Add Validation Rules]
    G --> I
    I --> J[Test Workflow]
    J --> K{Test Successful?}
    K -->|Yes| L[Save Workflow]
    K -->|No| M[Debug Issues]
    M --> D
    L --> N[Publish to Production]
    N --> End([Workflow Active])
```

### Edge Cases & Error Handling:
- Circular dependencies detected and prevented
- Component compatibility matrix enforced
- Version control for workflow iterations
- Rollback capability for problematic changes

**Notes:** The visual builder uses familiar drag-and-drop patterns. Real-time validation prevents invalid configurations. Preview mode allows testing without affecting production.

## Flow 4: Create New Production Step

**User Goal:** Quickly add a new step type to the library for use in workflows

**Entry Points:** Workflow Builder step library, Admin > Workflow Templates, Quick Add button in any workflow editor

**Success Criteria:** New step available immediately in step library, ready for drag-and-drop into workflows

### Flow Diagram

```mermaid
graph TD
    Start([Need New Step Type]) --> A[Click 'Add Step' Button]
    A --> B[Inline Step Creator Opens]
    B --> C[Enter Step Name]
    C --> D[Select Step Category]
    D --> E{Consumes Materials?}
    E -->|Yes| F[Add Material Rules]
    E -->|No| G[Skip Materials]
    F --> H[Search/Add Materials]
    H --> I[Set Quantities]
    I --> J[Define Consumption Trigger]
    G --> J
    J --> K[Set Duration Estimate]
    K --> L[Add Instructions/Notes]
    L --> M[Quick Save]
    M --> N[Step Appears in Library]
    N --> O[Drag into Workflow]
    O --> End([Step Ready to Use])

    H --> H1{Material Exists?}
    H1 -->|No| H2[Quick Add Material]
    H2 --> H3[Set Material Properties]
    H3 --> I
    H1 -->|Yes| I
```

### Edge Cases & Error Handling:
- New materials can be created inline without leaving the step creator
- Duplicate step names auto-append version numbers
- Steps immediately available across all workflow builders
- Material consumption rules validated against inventory system

**Notes:** The step creation happens inline with minimal fields required. Advanced options available through "More Settings" but not required for basic steps. The system learns from usage patterns to suggest default values.
