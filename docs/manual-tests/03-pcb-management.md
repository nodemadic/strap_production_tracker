# 03 - PCB Management

**Coverage:** PCB serial assignment, lifecycle states, flashing workflow, testing dialog, history
**Priority:** P0
**Estimated Time:** 35 minutes
**Prerequisites:** Login as Engineer
**Related Stories:** 2.2, 2.5, 2.6

---

## Test Setup (Create Your Own Data)

Before testing PCB management, you need at least one PCB component type:

### Create PCB Component (if none exists)
- [ ] Navigate to Components page
- [ ] Click "Create Component"
- [ ] Name: "Test PCB Model A"
- [ ] Category: PCB
- [ ] Unit: each
- [ ] Initial Stock: 0 (we'll add via flashing)
- [ ] Save component
- [ ] Note the auto-generated SKU (e.g., PCB-00001)

---

## PCB Flashing Interface

### Access Flashing Page [SMOKE]

- [ ] Navigate to Inventory > PCB Flashing
- [ ] Verify flashing interface loads
- [ ] Verify next serial number suggested (e.g., 000001)
- [ ] Verify firmware version selector available

### Single PCB Flash [SMOKE]

- [ ] View suggested serial number
- [ ] Optionally enter custom serial (6 digits)
- [ ] Select firmware version (if applicable)
- [ ] Click "Flash" or "Assign Serial"
- [ ] Verify success message
- [ ] Verify serial number increments for next flash
- [ ] Verify PCB appears in PCB list

### Serial Number Validation

- [ ] Enter serial with less than 6 digits
- [ ] Verify auto-padding or error
- [ ] Enter serial with letters
- [ ] Verify validation error
- [ ] Enter existing serial number
- [ ] Verify duplicate error message

### Manual Serial Override

- [ ] View suggested serial (e.g., 000015)
- [ ] Enter different serial (e.g., 000050)
- [ ] Flash PCB
- [ ] Verify accepted
- [ ] Start new flash
- [ ] Verify next suggested is 000051 (or original sequence)

### Bulk Flashing

- [ ] Select "Bulk Flash" option
- [ ] Enter quantity (e.g., 5)
- [ ] Verify preview shows 5 serial numbers
- [ ] Confirm bulk flash
- [ ] Verify 5 PCBs created
- [ ] Verify all appear in PCB list

---

## PCB List View

### Display [SMOKE]

- [ ] Navigate to PCB list/inventory
- [ ] Verify columns: Serial, State, Firmware, Flash Date, Assigned Strap
- [ ] Verify pagination (if > 10 items)
- [ ] Verify sorting on columns

### Search & Filter

- [ ] Search by serial number
- [ ] Verify results match
- [ ] Filter by state (e.g., "Flashed")
- [ ] Verify only that state displays
- [ ] Filter by date range
- [ ] Verify date filtering works

---

## PCB Lifecycle States

### State: Unflashed → Flashed

- [ ] (Implied during flash operation)
- [ ] Verify new PCB shows "Flashed" state

### State: Flashed → Tested-Pass (via Testing Dialog) [Story 2.6]

- [ ] Navigate to PCB Inventory table
- [ ] Find a PCB with status "Flashed" and test status "Pending"
- [ ] Click on the PCB row to open Testing Dialog
- [ ] Verify dialog displays:
  - [ ] Serial number
  - [ ] Component (SKU and name)
  - [ ] Firmware version
  - [ ] Current status and test status chips
  - [ ] Flash date and flashed by
- [ ] Click "Test Passed" button (green)
- [ ] Verify dialog closes
- [ ] Verify table refreshes
- [ ] Verify PCB now shows:
  - [ ] Status: "Available"
  - [ ] Test Status: "Pass"
- [ ] Verify history shows test transition

### State: Flashed → Tested-Fail (via Testing Dialog) [Story 2.6]

- [ ] Navigate to PCB Inventory table
- [ ] Find a PCB with status "Flashed" and test status "Pending"
- [ ] Click on the PCB row to open Testing Dialog
- [ ] Click "Test Failed" button (red)
- [ ] Verify dialog closes
- [ ] Verify table refreshes
- [ ] Verify PCB now shows:
  - [ ] Status: "Failed"
  - [ ] Test Status: "Fail"
- [ ] Verify history shows test failure

### Testing Dialog - Button State [Story 2.6]

- [ ] Click on a PCB with status "Available" (already tested)
- [ ] Verify "Test Passed" and "Test Failed" buttons are disabled
- [ ] Verify info message about requiring Flashed + Pending status

### Action Menu - Record Test Result [Story 2.6]

- [ ] Find a Flashed + Pending PCB in the table
- [ ] Click the action menu icon (three dots) in the Actions column
- [ ] Click "Record Test Result" menu item
- [ ] Verify Testing Dialog opens
- [ ] (Same verification as above)

### Action Menu - Disabled Test Result [Story 2.6]

- [ ] Find a PCB that is NOT in Flashed + Pending state
- [ ] Click the action menu icon
- [ ] Verify "Record Test Result" menu item is disabled

### State: Tested-Pass → Assigned

- [ ] (This happens during strap production - see Story 4.3)
- [ ] Verify PCB can only be assigned if Tested-Pass

### State: Assigned → In-Use

- [ ] (This happens when strap progresses)
- [ ] Verify state changes appropriately

### State: In-Use → Salvaged

- [ ] (This happens during scrap operation - see Story 4.6)
- [ ] After strap scrap with salvage
- [ ] Verify PCB state is "Salvaged"
- [ ] Verify PCB available for reuse

### State: Failed → Quarantined

- [ ] Find "Tested-Fail" PCB
- [ ] Mark as "Quarantine"
- [ ] Enter quarantine reason
- [ ] Verify state updates
- [ ] Verify quarantine reason recorded

### Invalid State Transitions

- [ ] Find "Quarantined" PCB
- [ ] Attempt to mark as "Tested-Pass"
- [ ] Verify error - invalid transition
- [ ] Find "Assigned" PCB
- [ ] Attempt to re-assign to different strap
- [ ] Verify conflict detection (covered in 4.3)

---

## PCB Status Management Dialog [Story 2.6]

### Access Status Dialog via Action Menu

- [ ] Navigate to PCB Inventory table
- [ ] Click the action menu icon on any PCB row
- [ ] Click "Change Status" menu item
- [ ] Verify Status Dialog opens

### Status Dialog Display

- [ ] Verify dialog shows:
  - [ ] Serial number
  - [ ] Current status chip
  - [ ] Current test status chip
  - [ ] "New Status" dropdown
  - [ ] Notes text field

### Valid Transitions Only

- [ ] Open Status Dialog for a "Flashed" PCB
- [ ] Click the "New Status" dropdown
- [ ] Verify only "Available" and "Failed" are options
- [ ] Open Status Dialog for an "InUse" PCB
- [ ] Verify only "Salvaged" and "Quarantined" are options
- [ ] Open Status Dialog for a "Failed" PCB
- [ ] Verify warning message: "No valid status transitions available"
- [ ] Verify submit button is disabled

### Status Change with Notes

- [ ] Open Status Dialog for a "Flashed" PCB
- [ ] Select "Available" from dropdown
- [ ] Enter notes: "Manually marked as available after visual inspection"
- [ ] Click "Update Status"
- [ ] Verify dialog closes
- [ ] Verify table refreshes
- [ ] Verify PCB shows new status
- [ ] View PCB history
- [ ] Verify notes are recorded in history

### Terminal States

- [ ] Attempt to change status of "Quarantined" PCB
- [ ] Verify no valid transitions available
- [ ] Attempt to change status of "Failed" PCB
- [ ] Verify no valid transitions available

---

## PCB History

### View History [SMOKE]

- [ ] Find PCB with multiple state changes
- [ ] Click to view history/detail
- [ ] Verify history shows:
  - [ ] All state transitions
  - [ ] Timestamps for each
  - [ ] User who made change
  - [ ] Associated strap (if any)

### Strap Assignment History

- [ ] Find PCB that was salvaged and reused
- [ ] View history
- [ ] Verify shows previous strap assignments
- [ ] Verify shows scrap/salvage event

---

## Bulk State Updates

### Mark Multiple as Tested

- [ ] Select multiple "Flashed" PCBs (checkboxes)
- [ ] Click "Bulk Update" or similar
- [ ] Select "Mark as Tested-Pass"
- [ ] Confirm action
- [ ] Verify all selected PCBs updated
- [ ] Verify history updated for each

### Bulk Quarantine

- [ ] Select multiple failed PCBs
- [ ] Bulk mark as Quarantined
- [ ] Enter shared reason
- [ ] Verify all updated

---

## PCB Search by Strap

### Find PCB's Strap

- [ ] From PCB detail view
- [ ] If PCB is assigned, verify strap link shows
- [ ] Click strap link
- [ ] Verify navigates to strap detail

### Find Strap's PCB

- [ ] From strap detail view
- [ ] Verify assigned PCB serial shown
- [ ] Click PCB serial
- [ ] Verify navigates to PCB detail

---

## Reuse Detection

### Warning on Salvaged PCB

- [ ] During strap production (see 4.3)
- [ ] Select a salvaged PCB
- [ ] Verify warning: "PCB was previously used in [STRAP-UID]"
- [ ] Verify can proceed with acknowledgment

---

## API Endpoints

### Next Serial Endpoint

```bash
curl http://localhost:3001/api/v1/pcb/next-serial
```

- [ ] Returns HTTP 200
- [ ] Response contains next available serial
- [ ] Response time < 100ms

### Flash PCB Endpoint

```bash
curl -X POST http://localhost:3001/api/v1/pcb/flash \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"serialNumber": "000099"}'
```

- [ ] Returns HTTP 201
- [ ] Response contains created PCB data

### Record Test Result Endpoint [Story 2.6]

```bash
curl -X POST http://localhost:3001/api/v1/pcbs/{pcbId}/test-result \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"result": "Pass", "notes": "All tests passed"}'
```

- [ ] Returns HTTP 200
- [ ] Response contains updated PCB data
- [ ] PCB status updated (Available for Pass, Failed for Fail)
- [ ] testStatus updated (Pass or Fail)
- [ ] testedAt and testedBy fields populated
- [ ] History entry created

### Test Result - Error Cases

```bash
# PCB not in Flashed state
curl -X POST http://localhost:3001/api/v1/pcbs/{availablePcbId}/test-result \
  -H "Authorization: Bearer TOKEN" \
  -d '{"result": "Pass"}'
```

- [ ] Returns HTTP 400 with error message about Flashed state

```bash
# PCB testStatus not Pending
curl -X POST http://localhost:3001/api/v1/pcbs/{testedPcbId}/test-result \
  -H "Authorization: Bearer TOKEN" \
  -d '{"result": "Pass"}'
```

- [ ] Returns HTTP 400 with error message about Pending testStatus

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [02 - Component Management](./02-component-management.md)
**Next:** [04 - Inventory Tracking](./04-inventory-tracking.md)
