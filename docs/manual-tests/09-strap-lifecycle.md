# 09 - Strap Lifecycle

**Coverage:** Strap creation, step execution, completion, scrap/salvage
**Priority:** P0
**Estimated Time:** 35 minutes
**Prerequisites:** Login as Engineer
**Related Stories:** 4.2, 4.3, 4.4, 4.5, 4.6

---

## Test Setup (Create Your Own Data)

This test requires a complete setup for end-to-end strap lifecycle testing.

### Ensure Components with Stock
- [ ] Navigate to Components
- [ ] Verify or create components with stock:
  - [ ] "Test Enclosure" (Stock: 20+)
  - [ ] "Test Fiber" (Stock: 50+ meters)
  - [ ] "Test PCB" (as component type)
- [ ] Adjust inventory if needed via Inventory page

### Ensure Flashed PCBs Available
- [ ] Navigate to Inventory > PCB Flashing
- [ ] Flash 5-10 PCBs (if none exist)
- [ ] Mark at least 5 as "Tested-Pass"
- [ ] These will be used for strap PCB assignment

### Ensure Published Workflow
- [ ] Navigate to Workflows
- [ ] Verify published workflow exists with:
  - [ ] At least one resource consumption step
  - [ ] At least one PCB assignment step
  - [ ] At least one quality gate step
- [ ] Create and publish if needed (see Test 06)

### Ensure Product Line
- [ ] Navigate to Product Lines
- [ ] Verify product line exists with workflow assigned
- [ ] Create one if needed (see Test 12)

---

## Strap Creation

### Create Single Strap [SMOKE]

- [ ] Navigate to Production page
- [ ] Click "Create Strap" button
- [ ] Verify creation form/modal opens
- [ ] Select product line
- [ ] Select workflow
- [ ] Select size (if applicable)
- [ ] Click Create
- [ ] Verify success message
- [ ] Verify strap appears on kanban in first step
- [ ] Verify UID generated (e.g., RESP-2025-0001)

### UID Generation

- [ ] Create strap for product line "RESP"
- [ ] Verify UID format: RESP-2025-XXXX
- [ ] Create another strap
- [ ] Verify sequential number increments
- [ ] Create strap for different product line
- [ ] Verify different code prefix

### Batch Creation

- [ ] Click "Create Batch" or enter quantity
- [ ] Enter quantity: 5
- [ ] Configure options
- [ ] Create batch
- [ ] Verify 5 straps created
- [ ] Verify all appear on kanban
- [ ] Verify sequential UIDs

### Pre-Allocation

- [ ] Create strap
- [ ] Verify components pre-allocated (if workflow configured)
- [ ] Check inventory
- [ ] Verify allocated quantities reserved

### Inventory Check on Create

- [ ] Note component stock levels
- [ ] Attempt to create more straps than stock allows
- [ ] Verify warning or prevention
- [ ] Verify message identifies short components

---

## PCB Assignment (Story 4.3)

### Assignment at Correct Step [SMOKE]

- [ ] Progress strap to PCB assignment step
- [ ] Verify PCB assignment prompt appears
- [ ] Verify only at designated step (not before)

### Select PCB

- [ ] View available PCB list
- [ ] Verify shows only compatible PCBs
- [ ] Verify shows only "Tested-Pass" PCBs
- [ ] Select PCB (click or enter serial)
- [ ] Verify auto-complete for serial entry

### Successful Assignment

- [ ] Assign PCB to strap
- [ ] Verify success message
- [ ] Verify PCB status changes to "Assigned"
- [ ] Verify strap shows assigned PCB
- [ ] Verify can progress to next step

### Conflict Detection [SMOKE]

- [ ] Find PCB that was salvaged from previous strap
- [ ] Attempt to assign to new strap
- [ ] Verify warning: "PCB was previously used in [STRAP-UID]"
- [ ] Verify previous strap history shown
- [ ] Option to proceed or choose different PCB

### Inline Scrap Resolution

- [ ] Attempt to assign PCB currently "Assigned" to another strap
- [ ] Verify conflict detected
- [ ] Verify inline option: "Mark [OLD-STRAP] as scrapped?"
- [ ] Confirm scrap
- [ ] Verify old strap scrapped
- [ ] Verify PCB reassigned to new strap
- [ ] Verify no page navigation needed

---

## Production Step Execution (Story 4.4)

### Complete Manual Step [SMOKE]

- [ ] Find strap at manual action step
- [ ] Click "Complete Step" or drag to next column
- [ ] Verify step marked complete
- [ ] Verify timestamp recorded
- [ ] Verify moves to next step

### Resource Consumption [SMOKE]

- [ ] Find step that consumes resources
- [ ] Note inventory before
- [ ] Complete step
- [ ] Verify inventory decremented
- [ ] Verify consumption recorded in strap history
- [ ] Verify consumption audit trail

### Step Timer

- [ ] Start step (arrive at step)
- [ ] Verify timer starts
- [ ] Complete step
- [ ] Verify duration recorded

### Step Notes

- [ ] During step execution
- [ ] Add notes: "Minor adjustment needed"
- [ ] Complete step
- [ ] Verify notes saved
- [ ] View strap history
- [ ] Verify notes visible

### Quality Gate Pass

- [ ] Reach quality gate step
- [ ] Click "Pass"
- [ ] Verify progresses to next step
- [ ] Verify pass recorded

### Quality Gate Fail

- [ ] Reach quality gate step
- [ ] Click "Fail"
- [ ] Verify failure action triggers:
  - [ ] Block (if configured)
  - [ ] Scrap (if configured)
  - [ ] Quarantine
- [ ] Verify failure reason captured

### Block and Resume

- [ ] Block strap during production
- [ ] Enter block reason
- [ ] Verify strap shows blocked status
- [ ] Click "Unblock"
- [ ] Verify can resume production

### Skip Step (with authorization)

- [ ] Find step that can be skipped
- [ ] Click "Skip" (if available)
- [ ] Verify authorization check
- [ ] Confirm skip with reason
- [ ] Verify recorded as skipped (not completed)

### Step Undo/Rollback

- [ ] Complete a step
- [ ] Within time window, click "Undo"
- [ ] Verify strap returns to previous step
- [ ] Verify inventory adjustment reversed (if consumption step)

---

## Strap Completion (Story 4.5)

### Complete Final Step [SMOKE]

- [ ] Progress strap through all steps
- [ ] Complete final step
- [ ] Verify quality check prompt (if configured)
- [ ] Confirm completion
- [ ] Verify strap status: "Completed"

### Quality Check on Completion

- [ ] At final step
- [ ] Review quality checklist (if any)
- [ ] Mark all items passed
- [ ] Complete strap
- [ ] Verify quality records saved

### Add to Finished Inventory [SMOKE]

- [ ] Complete strap
- [ ] Navigate to Finished Inventory
- [ ] Verify strap appears
- [ ] Verify shows:
  - [ ] UID
  - [ ] Product line
  - [ ] Completion date
  - [ ] Available for allocation

### Completion Metrics

- [ ] Complete strap
- [ ] View metrics/reports
- [ ] Verify completion recorded
- [ ] Verify duration metrics updated

### Quarantine on Completion

- [ ] At final step
- [ ] Select "Complete with Quarantine"
- [ ] Enter quarantine reason
- [ ] Verify strap completed but quarantined
- [ ] Verify not available for order allocation

---

## Scrap and Salvage (Story 4.6)

### Scrap Strap [SMOKE]

- [ ] Find strap in production
- [ ] Click "Scrap" action
- [ ] Verify confirmation dialog
- [ ] Select scrap reason from list
- [ ] Confirm scrap
- [ ] Verify strap removed from kanban
- [ ] Verify status: "Scrapped"

### Salvage PCB Prompt [SMOKE]

- [ ] Scrap strap that has assigned PCB
- [ ] Verify prompt: "Salvage PCB?"
- [ ] Select "Yes - Salvage"
- [ ] Verify PCB status: "Salvaged"
- [ ] Verify PCB available for reuse
- [ ] Verify salvage recorded in PCB history

### Scrap Without Salvage

- [ ] Scrap strap with PCB
- [ ] Select "No - Do not salvage"
- [ ] Verify PCB status unchanged or marked for disposal
- [ ] Verify recorded in history

### Component Recovery

- [ ] Scrap strap with consumed components
- [ ] Verify option to recover components (if applicable)
- [ ] Select components to recover
- [ ] Verify inventory adjusted

### Scrap Metrics

- [ ] Scrap strap
- [ ] View scrap reports
- [ ] Verify scrap recorded
- [ ] Verify reason tracked
- [ ] Verify scrap rate updated

### Bulk Scrap

- [ ] Select multiple straps
- [ ] Click "Bulk Scrap"
- [ ] Enter shared reason
- [ ] Confirm
- [ ] Verify all selected straps scrapped
- [ ] Verify PCB salvage prompt for each

### Scrap Reversal (if available)

- [ ] Recently scrap a strap
- [ ] Find in scrapped list
- [ ] Click "Reverse Scrap"
- [ ] Verify strap returns to production
- [ ] Verify inventory adjustments reversed

---

## Strap History

### View Full History

- [ ] Find completed or scrapped strap
- [ ] View history
- [ ] Verify shows:
  - [ ] Creation event
  - [ ] All step completions
  - [ ] PCB assignment
  - [ ] Resource consumption
  - [ ] Completion/scrap event
  - [ ] All timestamps
  - [ ] All users involved

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [08 - Production Kanban](./08-production-kanban.md)
**Next:** [10 - Orders & Allocation](./10-orders-allocation.md)
