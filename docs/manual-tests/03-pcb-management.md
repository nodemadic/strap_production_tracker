# 03 - PCB Management

**Coverage:** PCB serial assignment, lifecycle states, flashing workflow, history
**Priority:** P0
**Estimated Time:** 30 minutes
**Prerequisites:** Login as Engineer
**Related Stories:** 2.2, 2.5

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

### State: Flashed → Tested-Pass

- [ ] Find "Flashed" PCB
- [ ] Click to view detail or update
- [ ] Mark as "Tested - Pass"
- [ ] Verify state updates
- [ ] Verify history shows transition

### State: Flashed → Tested-Fail

- [ ] Find "Flashed" PCB
- [ ] Mark as "Tested - Fail"
- [ ] Verify state updates
- [ ] Verify failure reason captured (if applicable)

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

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [02 - Component Management](./02-component-management.md)
**Next:** [04 - Inventory Tracking](./04-inventory-tracking.md)
