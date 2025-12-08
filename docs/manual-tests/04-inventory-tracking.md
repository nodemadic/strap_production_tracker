# 04 - Inventory Tracking

**Coverage:** Stock levels, manual adjustments, thresholds, audit history
**Priority:** P1
**Estimated Time:** 25 minutes
**Prerequisites:** Login as Engineer, components with stock exist
**Related Stories:** 2.3

---

## Inventory Dashboard

### Overview Display [SMOKE]

- [ ] Navigate to Inventory Dashboard
- [ ] Verify displays:
  - [ ] Total component count
  - [ ] Low stock alerts (if any)
  - [ ] Recently updated items
- [ ] Verify all component categories visible

### Stock Level Display

- [ ] Verify each component shows current stock
- [ ] Verify unit of measure displayed (each, meters, etc.)
- [ ] Verify stock numbers match component details

### Threshold Indicators [SMOKE]

- [ ] Find component at or below reorder threshold
- [ ] Verify visual indicator (yellow/orange warning)
- [ ] Find component at zero stock
- [ ] Verify critical indicator (red)
- [ ] Find component above threshold
- [ ] Verify normal indicator (green or no warning)

---

## Manual Adjustments

### Add Stock [SMOKE]

- [ ] Find component with known stock (e.g., 50)
- [ ] Click "Adjust" or "+" button
- [ ] Select "Add" adjustment type
- [ ] Enter quantity: 10
- [ ] Enter reason: "Received shipment"
- [ ] Submit adjustment
- [ ] Verify success message
- [ ] Verify new stock: 60

### Remove Stock

- [ ] Find component with stock (e.g., 60)
- [ ] Click adjust
- [ ] Select "Remove" type
- [ ] Enter quantity: 5
- [ ] Enter reason: "Damaged items"
- [ ] Submit
- [ ] Verify new stock: 55

### Set Absolute Value

- [ ] Find component
- [ ] Click adjust
- [ ] Select "Set to" type (if available)
- [ ] Enter value: 100
- [ ] Enter reason: "Physical count reconciliation"
- [ ] Submit
- [ ] Verify stock now 100

### Validation

- [ ] Attempt to remove more than current stock
- [ ] Verify error or warning
- [ ] Attempt adjustment without reason
- [ ] Verify reason is required
- [ ] Attempt negative quantity
- [ ] Verify validation error

---

## Adjustment History

### View History [SMOKE]

- [ ] Navigate to component with adjustments
- [ ] View adjustment history
- [ ] Verify shows:
  - [ ] Date/time
  - [ ] User who made adjustment
  - [ ] Type (add/remove/set)
  - [ ] Quantity
  - [ ] Reason
  - [ ] Before/after values

### Filter History

- [ ] Filter by date range
- [ ] Verify correct results
- [ ] Filter by user (if applicable)
- [ ] Filter by adjustment type

### Export History

- [ ] Click export button (if available)
- [ ] Verify CSV downloads
- [ ] Open CSV
- [ ] Verify all columns present

---

## Automatic Consumption Tracking

### Workflow Step Consumption

- [ ] Note component stock level
- [ ] Complete a workflow step that consumes this component
- [ ] Verify stock automatically decreased
- [ ] Verify adjustment history shows "Workflow consumption"
- [ ] Verify linked to specific strap/workflow

### Consumption Audit Trail

- [ ] Find component used in production
- [ ] View adjustment history
- [ ] Verify automatic adjustments show:
  - [ ] Strap UID
  - [ ] Workflow step name
  - [ ] Timestamp

---

## Bulk Operations

### Bulk Adjustment

- [ ] Select multiple components (checkboxes)
- [ ] Click "Bulk Adjust"
- [ ] Enter adjustment for all (e.g., +10)
- [ ] Enter shared reason
- [ ] Submit
- [ ] Verify all selected components updated

### Inventory Count/Reconciliation

- [ ] Start new inventory count (if feature exists)
- [ ] Enter actual counts for multiple items
- [ ] Submit count
- [ ] Verify adjustments created for discrepancies
- [ ] Verify snapshot/checkpoint created (if applicable)

---

## Threshold Configuration

### Set Reorder Threshold

- [ ] Edit component
- [ ] Set reorder threshold: 25
- [ ] Save
- [ ] Verify threshold saved
- [ ] If stock below 25, verify warning appears

### Threshold Alert List

- [ ] Navigate to low stock report/view
- [ ] Verify lists all components below threshold
- [ ] Verify sortable by severity (most critical first)

---

## Finished Inventory

### View Finished Straps [SMOKE]

- [ ] Navigate to Finished Inventory page
- [ ] Verify completed straps listed
- [ ] Verify shows:
  - [ ] Strap UID
  - [ ] Product Line
  - [ ] Completion date
  - [ ] Allocation status

### Filter Finished Inventory

- [ ] Filter by product line
- [ ] Verify results
- [ ] Filter by date range
- [ ] Filter by allocation status (allocated/available)

---

## Real-Time Updates

### WebSocket Updates

- [ ] Open inventory in two browser tabs
- [ ] Make adjustment in Tab 1
- [ ] Verify Tab 2 updates without refresh

### Concurrent Adjustment Handling

- [ ] In Tab 1, start adjustment form
- [ ] In Tab 2, complete different adjustment to same component
- [ ] In Tab 1, submit adjustment
- [ ] Verify correct final value (no race condition)
- [ ] Verify both adjustments in history

---

## API Verification

### Stock Level Query

```bash
curl http://localhost:3001/api/v1/components/{id} \
  -H "Authorization: Bearer TOKEN"
```

- [ ] Returns current stock level
- [ ] Response time < 200ms

### Adjustment API

```bash
curl -X POST http://localhost:3001/api/v1/inventory/adjust \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"componentId": "xxx", "quantity": 10, "type": "add", "reason": "Test"}'
```

- [ ] Returns HTTP 200
- [ ] Response includes updated stock

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [03 - PCB Management](./03-pcb-management.md)
**Next:** [05 - Compatibility Matrix](./05-compatibility-matrix.md)
