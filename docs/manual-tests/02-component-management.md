# 02 - Component Management

**Coverage:** Component CRUD, categories, SKU generation, bulk import, bulk inventory adjustment
**Priority:** P1
**Estimated Time:** 30 minutes
**Prerequisites:** Login as Engineer or Admin
**Related Stories:** 2.1

---

## Component List View

### Display [SMOKE]

- [ ] Navigate to Components page
- [ ] Verify component list displays in DataGrid table format
- [ ] Verify columns: SKU, Name, Category, Sub-Category, Stock, Unit, Reorder At, Status, Actions
- [ ] Verify pagination controls with page size options (10, 25, 50, 100)
- [ ] Verify sorting works on columns (click header)

### Search & Filter

- [ ] Enter text in search field (searches by name or SKU)
- [ ] Verify results filter as you type
- [ ] Clear search, select category filter (Enclosure, PCB, Fiber, Material, Other)
- [ ] Verify only that category displays
- [ ] Toggle "Low Stock Only" switch
- [ ] Verify only components at or below reorder threshold display
- [ ] Toggle "Include Inactive" switch
- [ ] Verify inactive components appear in list
- [ ] Apply multiple filters (search + category + low stock)
- [ ] Verify combined filters work
- [ ] Clear all filters
- [ ] Verify full list returns

---

## Create Component

### Basic Creation [SMOKE]

- [ ] Click "Create Component" or "+" button
- [ ] Verify create form/modal opens
- [ ] Fill in required fields:
  - [ ] Name: "Test Enclosure D5"
  - [ ] Category: Select "Enclosure"
  - [ ] Unit of Measure: "each"
  - [ ] Initial Stock: 10
- [ ] Click Save/Create
- [ ] Verify success message
- [ ] Verify component appears in list
- [ ] Verify auto-generated SKU (e.g., ENC-00XXX)

### SKU Auto-Generation

- [ ] Create component in "Enclosure" category
- [ ] Verify SKU starts with "ENC-"
- [ ] Create component in "PCB" category
- [ ] Verify SKU starts with "PCB-"
- [ ] Verify sequential numbering (00001, 00002, etc.)

### Validation

- [ ] Attempt to create with empty name
- [ ] Verify validation error
- [ ] Attempt to create with negative stock
- [ ] Verify validation error
- [ ] Attempt to create without category
- [ ] Verify validation error

### Optional Fields

- [ ] Create component with all fields:
  - [ ] Description: "Test description"
  - [ ] Reorder Threshold: 5
  - [ ] Notes: "Additional notes"
- [ ] Verify all fields saved correctly

---

## Edit Component

### Update Fields

- [ ] Find existing component in list
- [ ] Click Edit button (pencil icon) in Actions column
- [ ] Verify edit page loads with existing values
- [ ] Modify name
- [ ] Modify description
- [ ] Modify reorder threshold
- [ ] Click Save
- [ ] Verify success message
- [ ] Verify changes reflected in list

### SKU Immutability

- [ ] Edit existing component
- [ ] Verify SKU field is read-only or disabled
- [ ] Verify SKU cannot be changed

### Category Change

- [ ] Edit component
- [ ] Attempt to change category
- [ ] Verify behavior (may be blocked if component in use)

---

## Delete/Archive Component

### Soft Delete

- [ ] Find active component with no dependencies
- [ ] Click Delete button (trash icon) in Actions column
- [ ] Verify confirmation dialog appears
- [ ] Confirm deletion
- [ ] Verify component removed from active list
- [ ] Enable "Include Inactive" toggle
- [ ] Verify component visible with "Inactive" status chip

### Delete Button State

- [ ] Find inactive component (enable "Include Inactive" toggle)
- [ ] Verify Delete button is disabled for inactive components

### Delete with Dependencies

- [ ] Find component used in a workflow or strap
- [ ] Attempt to delete
- [ ] Verify error message prevents deletion
- [ ] Verify message explains why (e.g., "Component used in 3 workflows")

---

## Component Categories

### Hierarchy Display

- [ ] View component list
- [ ] Verify categories display (e.g., Enclosures, PCBs, Fibers)
- [ ] Verify sub-categories (e.g., D-Series under Enclosures)

### Filter by Category

- [ ] Select "Enclosure" category filter
- [ ] Verify only enclosures display
- [ ] Select sub-category (e.g., "D-Series")
- [ ] Verify narrowed results

---

## Component Details

### Detail View

- [ ] Click component row or "View" button
- [ ] Verify detail page/modal opens
- [ ] Verify displays:
  - [ ] SKU
  - [ ] Name
  - [ ] Category
  - [ ] Description
  - [ ] Current Stock
  - [ ] Unit of Measure
  - [ ] Reorder Threshold
  - [ ] Created/Updated timestamps

### Inventory History Link

- [ ] From component detail
- [ ] Verify link to inventory adjustments
- [ ] Click link
- [ ] Verify adjustment history displays

---

## Bulk Import

### JSON Import

- [ ] Click "Bulk Import" button in header
- [ ] Verify bulk import dialog opens
- [ ] Prepare JSON with component data:
  ```json
  {
    "components": [
      {
        "name": "Test Component 1",
        "category": "Enclosure",
        "unitOfMeasure": "each",
        "currentStock": 10
      }
    ]
  }
  ```
- [ ] Enter/paste JSON data in dialog
- [ ] Click Import button
- [ ] Verify success message with count
- [ ] Verify components appear in list with auto-generated SKUs

### Import Validation

- [ ] Attempt import with missing required fields (name, category)
- [ ] Verify validation errors shown
- [ ] Attempt import with invalid category
- [ ] Verify validation error
- [ ] Attempt import with empty components array
- [ ] Verify "At least one component is required" error

---

## Bulk Inventory Adjustment

### Bulk Adjust Dialog

- [ ] Click "Bulk Adjust" button in header
- [ ] Verify bulk adjustment dialog opens
- [ ] Verify list of components available for adjustment
- [ ] Select multiple components
- [ ] Enter adjustment quantities (positive for add, negative for remove)
- [ ] Select adjustment type (Received, Used, Adjustment, Damaged, Returned)
- [ ] Enter reason/notes
- [ ] Click Submit
- [ ] Verify success message with count of adjustments
- [ ] Verify stock levels updated in list

### Individual Inventory Adjustment

- [ ] Find component in list
- [ ] Click "Adjust Inventory" button (+ icon) in Actions column
- [ ] Verify adjustment dialog opens with component info
- [ ] Enter adjustment quantity
- [ ] Select adjustment type
- [ ] Enter reason
- [ ] Click Submit
- [ ] Verify stock level updated

### View Adjustment History

- [ ] Find component with previous adjustments
- [ ] Click "View History" button (clock icon) in Actions column
- [ ] Verify history dialog opens
- [ ] Verify displays adjustment records with:
  - [ ] Date/time
  - [ ] Type (Received, Used, etc.)
  - [ ] Quantity change
  - [ ] Reason/notes
  - [ ] User who made adjustment

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [01 - Authentication & Navigation](./01-auth-navigation.md)
**Next:** [03 - PCB Management](./03-pcb-management.md)
