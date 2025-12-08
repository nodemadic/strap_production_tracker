# 08 - Production Kanban

**Coverage:** Kanban board, drag-drop progression, real-time updates, filters
**Priority:** P0
**Estimated Time:** 40 minutes
**Prerequisites:** Login as Engineer/Technician
**Related Stories:** 4.1, 5.6

---

## Test Setup (Create Your Own Data)

Before testing the Kanban board, you need a published workflow and straps in production.

### Ensure Published Workflow Exists
- [ ] Navigate to Workflows page
- [ ] If no published workflow exists, create one:
  - [ ] Click "Create Workflow"
  - [ ] Name: "Test Production Workflow"
  - [ ] Add 4-5 steps (Manual Action, Resource Consumption, PCB Assignment, Quality Gate)
  - [ ] Configure each step with names
  - [ ] Click "Publish"
- [ ] Note the workflow name for strap creation

### Ensure Product Line with Workflow
- [ ] Navigate to Product Lines
- [ ] Create or edit a product line
- [ ] Assign your published workflow to it
- [ ] Note the product line code (e.g., "TEST")

### Create Test Straps
- [ ] Navigate to Production page
- [ ] Click "Create Strap"
- [ ] Select your product line
- [ ] Select your workflow
- [ ] Create 5-10 straps (use batch creation if available)
- [ ] Verify straps appear on kanban in first step

---

## Kanban Board Display

### Board Load [SMOKE]

- [ ] Navigate to Production page
- [ ] Verify kanban board loads
- [ ] Verify columns match workflow steps
- [ ] Verify column headers show step names
- [ ] Verify strap count per column displayed

### Strap Cards [SMOKE]

- [ ] Verify strap cards display in columns
- [ ] Verify each card shows:
  - [ ] Strap UID (e.g., RESP-2025-0001)
  - [ ] Product type/line
  - [ ] Current step duration
  - [ ] Visual status indicator
  - [ ] Assigned PCB (if applicable)

### Color Coding

- [ ] Find strap in normal progress
- [ ] Verify default/normal color
- [ ] Find blocked strap (if any)
- [ ] Verify blocked indicator (red/orange)
- [ ] Find urgent strap (if flagged)
- [ ] Verify urgent indicator
- [ ] Find strap in testing/sign-out
- [ ] Verify distinct visual

---

## Drag-and-Drop Progression

### Move Strap Forward [SMOKE]

- [ ] Find strap in Step 1
- [ ] Drag card to Step 2 column
- [ ] Verify card moves
- [ ] Verify previous column count decreases
- [ ] Verify new column count increases
- [ ] Verify step completion recorded

### Move Multiple Steps

- [ ] Attempt to drag strap from Step 1 to Step 3
- [ ] Verify behavior (may be blocked or allowed)
- [ ] If blocked, verify error message

### Invalid Move (Backward)

- [ ] Attempt to drag strap backward (Step 3 → Step 1)
- [ ] Verify prevented or warning shown
- [ ] Verify card returns to original position

### Step Requirements

- [ ] Find step requiring PCB assignment
- [ ] Attempt to complete without assigning PCB
- [ ] Verify blocked - cannot progress
- [ ] Assign PCB
- [ ] Verify can now progress

---

## Real-Time Updates

### WebSocket Updates [SMOKE]

- [ ] Open kanban in two browser tabs (or two users)
- [ ] In Tab 1, move a strap
- [ ] Verify Tab 2 updates without refresh
- [ ] Verify update appears within 1-2 seconds

### Concurrent Moves

- [ ] User A starts dragging strap X
- [ ] User B completes move of strap X
- [ ] User A drops strap
- [ ] Verify no conflict/duplicate
- [ ] Verify correct final state

### New Strap Appears

- [ ] Have second user create new strap
- [ ] Verify appears in kanban without refresh
- [ ] Verify in correct starting column

---

## Filtering

### Filter by Product Line

- [ ] Click product line filter
- [ ] Select specific product line
- [ ] Verify only that product's straps show
- [ ] Clear filter
- [ ] Verify all straps return

### Filter by Date Range

- [ ] Set start date filter
- [ ] Verify older straps hidden
- [ ] Set end date
- [ ] Verify date range applied

### Filter by Assigned User

- [ ] Filter by specific user (if applicable)
- [ ] Verify only their straps shown

### Combined Filters

- [ ] Apply product line filter
- [ ] Add date range filter
- [ ] Verify combined filtering works
- [ ] Clear all filters

### Persist Filters

- [ ] Apply filter
- [ ] Navigate away from page
- [ ] Return to kanban
- [ ] Verify filters still applied (or cleared - document behavior)

---

## Strap Card Details

### Click for Details [SMOKE]

- [ ] Click on strap card
- [ ] Verify detail popup/modal opens
- [ ] Verify shows:
  - [ ] Full strap UID
  - [ ] Product line
  - [ ] Creation date
  - [ ] Current step
  - [ ] Time in current step
  - [ ] Assigned PCB
  - [ ] Consumed components
  - [ ] Pre-allocated components

### Component List in Popup

- [ ] View component popup
- [ ] Verify consumed components show:
  - [ ] Component name
  - [ ] Quantity consumed
  - [ ] Consumption timestamp
- [ ] Verify pre-allocated components distinct
- [ ] Close popup with X or Escape key

### PCB Assignment Indicator

- [ ] Find strap with assigned PCB
- [ ] Verify card shows PCB indicator (icon or serial)
- [ ] Find strap without PCB
- [ ] Verify no PCB indicator

---

## Board Customization

### Column Width

- [ ] Drag column border to resize
- [ ] Verify column width changes
- [ ] Refresh page
- [ ] Verify customization saved (or resets)

### Collapse Columns

- [ ] Click column header to collapse (if supported)
- [ ] Verify column minimizes
- [ ] Click to expand
- [ ] Verify full column view

### Save Layout

- [ ] Customize board layout
- [ ] Refresh page
- [ ] Verify layout preserved per user

---

## Step Timers

### Time in Step

- [ ] Find strap in column for > 1 minute
- [ ] Verify timer shows duration
- [ ] Verify timer updates (live or on refresh)
- [ ] Move strap to next step
- [ ] Verify timer resets for new step

### Duration Warnings

- [ ] Find step with expected duration set
- [ ] Let strap exceed expected time
- [ ] Verify warning indicator appears

---

## Quick Actions

### Quick Move

- [ ] Right-click strap card (or use action menu)
- [ ] Select "Move to Next Step"
- [ ] Verify strap moves

### Block Strap

- [ ] Use action menu or button
- [ ] Select "Block"
- [ ] Enter block reason
- [ ] Verify strap shows blocked status
- [ ] Verify cannot progress

### Unblock Strap

- [ ] Find blocked strap
- [ ] Click "Unblock"
- [ ] Verify status clears
- [ ] Verify can progress

---

## Kanban Scrolling

### Horizontal Scroll

- [ ] Create workflow with many steps (10+)
- [ ] Verify horizontal scroll works
- [ ] Verify can see all columns

### Vertical Scroll

- [ ] Add many straps to one column (10+)
- [ ] Verify vertical scroll within column
- [ ] Verify cards stack properly

### Scroll During Drag

- [ ] Start dragging card
- [ ] Move to edge of screen
- [ ] Verify auto-scroll activates
- [ ] Drop card in scrolled position

---

## Empty States

### No Straps

- [ ] Filter to product line with no straps
- [ ] Verify friendly empty state message
- [ ] Verify option to create strap

### Empty Column

- [ ] Find column with no straps
- [ ] Verify placeholder or visual indication
- [ ] Drop strap into empty column
- [ ] Verify works correctly

---

## Performance

### Many Straps

- [ ] Have 50+ straps on board
- [ ] Verify board loads in < 3 seconds
- [ ] Verify drag-drop remains smooth
- [ ] Verify no UI lag

### Rapid Updates

- [ ] Have multiple users making changes
- [ ] Verify board handles rapid updates
- [ ] Verify no flickering or data loss

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [07 - Workflow Library](./07-workflow-library.md)
**Next:** [09 - Strap Lifecycle](./09-strap-lifecycle.md)
