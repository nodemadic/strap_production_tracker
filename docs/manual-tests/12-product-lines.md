# 12 - Product Lines

**Coverage:** Product line CRUD, workflow assignment, UID generation
**Priority:** P1
**Estimated Time:** 20 minutes
**Prerequisites:** Login as Engineer or Admin
**Related Stories:** 5.4

---

## Product Line List

### View Product Lines [SMOKE]

- [ ] Navigate to Product Lines page
- [ ] Verify list displays
- [ ] Verify columns: Name, Code, Size Option, Workflows, Status
- [ ] Verify sortable columns

### Filter Product Lines

- [ ] Filter by status (Active/Archived)
- [ ] Search by name
- [ ] Verify results match filter

---

## Create Product Line

### Basic Creation [SMOKE]

- [ ] Click "Create Product Line"
- [ ] Verify form opens
- [ ] Enter name: "Test Product Line"
- [ ] Enter code: "TEST"
- [ ] Select size option: "Standard Sizes" or "One Size"
- [ ] Enter description
- [ ] Click Create
- [ ] Verify success message
- [ ] Verify appears in list

### Code Validation

- [ ] Attempt to create with existing code (e.g., "RESP")
- [ ] Verify duplicate code error
- [ ] Attempt code with special characters
- [ ] Verify validation (alphanumeric only)
- [ ] Attempt empty code
- [ ] Verify required field error

### Size Options

- [ ] Create product line with "Standard Sizes"
- [ ] Verify size options appear during strap creation
- [ ] Create product line with "One Size"
- [ ] Verify no size selection during strap creation

---

## Workflow Assignment

### Assign Workflow [SMOKE]

- [ ] Edit product line
- [ ] Click "Assign Workflow"
- [ ] Select from available workflows
- [ ] Save
- [ ] Verify workflow associated

### Multiple Workflows

- [ ] Assign workflow A to product line
- [ ] Assign workflow B to same product line
- [ ] Verify both appear
- [ ] During strap creation
- [ ] Verify can select either workflow

### Remove Workflow Assignment

- [ ] Edit product line
- [ ] Remove workflow
- [ ] Save
- [ ] Verify workflow removed
- [ ] Existing straps using that workflow unaffected

---

## UID Generation

### Code in UID [SMOKE]

- [ ] Create product line with code "TEST"
- [ ] Create strap using this product line
- [ ] Verify UID: TEST-2025-0001
- [ ] Create another strap
- [ ] Verify UID: TEST-2025-0002

### Year Rollover

- [ ] (If testing across year boundary)
- [ ] Create strap in year 2025
- [ ] Verify UID: CODE-2025-XXXX
- [ ] After year change (or simulated)
- [ ] Verify new UID: CODE-2026-0001

### Sequential Numbering

- [ ] Create 3 straps in sequence
- [ ] Verify sequential: 0001, 0002, 0003
- [ ] Delete strap 0002 (scrap)
- [ ] Create new strap
- [ ] Verify 0004 (not reusing 0002)

---

## Edit Product Line

### Modify Details

- [ ] Find existing product line
- [ ] Click edit
- [ ] Change name
- [ ] Change description
- [ ] Save
- [ ] Verify changes saved

### Code Immutability

- [ ] Edit product line
- [ ] Verify code field is read-only
- [ ] Verify code cannot be changed (existing UIDs depend on it)

### Change Size Option

- [ ] Edit product line with straps
- [ ] Attempt to change size option
- [ ] Verify warning about existing straps
- [ ] (May be blocked or allowed with warning)

---

## Product Line Detail

### View Detail [SMOKE]

- [ ] Click product line to view
- [ ] Verify shows:
  - [ ] Name
  - [ ] Code
  - [ ] Description
  - [ ] Size option
  - [ ] Assigned workflows
  - [ ] Strap count
  - [ ] Standing inventory target

### Strap Count

- [ ] View product line detail
- [ ] Verify shows number of straps
- [ ] Click to view straps
- [ ] Verify filters to that product line

---

## Standing Inventory Targets

### Set Target

- [ ] Edit product line
- [ ] Set standing inventory target: 50
- [ ] Save
- [ ] Verify target saved

### Target Display

- [ ] View product line with target
- [ ] Verify shows current vs target
- [ ] Verify visual indicator if below target

### Target in Dashboard

- [ ] Navigate to dashboard
- [ ] Verify standing inventory status visible
- [ ] Verify shows product lines below target

---

## Archive Product Line

### Archive [SMOKE]

- [ ] Find product line with no active straps
- [ ] Click "Archive"
- [ ] Confirm
- [ ] Verify status: "Archived"
- [ ] Verify not available for new straps

### Archive with Active Straps

- [ ] Find product line with in-progress straps
- [ ] Attempt to archive
- [ ] Verify warning about active straps
- [ ] Verify existing straps can complete
- [ ] Verify no new straps can be created

### Restore Archived

- [ ] Find archived product line
- [ ] Click "Restore"
- [ ] Verify status: "Active"
- [ ] Verify available for new straps

---

## Delete Product Line

### Delete Validation

- [ ] Find product line with straps
- [ ] Attempt to delete
- [ ] Verify error: "Cannot delete - has straps"
- [ ] Find product line with no straps
- [ ] Delete
- [ ] Confirm
- [ ] Verify removed from list

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [11 - Search & Filters](./11-search-filters.md)
**Next:** [13 - Engineer Sign-Out](./13-engineer-sign-out.md)
