# 05 - Compatibility Matrix

**Coverage:** Component compatibility rules, matrix UI, validation, bulk rules
**Priority:** P1
**Estimated Time:** 20 minutes
**Prerequisites:** Login as Engineer, components seeded
**Related Stories:** 2.4

---

## Matrix Display

### View Matrix [SMOKE]

- [ ] Navigate to Inventory > Compatibility
- [ ] Verify matrix grid displays
- [ ] Verify component SKUs on X and Y axes
- [ ] Verify color coding:
  - [ ] Green = Compatible
  - [ ] Red = Incompatible
  - [ ] Gray = Undefined (default incompatible)
- [ ] Verify diagonal is gray (self-compatibility N/A)

### Matrix Filtering

- [ ] Filter by category (e.g., "Enclosures")
- [ ] Verify matrix shows only Enclosures
- [ ] Search for specific component (e.g., "D100")
- [ ] Verify matrix filters to matching components
- [ ] Clear filters
- [ ] Verify full matrix returns

### Cell Tooltips

- [ ] Hover over colored cell
- [ ] Verify tooltip shows:
  - [ ] Compatibility status
  - [ ] Effective date (if set)
  - [ ] Expiry date (if set)
  - [ ] Notes

---

## Create Single Rule

### Create Compatible Rule [SMOKE]

- [ ] Click "Create Rule" button
- [ ] Select Component A (e.g., ENC-D100)
- [ ] Select Component B (e.g., PCB-M200)
- [ ] Toggle to "Compatible"
- [ ] Add notes: "Verified in testing"
- [ ] Click Create
- [ ] Verify success message
- [ ] Verify matrix cell turns green

### Default Incompatible (Fail-Safe)

- [ ] Click "Create Rule"
- [ ] Select two components
- [ ] Verify default is "Incompatible"
- [ ] Do NOT toggle
- [ ] Create rule
- [ ] Verify matrix cell shows red

### Validation

- [ ] Attempt to create rule with same component A and B
- [ ] Verify error: "Components must be different"
- [ ] Attempt to create duplicate rule
- [ ] Verify error or update prompt

---

## Bulk Rule Creation

### Category Bulk Rules

- [ ] Click "Bulk Create Rules"
- [ ] Select category: "Enclosure"
- [ ] Optionally select sub-category
- [ ] Verify component count displays
- [ ] Select target component: PCB-M200
- [ ] Set compatibility: Compatible
- [ ] Click "Preview"
- [ ] Verify preview shows all component pairs
- [ ] Click "Create X Rules"
- [ ] Verify success message with count
- [ ] Verify matrix updated

---

## Edit Rule

### Modify Existing Rule

- [ ] Find existing rule (green or red cell)
- [ ] Click cell or edit button
- [ ] Toggle compatibility
- [ ] Update notes
- [ ] Save
- [ ] Verify cell color changes
- [ ] Verify history updated

### Delete Rule

- [ ] Find existing rule
- [ ] Click delete/remove
- [ ] Confirm deletion
- [ ] Verify cell returns to gray (undefined)

---

## Effective Date Management

### Future Effective Date

- [ ] Create rule with effective date = tomorrow
- [ ] Verify matrix cell shows special indicator (e.g., blue)
- [ ] Hover over cell
- [ ] Verify tooltip shows "Effective: [date]"

### Expiry Date

- [ ] Edit rule
- [ ] Add expiry date in the past
- [ ] Save
- [ ] Verify cell shows expired indicator (e.g., orange/strikethrough)

### Date Validation

- [ ] Create rule
- [ ] Set effective date to tomorrow
- [ ] Set expiry date to today
- [ ] Attempt to save
- [ ] Verify error: "Expiry must be after effective date"

---

## Compatibility Validation

### During Workflow Validation

- [ ] Create incompatible rule: ENC-D100 ↔ PCB-M200
- [ ] Go to Workflow Builder
- [ ] Attempt to create workflow using both components
- [ ] Verify validation error lists incompatible pair
- [ ] Update rule to compatible
- [ ] Retry workflow creation
- [ ] Verify success

### During Strap Creation

- [ ] During strap creation with component selection
- [ ] Attempt to select incompatible components
- [ ] Verify warning or prevention

---

## Import/Export

### Export Rules

- [ ] Create 3 test rules
- [ ] Navigate to Import/Export tab
- [ ] Select JSON format
- [ ] Click Export
- [ ] Verify file downloads
- [ ] Open file
- [ ] Verify contains 3 rules

### Export CSV

- [ ] Select CSV format
- [ ] Export
- [ ] Open in spreadsheet
- [ ] Verify columns correct

### Import Rules

- [ ] Delete 1 rule from matrix
- [ ] Click "Select File to Import"
- [ ] Choose exported JSON
- [ ] Verify preview shows rules
- [ ] Preview should show duplicates
- [ ] Import
- [ ] Verify deleted rule restored
- [ ] Verify duplicate handling (skipped or updated)

---

## Cell Click Interaction

### Quick Toggle

- [ ] Click undefined (gray) cell
- [ ] Verify creates compatible rule OR opens dialog
- [ ] Click green cell
- [ ] Verify toggles to incompatible OR opens dialog
- [ ] Click red cell
- [ ] Verify toggles to compatible OR opens dialog

### Optimistic Updates

- [ ] Click cell to toggle
- [ ] Verify cell changes immediately (before API responds)
- [ ] If API fails (e.g., network error)
- [ ] Verify cell reverts to original state

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [04 - Inventory Tracking](./04-inventory-tracking.md)
**Next:** [06 - Workflow Builder](./06-workflow-builder.md)
