# 06 - Workflow Builder

**Coverage:** Workflow creation, drag-drop builder, step configuration, resource consumption
**Priority:** P0
**Estimated Time:** 35 minutes
**Prerequisites:** Login as Engineer
**Related Stories:** 3.1, 3.2, 3.3, 3.4

---

## Test Setup (Create Your Own Data)

Before testing workflows, ensure you have components to consume in workflow steps:

### Create Test Components (if none exist)
- [ ] Navigate to Components page
- [ ] Create component: "Test Enclosure" (Category: Enclosure, Stock: 50)
- [ ] Create component: "Test Fiber" (Category: Fiber, Stock: 100, Unit: meters)
- [ ] Create component: "Test Adhesive" (Category: Materials, Stock: 20)
- [ ] Note the SKUs for use in workflow resource configuration

### Create Test Product Line (optional but recommended)
- [ ] Navigate to Product Lines page
- [ ] Click "Create Product Line"
- [ ] Name: "Test Product Line"
- [ ] Code: "TEST"
- [ ] Save
- [ ] This will be used for workflow assignment

---

## Workflow List/Library

### View Workflows [SMOKE]

- [ ] Navigate to Workflows page
- [ ] Verify workflow list displays
- [ ] Verify columns: Name, Status, Version, Product Line, Last Modified
- [ ] Verify can filter by status (Draft, Published, Archived)

### Create New Workflow [SMOKE]

- [ ] Click "Create Workflow" button
- [ ] Enter name: "Test Production Flow"
- [ ] Select product line (if applicable)
- [ ] Click Create
- [ ] Verify redirects to workflow builder
- [ ] Verify blank canvas or default first step

---

## Drag-and-Drop Builder

### Step Palette

- [ ] Verify step palette/toolbar visible
- [ ] Verify step types available:
  - [ ] Manual Action
  - [ ] Resource Consumption
  - [ ] Quality Gate
  - [ ] PCB Assignment
- [ ] Verify component list for resource steps

### Add Step via Drag [SMOKE]

- [ ] Drag "Manual Action" step onto canvas
- [ ] Verify step appears on canvas
- [ ] Verify step is selectable
- [ ] Drag "Resource Consumption" step
- [ ] Verify added after first step

### Add Step via Click

- [ ] Click "Add Step" button (if available)
- [ ] Select step type
- [ ] Verify step added to end of workflow

### Reorder Steps [SMOKE]

- [ ] Create workflow with 3 steps
- [ ] Drag step 2 before step 1
- [ ] Verify order updates
- [ ] Verify visual connections update

### Delete Step

- [ ] Select step
- [ ] Click delete button or press Delete key
- [ ] Verify confirmation prompt
- [ ] Confirm deletion
- [ ] Verify step removed
- [ ] Verify other steps reconnect

---

## Step Configuration

### Manual Action Step

- [ ] Add Manual Action step
- [ ] Click to configure
- [ ] Enter step name: "Assemble Housing"
- [ ] Enter instructions: "Insert components into housing"
- [ ] Enter estimated duration (if applicable)
- [ ] Save configuration
- [ ] Verify step displays name

### Resource Consumption Step [SMOKE]

- [ ] Add Resource Consumption step
- [ ] Click to configure
- [ ] Enter step name: "Apply Adhesive"
- [ ] Click "Add Resource"
- [ ] Select component from dropdown
- [ ] Enter quantity: 1
- [ ] Click "Add Resource" again
- [ ] Select second component
- [ ] Enter quantity: 0.5 (partial unit)
- [ ] Save configuration
- [ ] Verify step shows consumed resources

### Quality Gate Step

- [ ] Add Quality Gate step
- [ ] Configure:
  - [ ] Name: "Visual Inspection"
  - [ ] Pass criteria: "No visible defects"
  - [ ] Fail action: "Block" or "Scrap"
- [ ] Save
- [ ] Verify gate configuration displays

### PCB Assignment Step

- [ ] Add PCB Assignment step
- [ ] Configure:
  - [ ] Name: "Assign PCB"
  - [ ] PCB Type filter (if applicable)
- [ ] Save
- [ ] Verify step configured

---

## Workflow Connections

### Auto-Connection

- [ ] Add step 1, step 2, step 3
- [ ] Verify steps auto-connect in sequence
- [ ] Verify visual lines/arrows between steps

### Manual Connection (if supported)

- [ ] Disconnect two steps
- [ ] Manually draw connection
- [ ] Verify connection established

### Branching (if supported)

- [ ] Add quality gate step
- [ ] Configure pass path
- [ ] Configure fail path
- [ ] Verify both paths visualized

---

## Resource Consumption Configuration

### Total Resource Preview

- [ ] Create workflow with multiple resource steps
- [ ] Click "Preview Resources" or similar
- [ ] Verify shows total of each resource needed
- [ ] Verify quantities aggregate correctly

### Conditional Consumption

- [ ] Configure step with conditional consumption (if supported)
- [ ] Set condition: "If size = Large, consume 2; else consume 1"
- [ ] Save
- [ ] Verify condition saved

### Consumption Formulas

- [ ] Configure resource step
- [ ] Enter formula-based consumption (if supported)
- [ ] Example: "length * 0.5 meters"
- [ ] Verify formula validated

---

## Workflow Validation

### Real-Time Validation [SMOKE]

- [ ] Create incomplete workflow (no steps)
- [ ] Verify validation warning appears
- [ ] Add step without name
- [ ] Verify validation error on step
- [ ] Add resource step with no resources
- [ ] Verify validation warning

### Compatibility Check

- [ ] Add resources that are incompatible
- [ ] Verify compatibility warning appears
- [ ] Shows which components conflict

### Circular Dependency (if branching)

- [ ] Create step A → B → C → A (loop)
- [ ] Verify circular dependency error

---

## Workflow Testing/Simulation

### Dry Run

- [ ] Complete valid workflow
- [ ] Click "Test" or "Dry Run"
- [ ] Verify simulation starts
- [ ] Step through each step
- [ ] Verify no actual inventory changes
- [ ] Verify simulation results displayed

### Step-by-Step Debug

- [ ] Start dry run
- [ ] Verify can pause at each step
- [ ] Verify state displayed at each point

---

## Auto-Save

### Automatic Saving

- [ ] Make change to workflow
- [ ] Wait a few seconds
- [ ] Verify auto-save indicator
- [ ] Refresh page
- [ ] Verify changes preserved

### Undo/Redo

- [ ] Make changes
- [ ] Click Undo (Ctrl+Z)
- [ ] Verify change reverted
- [ ] Click Redo (Ctrl+Y)
- [ ] Verify change restored

---

## Workflow Actions

### Save as Draft

- [ ] Create workflow
- [ ] Click "Save Draft"
- [ ] Verify status shows "Draft"
- [ ] Verify can continue editing

### Publish Workflow [SMOKE]

- [ ] Complete valid workflow
- [ ] Click "Publish"
- [ ] Verify confirmation prompt
- [ ] Confirm publish
- [ ] Verify status changes to "Published"
- [ ] Verify editing disabled (creates new version if edited)

### Archive Workflow

- [ ] Find published workflow not in use
- [ ] Click "Archive"
- [ ] Confirm
- [ ] Verify status "Archived"
- [ ] Verify not available for new straps

---

## Canvas Navigation

### Pan and Zoom

- [ ] Zoom in using mouse wheel or buttons
- [ ] Verify steps scale appropriately
- [ ] Zoom out
- [ ] Pan by dragging empty canvas area
- [ ] Verify smooth navigation

### Fit to View

- [ ] Create long workflow (10+ steps)
- [ ] Click "Fit to View" or similar
- [ ] Verify all steps visible
- [ ] Verify zoom level adjusted

### Mini-Map (if available)

- [ ] Create large workflow
- [ ] Verify mini-map shows overview
- [ ] Click mini-map to navigate

---

## Copy Workflow

### Duplicate Workflow

- [ ] Find existing workflow
- [ ] Click "Copy" or "Duplicate"
- [ ] Verify new workflow created
- [ ] Verify name appended (e.g., "Original (Copy)")
- [ ] Verify all steps copied
- [ ] Verify all configurations copied
- [ ] Verify status is "Draft"

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [05 - Compatibility Matrix](./05-compatibility-matrix.md)
**Next:** [07 - Workflow Library](./07-workflow-library.md)
